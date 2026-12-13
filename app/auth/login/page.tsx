// app/auth/login/page.tsx
'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { safeNext } from '@/lib/auth/safe-redirect';
import { zalogujHaslem } from '@/lib/auth/logowanie-haslem';

function LoginPageContent() {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const searchParams = useSearchParams();
  const invitedEmail = searchParams.get('email')?.trim().toLowerCase() ?? '';
  const effectiveEmail = invitedEmail || email;
  // `existing=1` ustawia strona rejestracji, gdy adres ma już konto — Supabase
  // nie wysyła wtedy ponownego maila potwierdzającego, więc zamiast
  // "sprawdź skrzynkę" pokazujemy jasną instrukcję logowania.
  const existingAccount = searchParams.get('existing') === '1';
  // Strona zaproszenia dokłada `rola=rodzic`, gdy prowadzi opiekuna. Bez tego
  // rodzic czytał „Wróć do zarządzania drużyną” i nie wiedział, po co ma się
  // logować.
  const dlaRodzica = searchParams.get('rola') === 'rodzic';
  // Reset hasła też przenosi kontekst zaproszenia: po ustawieniu nowego hasła
  // użytkownik wraca na logowanie, a stamtąd prosto na `/zaproszenia/<token>`.
  const resetUrl = (() => {
    const next = safeNext(searchParams.get('next'), '/dashboard');
    const params = new URLSearchParams();
    if (invitedEmail) params.set('email', invitedEmail);
    if (next !== '/dashboard') params.set('next', next);
    const query = params.toString();
    return query ? `/auth/forgot-password?${query}` : '/auth/forgot-password';
  })();
  
  // Jeden klient na całe życie ekranu (jak w pozostałych formularzach auth).
  // Tworzony w każdym renderze oznaczał nowy auth-js przy każdym znaku
  // wpisanym w pole — kilka równoległych listenerów i wyścig o ciasteczko.
  const supabase = useMemo(() => createClient(), []);

  const getNextPath = () =>
    safeNext(searchParams.get('next'), '/dashboard');

  // Link „Nie masz konta?” przenosi kontekst zaproszenia: `next` (po
  // `safeNext`), adres z zaproszenia i `rola=rodzic`. Wcześniej `email`
  // zostawał w adresie logowania, a rejestracja pokazywała puste pole.
  const signupHref = (() => {
    const next = getNextPath();
    const params = new URLSearchParams();
    if (next !== '/dashboard') params.set('next', next);
    if (invitedEmail) params.set('email', invitedEmail);
    if (dlaRodzica) params.set('rola', 'rodzic');
    const query = params.toString();
    return query ? `/auth/sign-up?${query}` : '/auth/sign-up';
  })();

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isGoogleLoading) return;

    setIsLoading(true);

    try {
      // `zalogujHaslem()` sam robi twardą nawigację (`window.location.assign`)
      // i nigdy nie rzuca. Wcześniej stało tu `router.push()` + `router.refresh()`
      // bez `try/catch`: na iPhonie (PWA) odświeżenie anulowało nawigację,
      // której App Router jeszcze nie wysłał, a wyjątek z zapisu ciasteczka
      // kończył funkcję przed zdjęciem „Logowanie...”. Efekt: 200 z
      // `/auth/v1/token` i martwy formularz do przeładowania aplikacji.
      const wynik = await zalogujHaslem({
        email: effectiveEmail,
        haslo: password,
        next: searchParams.get('next'),
        signIn: (dane) => supabase.auth.signInWithPassword(dane),
      });

      if (!wynik.ok) {
        toast.error('Błąd logowania', { description: wynik.komunikat });
      }
    } finally {
      // Stan ładowania zdejmujemy ZAWSZE — także po sukcesie. Jeśli twarda
      // nawigacja jeszcze się nie zaczęła (słabe LTE), przycisk wraca do
      // „Zaloguj się”, zamiast wisieć na „Logowanie...” do końca życia karty.
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isLoading) return;

    setIsGoogleLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(getNextPath())}`,
        },
      });

      if (error) {
        toast.error('Błąd Google', { description: error.message });
        setIsGoogleLoading(false);
      }
    } catch (blad) {
      // Przy sukcesie przeglądarka wychodzi na Google, więc spinner zostaje.
      // Wyjątek (sieć, zablokowane okno) musi jednak odblokować przycisk.
      console.error('[auth/login] Google OAuth nie wystartował', blad);
      toast.error('Błąd Google', {
        description: 'Nie udało się połączyć z Google. Spróbuj ponownie.',
      });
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
    banner: { backgroundColor: 'rgba(34,197,94,0.12)', border: '1px solid var(--color-ok)', borderRadius: '0.75rem', padding: '0.75rem', marginBottom: '1.5rem', fontSize: '0.8125rem', lineHeight: 1.5, color: 'var(--color-fg-soft)' },
    bannerLink: { display: 'inline-block', marginTop: '0.5rem', color: 'var(--color-ok)', fontWeight: 600, textDecoration: 'none' },
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.heading}>Zaloguj się</h1>
        <p style={styles.subheading}>
          {dlaRodzica
            ? 'Zaloguj się, aby połączyć konto z dzieckiem'
            : 'Wróć do zarządzania drużyną'}
        </p>
        {existingAccount && (
          <div style={styles.banner} role="status">
            <p style={{ margin: 0 }}>
              Ten adres e-mail ma już konto — nie wysyłamy ponownego maila
              potwierdzającego. Zaloguj się hasłem ustawionym przy rejestracji.
            </p>
            <Link href={resetUrl} style={styles.bannerLink}>
              Nie pamiętam hasła
            </Link>
          </div>
        )}
        {invitedEmail && (
          <p style={{ ...styles.subheading, marginBottom: '1.5rem', color: 'var(--color-ok-strong)' }}>
            Zaproszenie jest przypisane do: {invitedEmail}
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
        <form onSubmit={handleEmailLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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

          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            style={{ ...styles.submitBtn, opacity: (isLoading || isGoogleLoading) ? 0.5 : 1 }}
          >
            {isLoading ? 'Logowanie...' : 'Zaloguj się'}
          </button>
        </form>

        <div style={styles.footer}>
          Nie masz konta?{' '}
          <Link href={signupHref} style={styles.link}>
            Zarejestruj się
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}