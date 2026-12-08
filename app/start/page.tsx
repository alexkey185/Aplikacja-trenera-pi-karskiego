import type { Metadata } from 'next';
import { StartRedirect } from './StartRedirect';

/**
 * Statyczny "app shell" dla ikony PWA (manifest: start_url = /start).
 *
 * Dlaczego: /dashboard jest trasą dynamiczną (force-dynamic + Supabase), więc po
 * dłuższym uśpieniu telefonu pierwsze wejście musi obudzić funkcję na Vercelu,
 * odświeżyć wygasły token i wykonać zapytania do bazy — do pierwszego bajtu
 * mijało kilka sekund, a użytkownik widział tylko ciemny splash.
 *
 * Ta trasa jest prerenderowana do statycznego HTML (CDN + cache Service Workera),
 * więc maluje się natychmiast, a dopiero potem (client-side, bez przeładowania)
 * przechodzimy do /dashboard.
 *
 * Branding: zamiast ikony z biblioteki (wyglądała jak placeholder) stoi tu
 * prawdziwy wordmark z public/ — klasy `.splash-wordmark` w app/globals.css
 * podmieniają plik zależnie od motywu, więc napis jest czytelny w obu paletach.
 * Dlatego background-image, a nie <img>: pobieramy tylko wariant, który
 * faktycznie się pokazuje, a element dostaje `role="img"` + `aria-label`.
 */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Talent - Aplikacja Trenera',
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-surface-0 px-6">
      <div className="flex flex-col items-center">
        <div className="splash-wordmark" role="img" aria-label="Talent — aplikacja trenera" />

        <div className="mt-7 flex items-center gap-1.5" aria-hidden="true">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:0ms]" />
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:120ms]" />
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:240ms]" />
        </div>

        <p className="sr-only" role="status">
          Ładowanie aplikacji…
        </p>
      </div>

      <StartRedirect />

      <noscript>
        <a
          href="/dashboard"
          className="mt-8 text-sm font-semibold text-ok underline"
        >
          Przejdź do aplikacji
        </a>
      </noscript>
    </main>
  );
}
