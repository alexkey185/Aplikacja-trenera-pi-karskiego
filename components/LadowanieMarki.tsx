import { WordmarkTalent } from '@/components/WordmarkTalent';

/**
 * Ekran ładowania z wordmarkiem `talent.` — dla widoku mobilnego.
 *
 * Telefon po wejściu w aplikację widział tylko szare, pulsujące klocki
 * szkieletu: czytało się to jak zepsuty ekran, a nie jak start aplikacji.
 * Tutaj zamiast szkieletu stoi ten sam wordmark co na `/start`.
 *
 * Dlaczego PEŁNOEKRANOWA NAKŁADKA (`fixed inset-0`), a nie blok w treści:
 *
 *  - `/start` centruje napis w całym viewporcie (`min-h-[100dvh]`), a blok
 *    w layoucie `(app)` centrował go w `65vh` obszaru z paddingiem i miejscem
 *    na dolny pasek — napis przeskakiwał w pionie przy przejściu
 *    splash → ładowanie. Nakładka stoi dokładnie tam, gdzie stał splash,
 *    więc widać jedno płynne wejście do aplikacji, a nie skok,
 *  - ten sam `mt-7` co na `/start` trzyma kropki w tej samej odległości,
 *  - dopóki dane lecą, nie mruga także dolna nawigacja — pojawia się razem
 *    z gotowym widokiem, zamiast wyskakiwać na wpół pustym ekranie.
 *
 * Od `md` nakładka się wyłącza: tam szkielet realnie zapowiada układ kolumn
 * (patrz `loading.tsx` obu tras), a logo na cały monitor tylko opóźniałoby
 * odczyt.
 *
 * Bez `'use client'` i bez timerów: komponent jest czysto prezentacyjny
 * i trafia do HTML razem z trasą, więc nie dochodzi ani gram JS-a.
 */
export function LadowanieMarki({ className = '' }: { className?: string }) {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-surface-0 px-6 md:hidden ${className}`}
    >
      <WordmarkTalent />

      <div className="mt-7 flex items-center gap-1.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400/80 [animation-delay:0ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400/80 [animation-delay:120ms]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-green-400/80 [animation-delay:240ms]" />
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </div>
  );
}

