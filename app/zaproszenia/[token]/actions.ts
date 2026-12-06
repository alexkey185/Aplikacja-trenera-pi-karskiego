'use server';

import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/consents';

export type AcceptInviteState = { error?: string } | null;

// ─────────────────────────────────────────────────────────────
// Obejście błędu bazy: funkcja accept_team_invite robi
// `ON CONFLICT ON CONSTRAINT druzyna_czlonkowie_team_user_key`,
// a ten constraint w produkcyjnej bazie nie istnieje (tabela
// powstała wcześniej, więc CREATE TABLE IF NOT EXISTS go nie dodało).
// Gdy RPC zwróci właśnie ten błąd, wykonujemy tę samą logikę przez
// service role. Po dodaniu constraintu w bazie ścieżka nigdy nie
// zostanie użyta — patrz migration 20261206130000.
// ─────────────────────────────────────────────────────────────
const MISSING_CONSTRAINT_RE =
  /constraint\s+"?(druzyna_czlonkowie_team_user_key|zawodnik_opiekunowie_zawodnik_user_key)"?\s+for\s+table\s+"?[a-z_]+"?\s+does\s+not\s+exist/i;

function isMissingConstraintError(error: {
  code?: string;
  message?: string;
}): boolean {
  return error.code === '42704' || MISSING_CONSTRAINT_RE.test(error.message ?? '');
}

type FallbackResult = { druzynaId: string } | { error: string };

async function acceptInviteWithoutConstraint(
  tokenHash: string,
  userId: string,
  userEmail: string | null,
): Promise<FallbackResult> {
  const admin = createAdminClient();

  const { data: invites, error: inviteReadError } = await admin.rpc(
    'get_active_team_invite',
    { p_token_hash: tokenHash },
  );

  if (inviteReadError) {
    return { error: `Nie udało się odczytać zaproszenia: ${inviteReadError.message}` };
  }

  const invite = invites?.[0];
  if (!invite) {
    return { error: 'Zaproszenie wygasło, zostało cofnięte albo jest nieprawidłowe.' };
  }

  if (!userEmail || userEmail.toLowerCase() !== String(invite.email).toLowerCase()) {
    return { error: 'Zaloguj się na adres e-mail, na który wysłano zaproszenie.' };
  }

  const { data: membership, error: membershipReadError } = await admin
    .from('druzyna_czlonkowie')
    .select('id, rola')
    .eq('druzyna_id', invite.druzyna_id)
    .eq('user_id', userId)
    .maybeSingle();

  if (membershipReadError) {
    return { error: `Nie udało się sprawdzić członkostwa: ${membershipReadError.message}` };
  }

  if (invite.rola === 'rodzic') {
    const zawodnikId = invite.zawodnik_id;
    if (!zawodnikId) {
      return { error: 'Zaproszenie nie wskazuje zawodnika tej drużyny.' };
    }

    const { data: zawodnik, error: zawodnikError } = await admin
      .from('zawodnicy')
      .select('id')
      .eq('id', zawodnikId)
      .eq('druzyna_id', invite.druzyna_id)
      .maybeSingle();

    if (zawodnikError) {
      return { error: `Nie udało się sprawdzić zawodnika: ${zawodnikError.message}` };
    }
    if (!zawodnik) {
      return { error: 'Zaproszenie nie wskazuje zawodnika tej drużyny.' };
    }

    // Trener, który jest też rodzicem, nie traci roli w kadrze.
    if (!membership) {
      const { error } = await admin.from('druzyna_czlonkowie').insert({
        druzyna_id: invite.druzyna_id,
        user_id: userId,
        rola: 'rodzic',
        email: invite.email,
      });
      if (error) {
        return { error: `Nie udało się dodać do drużyny: ${error.message}` };
      }
    }

    const { data: guardianship, error: guardianshipError } = await admin
      .from('zawodnik_opiekunowie')
      .select('id')
      .eq('zawodnik_id', zawodnikId)
      .eq('user_id', userId)
      .maybeSingle();

    if (guardianshipError) {
      return { error: `Nie udało się sprawdzić opieki: ${guardianshipError.message}` };
    }

    if (!guardianship) {
      const { error } = await admin
        .from('zawodnik_opiekunowie')
        .insert({ zawodnik_id: zawodnikId, user_id: userId });
      if (error) {
        return { error: `Nie udało się powiązać z zawodnikiem: ${error.message}` };
      }
    }
  } else {
    if (membership && (membership.rola === 'admin' || membership.rola === 'trener')) {
      return { error: 'To konto należy już do tej drużyny.' };
    }

    const payload = {
      rola: invite.rola,
      email: invite.email,
    };

    const { error } = membership
      ? await admin.from('druzyna_czlonkowie').update(payload).eq('id', membership.id)
      : await admin.from('druzyna_czlonkowie').insert({
          ...payload,
          druzyna_id: invite.druzyna_id,
          user_id: userId,
        });

    if (error) {
      return { error: `Nie udało się przypisać roli: ${error.message}` };
    }
  }

  const { data: accepted, error: acceptError } = await admin
    .from('druzyna_zaproszenia')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invite.id)
    .is('accepted_at', null)
    .select('id');

  if (acceptError) {
    return { error: `Nie udało się oznaczyć zaproszenia: ${acceptError.message}` };
  }
  if (!accepted || accepted.length === 0) {
    return { error: 'Zaproszenie zostało już przyjęte.' };
  }

  return { druzynaId: invite.druzyna_id };
}


