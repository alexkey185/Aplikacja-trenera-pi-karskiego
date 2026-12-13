// app/auth/sign-up/page.tsx
'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Mail, UserPlus, UserRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { safeNext, zbudujEmailRedirectTo } from '@/lib/auth/safe-redirect';
import { zapiszCookieZaproszenia } from '@/lib/auth/ciasteczko-zaproszenia';
import { przekierujTwardo } from '@/lib/auth/logowanie-haslem';
import { tokenZaproszeniaZPath } from '@/lib/zaproszenia';
import { rozbijPelneImie } from '@/lib/profil';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/consents-version';
import { AuthField } from '@/components/AuthField';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { SubmitButton } from '@/components/SubmitButton';

function SignUpPageContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitedEmail = searchParams.get('email')?.trim().toLowerCase() ?? '';
  const effectiveEmail = invitedEmail || email;

  // Jeden klient na całe życie ekranu (jak w logowaniu i pozostałych
  // formularzach auth) — `createClient()` w renderze tworzył nowy auth-js przy
  // każdym wpisanym znaku, czyli kilka listenerów i wyścig o ciasteczko.
  const supabase = useMemo(() => createClient(), []);

  const getNextPath = () =>
    safeNext(searchParams.get('next'), '/dashboard');

  // ── Kontekst zaproszenia ─────────────────────────────────────
  // Rodzic przychodzi tu z publicznej strony `/zaproszenia/<token>` — dostaje
  // wtedy `next` z zaproszeniem i `rola=rodzic` (dokłada je strona zaproszenia).
  // Bez tego rozróżnienia czytał „utwórz konto trenera” i podpisywał
  // oświadczenie, że jako trener przetwarza dane zawodników — czyli wychodził
  // z formularza, bo „to nie dla mnie”.
  const tokenZaproszenia = tokenZaproszeniaZPath(getNextPath());
  const dlaRodzica = searchParams.get('rola') === 'rodzic';
  const zZaproszenia = Boolean(tokenZaproszenia || dlaRodzica);
  const rolaParam = dlaRodzica ? '&rola=rodzic' : '';

  // Link „Masz już konto?” musi przenieść cały kontekst zaproszenia: `next`
  // (po `safeNext`), adres z zaproszenia i `rola=rodzic`. Bez tego rodzic
  // z maila zaproszenia trafiał na ogólne logowanie trenera.
  const loginHref = (() => {
    const next = getNextPath();
    const params = new URLSearchParams();
    if (next !== '/dashboard') params.set('next', next);
    if (invitedEmail) params.set('email', invitedEmail);
    if (dlaRodzica) params.set('rola', 'rodzic');
    const query = params.toString();
    return query ? `/auth/login?${query}` : '/auth/login';
  })();

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    // Zgoda jest wymagana, ale przycisk zostaje w pełnym kolorze marki —
    // wyłączony `SubmitButton` bladł w jasnym motywie do ~3:1. Zamiast tego
    // pokazujemy konkretny komunikat, tak jak przy innych błędach formularza.
    if (!acceptedTerms) {
      setErrorMessage('Zaakceptuj Regulamin i Politykę prywatności, aby założyć konto.');
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    // Ciasteczko zapasowe: jeśli `next` prowadzi na zaproszenie, zapisujemy
    // ścieżkę na 30 min. Klient poczty (WP Poczta, Onet) potrafi otworzyć
    // link potwierdzający bez query, a wtedy `/auth/confirm` odtworzy cel
    // właśnie z tego ciasteczka — zamiast pustego pulpitu trenera.
    zapiszCookieZaproszenia(getNextPath());

    const acceptedAt = new Date().toISOString();
    // Formularz ma jedno pole „Imię i nazwisko”, ale profil (i powitania)
    // czytają `imie`/`nazwisko`. Zapisujemy więc oba warianty: rozbite pola
    // od razu po rejestracji, a `full_name` zostaje dla ekranów, które
    // pokazują pełne imię i nazwisko jednym ciągiem.
    const { imie, nazwisko } = rozbijPelneImie(fullName);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: effectiveEmail,
        password,
        options: {
          emailRedirectTo: zbudujEmailRedirectTo(
            window.location.origin,
            getNextPath(),
          ),
          data: {
            full_name: fullName.trim(),
            imie,
            nazwisko,
            accepted_terms: acceptedTerms,
            terms_version: TERMS_VERSION,
            privacy_version: PRIVACY_VERSION,
            accepted_at: acceptedAt,
            signup_user_agent: navigator.userAgent,
            ...(tokenZaproszenia ? { pending_team_invite_token: tokenZaproszenia } : {}),
          },
        },
      });

      if (error) {
        setErrorMessage(`Błąd rejestracji: ${error.message}`);
        return;
      }

      // Supabase nie wysyła ponownie maila potwierdzającego, gdy konto z tym
      // adresem już istnieje (ochrona przed enumeracją kont) — wtedy zwraca
      // użytkownika z pustą listą tożsamości i bez sesji. Zamiast ekranu
      // "sprawdź maila" kierujemy na logowanie.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const next = getNextPath();
        router.push(
          `/auth/login?email=${encodeURIComponent(effectiveEmail)}&existing=1${
            next !== '/dashboard' ? `&next=${encodeURIComponent(next)}` : ''
          }${rolaParam}`,
        );
        return;
      }

      if (data.session) {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          setErrorMessage('Konto utworzono, ale nie udało się potwierdzić zalogowania. Spróbuj się zalogować.');
          return;
        }

        const { error: consentError } = await supabase.from('user_consents').upsert(
          {
            user_id: user.id,
            terms_version: TERMS_VERSION,
            privacy_version: PRIVACY_VERSION,
            accepted_at: acceptedAt,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'user_id', ignoreDuplicates: true },
        );

        if (consentError) {
          setErrorMessage(`Konto utworzono, ale nie udało się zapisać zgody: ${consentError.message}`);
          return;
        }

        // Twarda nawigacja, tak jak po logowaniu hasłem: ciasteczka sesji są już
        // zapisane, a `router.push()` + `router.refresh()` w tej samej klatce
        // potrafiło na iOS PWA anulować nawigację, której App Router jeszcze nie
        // wysłał — formularz zostawał wtedy na „Tworzenie konta...” do końca
        // życia karty.
        if (!przekierujTwardo(getNextPath())) {
          setErrorMessage('Konto utworzono. Odśwież stronę, aby wejść do panelu.');
        }
        return;
      }

      router.push(`/auth/sign-up-success?next=${encodeURIComponent(getNextPath())}`);
    } catch (blad) {
      // Bez tego `catch` wyjątek z `signUp()` (np. zablokowane ciasteczko
      // w Safari) kończył funkcję przed zdjęciem stanu ładowania.
      console.error('[auth/sign-up] rejestracja nie powiodła się', blad);
      setErrorMessage('Nie udało się utworzyć konta. Sprawdź połączenie i spróbuj ponownie.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full" data-testid="auth-karta">
      <div className="rounded-3xl border border-line bg-surface-1 p-5 shadow-2xl sm:p-7">
        <header className="text-center">
          <h1 className="text-2xl font-bold text-fg">Załóż konto</h1>
          {zZaproszenia ? (
            <>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-ok/40 bg-ok/10 px-3 py-1 text-xs font-semibold text-ok-strong">
                <UserPlus className="h-3.5 w-3.5" aria-hidden />
                Zaproszenie do drużyny
              </span>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                {dlaRodzica
                  ? 'Po założeniu konta automatycznie połączymy je z kartą Twojego dziecka.'
                  : 'Po założeniu konta od razu wejdziesz do zaproszonej drużyny.'}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-fg-muted">
              Konto trenera — zarządzaj drużyną w jednym miejscu.
            </p>
          )}
          {invitedEmail && (
            <p className="mt-2 text-xs text-fg-muted">
              Zaproszenie jest przypisane do <strong className="text-fg-soft">{invitedEmail}</strong>.
            </p>
          )}
        </header>

        <div className="mt-6">
          <GoogleSignInButton
            supabase={supabase}
            next={getNextPath()}
            loginHint={invitedEmail || null}
            disabled={isLoading}
            onError={setErrorMessage}
          />
        </div>

        <div className="relative my-5" aria-hidden>
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-line" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-surface-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
              lub e-mailem
            </span>
          </div>
        </div>

        <form onSubmit={handleEmailSignUp} noValidate className="space-y-4">
          <AuthField
            icon={UserRound}
            label="Imię i nazwisko"
            name="full_name"
            id="signup-name"
            autoComplete="name"
            value={fullName}
            onChange={setFullName}
            placeholder="Jan Kowalski"
          />

          <AuthField
            icon={Mail}
            label="E-mail"
            name="email"
            id="signup-email"
            type="email"
            autoComplete="email"
            value={invitedEmail || email}
            onChange={(wartosc) => {
              if (!invitedEmail) setEmail(wartosc);
            }}
            readOnly={Boolean(invitedEmail)}
            placeholder={invitedEmail || 'trener@example.com'}
            hint={
              invitedEmail
                ? 'Adres z zaproszenia — dostęp przypiszemy właśnie do niego.'
                : undefined
            }
          />

          <AuthField
            icon={Lock}
            label="Hasło"
            name="password"
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            placeholder="Minimum 8 znaków"
          />

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs leading-relaxed text-danger-strong"
            >
              {errorMessage}
            </p>
          )}

          {/* Zgoda w osobnym, obramowanym bloku: na telefonie checkbox
              przyklejony do akapitu 10 px czytał się jak przypis, a jego
              pole dotyku miało szerokość samego kwadratu. */}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2 p-3 text-sm leading-relaxed text-fg-soft">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              required
              className="mt-0.5 h-5 w-5 shrink-0 rounded accent-ok-solid"
            />
            <span>
              Akceptuję{' '}
              <Link href="/regulamin" className="font-semibold text-ok underline underline-offset-2">
                Regulamin
              </Link>{' '}
              i{' '}
              <Link href="/prywatnosc" className="font-semibold text-ok underline underline-offset-2">
                Politykę prywatności
              </Link>
              {/* Rodzic nie jest administratorem danych zawodników — deklaracja
                  RODO dotyczy wyłącznie trenera, więc nie może się pojawić
                  w formularzu prowadzonym z linku zaproszenia dla rodzica. */}
              {dlaRodzica
                ? '.'
                : ', a jako trener zobowiązuję się przetwarzać dane zawodników zgodnie z RODO.'}
            </span>
          </label>

          <SubmitButton loading={isLoading} loadingLabel="Tworzenie konta...">
            Utwórz konto
          </SubmitButton>
        </form>

        <div className="mt-6 border-t border-line pt-5 text-center text-sm text-fg-muted">
          Masz już konto?{' '}
          <Link href={loginHref} className="font-semibold text-ok hover:text-ok-strong">
            Zaloguj się
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={null}>
      <SignUpPageContent />
    </Suspense>
  );
}

