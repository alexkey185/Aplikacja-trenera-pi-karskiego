import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Brak połączenia — Talent',
  description: 'Aplikacja nie ma teraz dostępu do internetu.',
};

/**
 * Statyczna strona awaryjna dla nawigacji bez sieci.
 *
 * Service worker (`public/sw.js`) trzyma ją w cache i oddaje zamiast błędu
 * `chrome-error://chromewebdata/`, który na Androidzie wygląda jak zawieszona
 * aplikacja. Strona nie czyta sesji ani danych drużyny — może być wyświetlona
 * każdemu, kto akurat stracił zasięg.
 */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-0 px-5 py-10 text-fg">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface-1 p-7 text-center shadow-2xl shadow-black/40">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-warn">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold">Brak połączenia</h1>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">
          Ta strona potrzebuje internetu. Sprawdź zasięg i spróbuj ponownie —
          po powrocie sieci wrócisz do aplikacji bez utraty zalogowania.
        </p>
        <a
          href="/start"
          className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-ok-solid px-5 py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
        >
          Wróć do startu
        </a>
        <a
          href=""
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-overlay-1 px-5 py-3 text-sm font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
        >
          Spróbuj ponownie
        </a>
      </div>
    </main>
  );
}
