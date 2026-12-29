'use client';

import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/supabase/database.types';
import { zapiszCookieZaproszenia } from '@/lib/auth/ciasteczko-zaproszenia';

type KlientSupabase = SupabaseClient<Database>;

/**
 * Wspólny przycisk „Kontynuuj z Google” dla `/auth/login` i `/auth/sign-up`.
 *
 * Wcześniej każdy ekran rysował własny `<button>` ze stylami inline
 * (`backgroundColor: '#ffffff'`), a na telefonie tekst łamał się w środku
 * frazy i przycisk zlewał się z kartą. Teraz:
 *
 *  - pełna szerokość i własna ramka (`border-line-strong`) odcinają go od
 *    karty w obu motywach,
 *  - `min-h-[44px]` + `whitespace-nowrap` trzymają „Kontynuuj z Google”
 *    w jednej linii także przy 360 px,
 *  - logika OAuth i zapasowe ciasteczko zaproszenia zostają w jednym miejscu,
 *    ale klient Supabase przychodzi z ekranu — jeden klient na formularz,
 *    tak jak przy logowaniu hasłem (kilka instancji to kilka listenerów
 *    sesji i wyścig o ciasteczko),
 *  - przycisk blokuje się **synchronicznie** na czas startu przepływu PKCE:
 *    drugi klik (albo dwuklik na telefonie) w tej samej klatce nie może
 *    wystartować drugiego OAuth, bo drugi powrót z tym samym `code` kończy
 *    się `flow_state_not_found`. Blokada puszcza wyłącznie błąd z Supabase
 *    albo wyjątek — nigdy `finally`, bo w trakcie przekierowania do Google
 *    przycisk musi zostać zablokowany.
 */
export function GoogleSignInButton({
  supabase,
  next,
  loginHint = null,
  disabled = false,
  onError,
}: {
  supabase: KlientSupabase;
  /** Ścieżka po powrocie z Google (bezpieczna — po `safeNext`). */
  next: string;
  /**
   * Adres z zaproszenia. Google pokaże przy nim właściwe konto zamiast
   * ostatnio użytego — najczęstsza pomyłka przy zaproszeniu to zalogowanie
   * się prywatnym kontem zamiast służbowego (albo odwrotnie).
   */
  loginHint?: string | null;
  disabled?: boolean;
  onError?: (komunikat: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  // Ref zamiast samego `useState`: stan aktualizuje się dopiero przy
  // re-renderze, więc dwa tapnięcia w tej samej klatce (dwuklik, „sticky”
  // ekran dotykowy) przechodziły obie przez `if (loading)` i startowały dwa
  // przepływy PKCE. `current` ustawiamy przed pierwszym `await`.
  const wystartowal = useRef(false);

  const handleClick = async () => {
    if (wystartowal.current || loading || disabled) return;
    wystartowal.current = true;

    setLoading(true);

    // Ten sam zapas co przy rejestracji e-mailem: jeśli Google zgubi `next`
    // po drodze, `/auth/callback` odczyta ciasteczko zaproszenia.
    zapiszCookieZaproszenia(next);

    try {
      // Cel powrotu liczymy z AKTUALNEGO adresu przeglądarki, a nie ze
      // sztywnej zmiennej środowiskowej: musi to być ten sam host, na którym
      // Supabase zapisało cookie PKCE `code_verifier` (www vs bez www to dla
      // ciasteczek dwa różne adresy i przyczyna `flow_state_not_found`).
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            // Zawsze pokazuj wybór konta: przy wspólnym komputerze albo
            // telefonie OAuth potrafi po cichu użyć poprzedniego konta,
            // a zaproszenie jest przypisane do konkretnego adresu.
            prompt: 'select_account',
            ...(loginHint ? { login_hint: loginHint } : {}),
          },
        },
      });

      if (error) {
        onError?.(error.message);
        // Błąd Supabase = przepływ nie wystartował, więc można spróbować znowu.
        wystartowal.current = false;
        setLoading(false);
      }
      // Brak błędu: przeglądarka lada chwila wychodzi na Google. Blokady NIE
      // zdejmujemy (żadnego `finally`) — drugi klik w trakcie przekierowania
      // wystartowałby drugi przepływ PKCE i skończył się `flow_state_not_found`.
    } catch (blad) {
      // Wyjątek (sieć, zablokowane okno) znaczy, że do przekierowania nie
      // doszło — przycisk musi wrócić do stanu wyjściowego.
      console.error('[auth] Google OAuth nie wystartował', blad);
      onError?.('Nie udało się połączyć z Google. Spróbuj ponownie.');
      wystartowal.current = false;
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading}
      className="flex min-h-[48px] w-full items-center justify-center gap-3 whitespace-nowrap rounded-xl border border-line-strong bg-surface-0 px-4 text-sm font-semibold text-fg shadow-sm transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden focusable="false">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
      )}
      <span>Kontynuuj z Google</span>
    </button>
  );
}
