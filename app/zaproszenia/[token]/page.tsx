import type { Metadata } from 'next';
import Link from 'next/link';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { LogoDruzyny } from '@/components/LogoDruzyny';
import { maskujNumer } from '@/lib/zaproszenia';
import { emailZaproszeniaPasuje } from '@/lib/auth/zaproszenie-przeplyw';
import { przegladarkaWbudowana } from '@/lib/instalacja';
import { wylogujDoAuthZaproszenia } from './actions';
import { AcceptInviteForm } from './AcceptInviteForm';

export const metadata: Metadata = {
  title: 'Talent.',
  description: 'Twoja drużyna, Twoje zasady',
};

export default async function TeamInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const userAgent = (await headers()).get('user-agent') ?? '';
  // Link zaproszenia najczęściej przychodzi WhatsAppem albo mailem, więc
  // otwiera się w przeglądarce wbudowanej (WhatsApp, Messenger, aplikacja
  // pocztowa). Tam logowanie Google potrafi się nie dokończyć — baner mówi
  // wprost, jak przejść do Chrome/Safari, zanim użytkownik straci czas.
  const aplikacjaWbudowana = przegladarkaWbudowana(userAgent);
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
  const { data: druzynaZaproszenia } = invite?.druzyna_id
    ? await admin.from('druzyny').select('logo_url').eq('id', invite.druzyna_id).maybeSingle()
    : { data: null };
  const teamLogoUrl = druzynaZaproszenia?.logo_url ?? null;
  const isActive = Boolean(invite);
  const rola = invite?.rola ?? null;
  const isParentInvite = rola === 'rodzic';
  const dziecko = invite?.zawodnik_imie
    ? `${invite.zawodnik_imie} ${invite.zawodnik_nazwisko ?? ''}`.trim()
    : null;

  /**
   * Kontakt, na który wystawiono zaproszenie. E-mail bywa `null` — trener
   * zaprosił samym numerem z karty zawodnika. Wtedy uprawnia token, a nie
   * adres logowania, więc strona nie może żądać „właściwego” e-maila.
   */
  const kontaktEmail = invite?.email ?? null;
  const kontaktTelefon = invite?.telefon ? maskujNumer(invite.telefon) : null;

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
  // `email` podajemy w linku tylko wtedy, gdy zaproszenie ma adres — przy
  // zaproszeniu „na numer” nie ma czego podpowiadać w formularzu logowania.
  const emailParam = kontaktEmail ? `&email=${encodeURIComponent(kontaktEmail)}` : '';
  const rolaParam = isParentInvite ? '&rola=rodzic' : '';
  const loginUrl = `/auth/login?next=${encodeURIComponent(nextPath)}${emailParam}${rolaParam}`;
  const signupUrl = `/auth/sign-up?next=${encodeURIComponent(nextPath)}${emailParam}${rolaParam}`;
  /**
   * Zaproszenie z e-mailem: dołączyć może tylko konto o tym adresie.
   * Zaproszenie „na numer”: autoryzuje token, więc wystarczy być zalogowanym.
   */
  const emailMatches = emailZaproszeniaPasuje({
    emailZaproszenia: kontaktEmail,
    emailKonta: user?.email,
    zalogowany: Boolean(user),
  });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-0 p-4 text-fg">
      <section className="w-full max-w-md rounded-3xl border border-line bg-surface-1/90 p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <LogoDruzyny
            logoUrl={teamLogoUrl}
            nazwa={teamName}
            alt={teamName ? `Herb klubu ${teamName}` : ''}
            szerokosc={48}
            className="h-12 w-12 rounded-2xl"
          />
          <h1 className="text-xl font-bold">Zaproszenie do drużyny</h1>
        </div>

        {!isActive || !teamName ? (
          <div className="mt-3 space-y-4">
            <p
              role="status"
              className="rounded-xl border border-warn/40 bg-overlay-1 p-3 text-sm leading-relaxed text-fg-soft"
            >
              Ten link jest nieprawidłowy, został cofnięty albo wygasł.
              Poproś osobę, która Cię zaprosiła, o nowy link — stary nie
              zadziała ponownie.
            </p>
            <Link
              href={user ? '/dashboard' : '/auth/login'}
              className="block rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold text-fg-soft hover:bg-overlay-1"
            >
              {user ? 'Przejdź do pulpitu' : 'Przejdź do logowania'}
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-fg-muted">
              {isParentInvite && dziecko ? (
                <>
                  Zaproszono Cię do drużyny <strong className="text-fg">{teamName}</strong> jako
                  opiekuna zawodnika <strong className="text-fg">{dziecko}</strong>.{' '}
                </>
              ) : (
                <>
                  Zaproszono Cię do drużyny <strong className="text-fg">{teamName}</strong> jako{' '}
                  {rola === 'admin' ? 'kierownik' : 'trener'}.{' '}
                </>
              )}
              {kontaktEmail ? (
                <>
                  Link jest przypisany do adresu{' '}
                  <strong className="text-fg">{kontaktEmail}</strong>.
                </>
              ) : kontaktTelefon ? (
                <>
                  Link jest przypisany do numeru{' '}
                  <strong className="text-fg">{kontaktTelefon}</strong> — konto możesz założyć na
                  dowolny adres e-mail.
                </>
              ) : (
                <>Link jest jednorazowy i wygasa po 7 dniach.</>
              )}
            </p>

            {aplikacjaWbudowana && !emailMatches && (
              <div
                role="status"
                className="mt-5 rounded-2xl border border-warn/40 bg-overlay-1 p-4 text-left"
              >
                <p className="text-sm font-semibold text-fg">
                  Otwórz ten link w Chrome lub Safari
                </p>
                <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                  Wykryto przeglądarkę w aplikacji {aplikacjaWbudowana}.
                  Kliknij <strong className="text-fg-soft">⋯ → „Otwórz
                  w przeglądarce”</strong> — inaczej logowanie Google może nie
                  zadziałać lub będzie trzeba logować się dwa razy.
                </p>
              </div>
            )}


            {!user ? (
              <div className="mt-6 space-y-3">
                <Link
                  href={loginUrl}
                  className="block rounded-xl bg-ok-solid px-4 py-3 text-center text-sm font-bold text-on-ok hover:bg-ok-solid-hover"
                >
                  Zaloguj się i dołącz
                </Link>
                <Link
                  href={signupUrl}
                  className="block rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold text-fg-soft hover:bg-overlay-1"
                >
                  Utwórz konto
                </Link>
              </div>
            ) : !emailMatches ? (
              <div className="mt-6 space-y-3">
                <p
                  role="alert"
                  className="rounded-xl border border-warn/40 bg-overlay-1 p-3 text-sm leading-relaxed text-fg-soft"
                >
                  <strong className="block text-fg">
                    To zaproszenie jest dla innego konta
                  </strong>
                  Wystawiono je na adres{' '}
                  <strong className="text-fg">{kontaktEmail}</strong>
                  {user.email ? (
                    <>
                      , a jesteś zalogowany jako{' '}
                      <strong className="text-fg">{user.email}</strong>
                    </>
                  ) : null}
                  . Wyloguj się jednym kliknięciem i wejdź na właściwe konto —
                  po zalogowaniu wrócisz prosto tutaj.
                </p>
                <form
                  action={wylogujDoAuthZaproszenia.bind(
                    null,
                    token,
                    'login',
                    isParentInvite ? 'rodzic' : null,
                    kontaktEmail,
                  )}
                >
                  <button
                    type="submit"
                    className="block w-full rounded-xl bg-ok-solid px-4 py-3 text-center text-sm font-bold text-on-ok hover:bg-ok-solid-hover"
                  >
                    Wyloguj się i zaloguj na właściwe konto
                  </button>
                </form>
                <form
                  action={wylogujDoAuthZaproszenia.bind(
                    null,
                    token,
                    'signup',
                    isParentInvite ? 'rodzic' : null,
                    kontaktEmail,
                  )}
                >
                  <button
                    type="submit"
                    className="block w-full rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold text-fg-soft hover:bg-overlay-1"
                  >
                    Wyloguj się i utwórz konto na ten adres
                  </button>
                </form>
                {/* Najczęstsza przyczyna tego ekranu: trener wziął adres z karty
                    zawodnika (np. służbowy), a rodzic ma konto na innym. Bez tej
                    podpowiedzi rodzic krąży między logowaniem i rejestracją. */}
                {isParentInvite && (
                  <p className="text-xs leading-relaxed text-fg-faint">
                    Nie masz konta na ten adres? Poproś trenera o nowe zaproszenie{' '}
                    <strong className="text-fg-soft">na numer telefonu</strong> — przy takim
                    zaproszeniu konto możesz założyć na dowolny e-mail.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-6">
                {requiresConsent && (
                  <p className="mb-4 text-xs leading-relaxed text-fg-muted">
                    Przed dołączeniem zapoznaj się z dokumentami i potwierdź zgodę.
                  </p>
                )}
                <AcceptInviteForm
                  token={token}
                  requiresConsent={requiresConsent}
                  autoSubmit={!requiresConsent}
                  isParent={isParentInvite}
                  invitedEmail={kontaktEmail}
                />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
