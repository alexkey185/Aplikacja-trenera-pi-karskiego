import type { Metadata } from 'next';
import { Zap } from 'lucide-react';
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
 */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Talent - Aplikacja Trenera',
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[#020617] px-6">
      <div className="flex flex-col items-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30">
          <Zap className="w-8 h-8 text-white" strokeWidth={2.5} />
        </div>

        <p className="mt-5 text-2xl font-bold tracking-tight text-white">
          talent<span className="text-green-400">.</span>
        </p>

        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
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
          className="mt-8 text-sm font-semibold text-green-400 underline"
        >
          Przejdź do aplikacji
        </a>
      </noscript>
    </main>
  );
}
