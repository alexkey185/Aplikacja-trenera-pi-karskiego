'use server';

import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { COOKIE_ZAPROSZENIA } from '@/lib/auth/ciasteczko-zaproszenia';
import {
  celPoPrzyjeciuZaproszenia,
  WZOR_TOKENA_ZAPROSZENIA,
  zbudujAuthUrlZaproszenia,
} from '@/lib/auth/zaproszenie-przeplyw';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/consents';
import { getErrorMessage } from '@/lib/errors';

export type AcceptInviteState = { error?: string } | null;

// ─────────────────────────────────────────────────────────────
// Przyjęcie zaproszenia idzie wyłącznie przez RPC accept_team_invite
// (SECURITY DEFINER — waliduje token, e-mail i drużynę w jednym miejscu).
// Gdyby baza nie miała constraintu `druzyna_czlonkowie_team_user_key`,
// RPC zwróci 42704. Nie obchodzimy tego w kodzie aplikacji: to zawsze
// znaczy, że schemat rozjechał się z repo, a naprawą jest migracja
// 20261206130000_druzyna_czlonkowie_unique_fix.sql.
// ─────────────────────────────────────────────────────────────
const MISSING_CONSTRAINT_RE =
  /constraint\s+"?(druzyna_czlonkowie_team_user_key|zawodnik_opiekunowie_zawodnik_user_key)"?\s+for\s+table\s+"?[a-z_]+"?\s+does\s+not\s+exist/i;

function isMissingConstraintError(error: {
  code?: string;
  message?: string;
}): boolean {
  return error.code === '42704' || MISSING_CONSTRAINT_RE.test(error.message ?? '');
}

export async function wylogujDoAuthZaproszenia(
  token: string,
  destination: 'login' | 'signup',
  rola: 'rodzic' | null = null,
  email: string | null = null,
): Promise<never> {
  if (!WZOR_TOKENA_ZAPROSZENIA.test(token)) {
    redirect('/auth/sign-up');
  }
  if (destination !== 'login' && destination !== 'signup') {
    redirect(`/zaproszenia/${token}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('[wylogujDoAuthZaproszenia] signOut:', error);
    throw new Error('Nie udało się wylogować. Spróbuj ponownie.');
  }

  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  // `next` z zaproszeniem musi przejść przez przelogowanie bez zmian — inaczej
  // po wejściu na właściwe konto użytkownik trafia na pulpit bez drużyny.
  // Builder pilnuje też, żeby `email` trafił do formularza tylko jako
  // poprawny adres (przy zaproszeniu „na numer” nie ma czego podpowiadać).
  const authUrl = zbudujAuthUrlZaproszenia({
    token,
    destination,
    rola,
    email,
  });
  redirect(authUrl ?? '/auth/sign-up');
}

export async function acceptTeamInvite(
  token: string,
  _previousState: AcceptInviteState,
  formData: FormData,
): Promise<AcceptInviteState> {
  if (!WZOR_TOKENA_ZAPROSZENIA.test(token)) {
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
    console.error('[acceptTeamInvite] odczyt zgód:', consentReadError);
    return { error: getErrorMessage(consentReadError) };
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
      console.error('[acceptTeamInvite] zapis zgody:', error);
      return { error: getErrorMessage(error) };
    }
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const { data: acceptResult, error: inviteError } = await supabase.rpc(
    'accept_team_invite',
    { p_token_hash: tokenHash },
  );

  const druzynaId: string | null =
    typeof acceptResult === 'string' ? acceptResult : null;

  if (inviteError) {
    // 42704 = brak constraintu, na który powołuje się funkcja → schemat
    // rozjechał się z repo. Naprawa: uruchom
    // supabase/migrations/20261206140000_accept_invite_bez_nazw_constraintow.sql
    if (isMissingConstraintError(inviteError)) {
      console.error('[acceptTeamInvite] brak constraintu w bazie:', inviteError.message);
      return {
        error:
          'Zaproszenie nie może zostać przyjęte — baza danych klubu wymaga aktualizacji. ' +
          'Skontaktuj się z administratorem klubu.',
      };
    }

    // ŚWIADOMY WYJĄTEK od reguły „surowy tekst nie trafia do UI”.
    // `accept_team_invite` rzuca wyłącznie polskie komunikaty dla użytkownika
    // („Zaproszenie wygasło, zostało cofnięte albo jest nieprawidłowe.”,
    // „Zaloguj się na adres e-mail, na który wysłano zaproszenie.”).
    // Przepuszczenie ich przez `getErrorMessage()` zamieniłoby konkretną
    // podpowiedź na „Wystąpił nieoczekiwany błąd” i zabrało rodzicowi jedyną
    // wskazówkę, co zrobić dalej.
    return { error: inviteError.message };
  }

  if (!druzynaId) {
    return { error: 'Nie udało się przyjąć zaproszenia.' };
  }

  // Rola decyduje o miejscu docelowym: rodzic trafia do swojego panelu,
  // kadra (także kierownik `admin`) do pulpitu trenera. Cookie aktywnej
  // drużyny ustawiamy w obu przypadkach (przydaje się, gdy rodzic jest też
  // trenerem).
  const { data: membership } = await supabase
    .from('druzyna_czlonkowie')
    .select('rola')
    .eq('druzyna_id', druzynaId)
    .eq('user_id', user.id)
    .maybeSingle();

  const destination = celPoPrzyjeciuZaproszenia(membership?.rola);

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_DRUZYNA_COOKIE, druzynaId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NODE_ENV === 'production',
  });
  // Kontekst zaproszenia jest już zużyty — ciasteczko zapasowe nie może
  // odsyłać użytkownika na `/zaproszenia/<token>` przy kolejnym potwierdzeniu
  // e-maila (np. zmiana adresu za miesiąc).
  cookieStore.delete(COOKIE_ZAPROSZENIA);

  // Ten sam powód dla metadanych konta: `pending_team_invite_token` jest
  // fallbackiem `/auth/confirm` i `/auth/callback`. Po przyjęciu zaproszenia
  // stary token prowadziłby do ekranu „link już użyty”. Czyszczenie jest
  // najlepsze-effort — brak wpisu nie może przewrócić udanej akceptacji.
  const { error: metadataError } = await supabase.auth.updateUser({
    data: { pending_team_invite_token: null },
  });
  if (metadataError) {
    console.warn('[acceptTeamInvite] nie udało się wyczyścić tokenu zaproszenia z metadanych:', metadataError);
  }

  revalidatePath('/', 'layout');
  redirect(destination);
}
