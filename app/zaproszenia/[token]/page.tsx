import Link from 'next/link';
import { createHash } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { wylogujDoAuthZaproszenia } from './actions';
import { AcceptInviteForm } from './AcceptInviteForm';

export default async function TeamInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const admin = createAdminClient();
  const tokenHash = validToken
    ? createHash('sha256').update(token).digest('hex')
    : '';

  const { data: activeInvites, error: inviteError } = validToken
    ? await admin.rpc('get_active_team_invite', { p_token_hash: tokenHash })
    : { data: [], error: null };

  if (inviteError) {
    throw new Error(`Nie udało się odczytać zaproszenia: ${inviteError.message}`);
  }

  const invite = activeInvites?.[0] ?? null;
  const teamName = invite?.team_name ?? null;
  const isActive = Boolean(invite);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let requiresConsent = false;
  if (user) {
    const { data: consent, error: consentError } = await supabase
      .from('user_consents')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (consentError) {
      throw new Error(`Nie udało się sprawdzić zapisanych zgód: ${consentError.message}`);
    }
    requiresConsent = !consent;
  }

  const nextPath = `/zaproszenia/${token}`;
  const loginUrl = `/auth/login?next=${encodeURIComponent(nextPath)}&email=${encodeURIComponent(invite?.email ?? '')}`;
  const signupUrl = `/auth/sign-up?next=${encodeURIComponent(nextPath)}&email=${encodeURIComponent(invite?.email ?? '')}`;
  const emailMatches = Boolean(
    user?.email &&
    invite?.email &&
    user.email.toLowerCase() === invite.email.toLowerCase(),
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#020617] p-4 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl">
        <h1 className="text-xl font-bold">Zaproszenie do drużyny</h1>

        {!isActive || !teamName ? (
          <p className="mt-3 text-sm text-white/65">
            Ten link jest nieprawidłowy, został cofnięty albo wygasł.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Zaproszono Cię do drużyny <strong className="text-white">{teamName}</strong> jako{' '}
              {invite?.rola === 'admin' ? 'kierownik' : 'trener'}.
              Link jest przypisany do adresu <strong className="text-white">{invite?.email}</strong>.
            </p>

            {!user ? (
              <div className="mt-6 space-y-3">
                <Link
                  href={loginUrl}
                  className="block rounded-xl bg-green-500 px-4 py-3 text-center text-sm font-bold text-white hover:bg-green-400"
                >
                  Zaloguj się i dołącz
                </Link>
                <Link
                  href={signupUrl}
                  className="block rounded-xl border border-white/15 px-4 py-3 text-center text-sm font-semibold text-white/75 hover:bg-white/5"
                >
                  Utwórz konto
                </Link>
              </div>
            ) : !emailMatches ? (
              <div className="mt-6 space-y-3">
                <p className="text-sm text-white/65">
                  Wybierz konto przypisane do zaproszenia: <strong className="text-white">{invite?.email}</strong>.
                </p>
                <form action={wylogujDoAuthZaproszenia.bind(null, token, 'login')}>
                  <button
                    type="submit"
                    className="block w-full rounded-xl bg-green-500 px-4 py-3 text-center text-sm font-bold text-white hover:bg-green-400"
                  >
                    Zaloguj się i dołącz
                  </button>
                </form>
                <form action={wylogujDoAuthZaproszenia.bind(null, token, 'signup')}>
                  <button
                    type="submit"
                    className="block w-full rounded-xl border border-white/15 px-4 py-3 text-center text-sm font-semibold text-white/75 hover:bg-white/5"
                  >
                    Utwórz konto
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-6">
                {requiresConsent && (
                  <p className="mb-4 text-xs leading-relaxed text-white/55">
                    Przed dołączeniem zapoznaj się z dokumentami i potwierdź zgodę.
                  </p>
                )}
                <AcceptInviteForm
                  token={token}
                  requiresConsent={requiresConsent}
                  autoSubmit={!requiresConsent}
                />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