export async function wylogujDoAuthZaproszenia(
  token: string,
  destination: 'login' | 'signup',
): Promise<never> {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    redirect('/auth/sign-up');
  }
  if (destination !== 'login' && destination !== 'signup') {
    redirect(`/zaproszenia/${token}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(`Nie udało się wylogować: ${error.message}`);
  }

  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  const authPath = destination === 'login' ? '/auth/login' : '/auth/sign-up';
  redirect(`${authPath}?next=${encodeURIComponent(`/zaproszenia/${token}`)}`);
}

export async function acceptTeamInvite(
  token: string,
  _previousState: AcceptInviteState,
  formData: FormData,
): Promise<AcceptInviteState> {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return { error: 'Nieprawidłowy link zaproszenia.' };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { error: 'Zaloguj się, aby przyjąć zaproszenie.' };
  }

  const { data: consent, error: consentReadError } = await supabase
    .from('user_consents')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (consentReadError) {
    return { error: `Nie udało się sprawdzić zgód: ${consentReadError.message}` };
  }

  if (!consent && formData.get('acceptLegal') !== 'on') {
    return { error: 'Zaakceptuj Regulamin i Politykę prywatności, aby kontynuować.' };
  }

  if (!consent) {
    const { error } = await supabase.from('user_consents').upsert(
      {
        user_id: user.id,
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
        accepted_at: new Date().toISOString(),
      },
      { onConflict: 'user_id', ignoreDuplicates: true },
    );

    if (error) {
      return { error: `Nie udało się zapisać zgody: ${error.message}` };
    }
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const { data: acceptResult, error: inviteError } = await supabase.rpc(
    'accept_team_invite',
    { p_token_hash: tokenHash },
  );

  let druzynaId: string | null =
    typeof acceptResult === 'string' ? acceptResult : null;

  if (inviteError) {
    // Brak constraintu w bazie (patrz komentarz wyżej) — kończymy
    // przyjęcie zaproszenia po stronie serwera, bez RPC.
    if (!isMissingConstraintError(inviteError)) {
      return { error: inviteError.message };
    }

    const fallback = await acceptInviteWithoutConstraint(
      tokenHash,
      user.id,
      user.email ?? null,
    );

    if ('error' in fallback) {
      return { error: fallback.error };
    }

    druzynaId = fallback.druzynaId;
  }

  if (!druzynaId) {
    return { error: 'Nie udało się przyjąć zaproszenia.' };
  }

  // Rola decyduje o miejscu docelowym: rodzic trafia do swojego panelu,
  // kadra do pulpitu trenera. Cookie aktywnej drużyny ustawiamy w obu
  // przypadkach (przydaje się, gdy rodzic jest też trenerem).
  const { data: membership } = await supabase
    .from('druzyna_czlonkowie')
    .select('rola')
    .eq('druzyna_id', druzynaId)
    .eq('user_id', user.id)
    .maybeSingle();

  const destination = membership?.rola === 'rodzic' ? '/rodzic' : '/dashboard';

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_DRUZYNA_COOKIE, druzynaId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NODE_ENV === 'production',
  });

  revalidatePath('/', 'layout');
  redirect(destination);
}
