// app/auth/login/page.tsx
'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/auth/safe-redirect';
import { zapiszCookieZaproszenia } from '@/lib/auth/ciasteczko-zaproszenia';
import { zalogujHaslem } from '@/lib/auth/logowanie-haslem';
import { AuthField } from '@/components/AuthField';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { SubmitButton } from '@/components/SubmitButton';

function LoginPageContent() {
  const [isLoading, setIsLoading] = useState(false);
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
    if (isLoading) return;

    setIsLoading(true);

    try {
      // Zapas na wypadek, gdy logowanie odeśle użytkownika do potwierdzenia
      // e-maila (konto istnieje, ale nie jest potwierdzone): `/auth/confirm`
      // odtworzy z ciasteczka powrót na zaproszenie, gdy klient poczty obetnie
      // `?next=`. Dla zwykłego logowania cookie nie powstaje.
      zapiszCookieZaproszenia(getNextPath());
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

  return (
    <div className="w-full">
      <div className="rounded-3xl border border-line bg-surface-1 p-5 shadow-2xl sm:p-7">
        <header className="text-center">
          <h1 className="text-2xl font-bold text-fg">Zaloguj się</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {dlaRodzica
              ? 'Zaloguj się, aby połączyć konto z dzieckiem'
              : 'Wróć do zarządzania drużyną'}
          </p>
          {invitedEmail && (
            <p className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full border border-ok/40 bg-ok/10 px-3 py-1 text-xs font-semibold text-ok-strong">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">Zaproszenie do: {invitedEmail}</span>
            </p>
          )}
        </header>

        {existingAccount && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-ok/40 bg-ok/10 p-3 text-xs leading-relaxed text-fg-soft"
          >
            <p>
              Ten adres e-mail ma już konto — nie wysyłamy ponownego maila
              potwierdzającego. Zaloguj się hasłem ustawionym przy rejestracji.
            </p>
            <Link
              href={resetUrl}
              className="mt-2 inline-block font-semibold text-ok hover:text-ok-strong"
            >
              Nie pamiętam hasła
            </Link>
          </div>
        )}

        <div className="mt-6">
          <GoogleSignInButton
            supabase={supabase}
            next={getNextPath()}
            loginHint={invitedEmail || null}
            disabled={isLoading}
            onError={(komunikat) =>
              toast.error('Błąd Google', { description: komunikat })
            }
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

        <form onSubmit={handleEmailLogin} noValidate className="space-y-4">
          <AuthField
            icon={Mail}
            label="E-mail"
            name="email"
            id="login-email"
            type="email"
            autoComplete="email"
            value={invitedEmail || email}
            onChange={(wartosc) => {
              if (!invitedEmail) setEmail(wartosc);
            }}
            readOnly={Boolean(invitedEmail)}
            placeholder={invitedEmail || 'trener@example.com'}
          />

          <AuthField
            icon={Lock}
            label="Hasło"
            name="password"
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            placeholder="Twoje hasło"
            labelRight={
              <Link
                href={resetUrl}
                className="text-xs font-semibold text-ok hover:text-ok-strong"
              >
                Nie pamiętam hasła
              </Link>
            }
          />

          <SubmitButton loading={isLoading} loadingLabel="Logowanie...">
            Zaloguj się
          </SubmitButton>
        </form>

        <div className="mt-6 border-t border-line pt-5 text-center text-sm text-fg-muted">
          Nie masz konta?{' '}
          <Link href={signupHref} className="font-semibold text-ok hover:text-ok-strong">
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
