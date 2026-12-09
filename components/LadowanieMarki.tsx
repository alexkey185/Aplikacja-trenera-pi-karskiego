/**
 * Ekran ładowania z wordmarkiem `talent.` — dla widoku mobilnego.
 *
 * Telefon po wejściu w aplikację widział tylko szare, pulsujące klocki
 * szkieletu: czytało się to jak zepsuty ekran, a nie jak start aplikacji.
 * Tutaj zamiast szkieletu stoi ten sam wordmark co na `/start` — klasa
 * `.splash-wordmark` z `app/globals.css` sama podmienia plik zależnie od
 * motywu (`html.light` → wersja ciemna, bez klasy → jasna), więc nie
 * duplikujemy tu żadnego assetu. Pod napisem idą trzy kropki, a dla
 * czytników ekranu jest ukryty komunikat `role="status"`.
 *
 * Bez `'use client'` i bez timerów: komponent jest czysto prezentacyjny
 * i trafia do HTML razem z trasą, więc nie dochodzi ani gram JS-a.
 */
export function LadowanieMarki({ className = '' }: { className?: string }) {
  return (
    <div
      className={`flex min-h-[65vh] w-full flex-col items-center justify-center px-6 ${className}`}
    >
      <div className="splash-wordmark" role="img" aria-label="Talent — aplikacja trenera" />

      <div className="mt-6 flex items-center gap-1.5" aria-hidden="true">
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
