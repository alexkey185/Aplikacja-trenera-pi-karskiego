'use server';

import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/consents';

export type AcceptInviteState = { error?: string } | null;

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
  const { data: druzynaId, error: inviteError } = await supabase.rpc(
    'accept_team_invite',
    { p_token_hash: tokenHash },
  );

  if (inviteError) {
    return { error: inviteError.message };
  }
  if (typeof druzynaId !== 'string') {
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
