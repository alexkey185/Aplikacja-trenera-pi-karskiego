// app/auth/sign-up/page.tsx
'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { safeNext, zbudujEmailRedirectTo } from '@/lib/auth/safe-redirect';
import { zapiszCookieZaproszenia } from '@/lib/auth/ciasteczko-zaproszenia';
import { przekierujTwardo } from '@/lib/auth/logowanie-haslem';
import { tokenZaproszeniaZPath } from '@/lib/zaproszenia';
import { rozbijPelneImie } from '@/lib/profil';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/lib/consents-version';

function SignUpPageContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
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
    if (isLoading || isGoogleLoading) return;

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

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isLoading) return;

    setIsGoogleLoading(true);

    // Ten sam zapas co przy rejestracji e-mailem: jeśli Google zgubi `next`
    // po drodze, `/auth/callback` odczyta ciasteczko zaproszenia.
    zapiszCookieZaproszenia(getNextPath());

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(getNextPath())}`,
        },
      });

      if (error) {
        setErrorMessage(`Błąd logowania Google: ${error.message}`);
        setIsGoogleLoading(false);
      }
    } catch (blad) {
      // Przy sukcesie przeglądarka wychodzi na Google, więc spinner zostaje.
      // Wyjątek (sieć, zablokowane okno) musi jednak odblokować przycisk.
      console.error('[auth/sign-up] Google OAuth nie wystartował', blad);
      setErrorMessage('Nie udało się połączyć z Google. Spróbuj ponownie.');
      setIsGoogleLoading(false);
    }
  };

  // Style zapisane w obiektach (zabezpieczenie przed brakiem Tailwinda)
  const styles = {
    container: { minHeight: '100vh', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-surface-0)', padding: '1rem', fontFamily: 'system-ui, sans-serif' },
    card: { width: '100%', maxWidth: '400px', backgroundColor: 'var(--color-surface-1)', border: '1px solid var(--color-line)', borderRadius: '1.5rem', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' },
    heading: { fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--color-fg)', textAlign: 'center' as const, marginBottom: '0.5rem', marginTop: 0 },
    subheading: { fontSize: '0.875rem', color: 'var(--color-fg-muted)', textAlign: 'center' as const, marginBottom: '2rem', marginTop: 0 },
    googleBtn: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', backgroundColor: '#ffffff', color: '#000000', fontWeight: 'bold', padding: '0.75rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer', marginBottom: '1.5rem' },
    dividerWrapper: { position: 'relative' as const, marginBottom: '1.5rem', textAlign: 'center' as const },
    dividerLine: { position: 'absolute' as const, top: '50%', left: 0, right: 0, borderTop: '1px solid var(--color-line)' },
    dividerText: { position: 'relative' as const, backgroundColor: 'var(--color-surface-1)', padding: '0 0.5rem', fontSize: '0.75rem', color: 'var(--color-fg-faint)', textTransform: 'uppercase' as const },
    label: { display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-fg-soft)', textTransform: 'uppercase' as const, marginBottom: '0.375rem' },
    input: { width: '100%', backgroundColor: 'var(--color-overlay-1)', border: '1px solid var(--color-line-strong)', borderRadius: '0.75rem', padding: '0.5rem 0.75rem', color: 'var(--color-fg)', outline: 'none', boxSizing: 'border-box' as const },
    submitBtn: { width: '100%', backgroundColor: '#22c55e', color: 'var(--color-fg)', fontWeight: 'bold', padding: '0.75rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer', marginTop: '0.5rem' },
    footer: { textAlign: 'center' as const, fontSize: '0.875rem', color: 'var(--color-fg-muted)', marginTop: '1.5rem' },
    link: { color: 'var(--color-ok)', fontWeight: 600, textDecoration: 'none' },
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.heading}>Zarejestruj się</h1>
        <p style={styles.subheading}>
          {dlaRodzica ? 'Utwórz konto rodzica' : 'Utwórz nowe konto trenera'}
        </p>
        {(invitedEmail || dlaRodzica) && (
          <p style={{ ...styles.subheading, marginBottom: '1.5rem', color: 'var(--color-ok-strong)' }}>
            {dlaRodzica
              ? 'Po założeniu konta automatycznie połączymy je z kartą Twojego dziecka.'
              : 'Po rejestracji uzyskasz dostęp do zaproszonej drużyny'}
          </p>
        )}

        {/* PRZYCISK GOOGLE */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isGoogleLoading || isLoading}
          style={styles.googleBtn}
        >
          {isGoogleLoading ? (
            <span style={{ display: 'inline-block', width: '1.25rem', height: '1.25rem', border: '2px solid rgba(0,0,0,0.3)', borderTopColor: '#000', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          <span>Kontynuuj z Google</span>
        </button>

        <div style={styles.dividerWrapper}>
          <div style={styles.dividerLine}></div>
          <span style={styles.dividerText}>lub</span>
        </div>

        {/* FORMULARZ E-MAIL */}
        <form onSubmit={handleEmailSignUp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={styles.label}>Imię i nazwisko</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jan Kowalski"
              required
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>E-mail</label>
            <input
              type="email"
              value={invitedEmail || email}
              onChange={(e) => {
                if (!invitedEmail) setEmail(e.target.value);
              }}
              readOnly={Boolean(invitedEmail)}
              placeholder={invitedEmail || undefined}
              required
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Hasło</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <label className="flex items-start gap-3 text-xs leading-relaxed text-fg-muted">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              required
              className="mt-0.5 h-4 w-4 shrink-0 accent-green-500"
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

          {errorMessage && (
            <p role="alert" className="text-sm text-danger-strong">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading || isGoogleLoading || !acceptedTerms}
            style={{ ...styles.submitBtn, opacity: (isLoading || isGoogleLoading) ? 0.5 : 1 }}
          >
            {isLoading ? 'Tworzenie konta...' : 'Utwórz konto'}
          </button>
        </form>

        <div style={styles.footer}>
          Masz już konto?{' '}
          <Link href={loginHref} style={styles.link}>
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