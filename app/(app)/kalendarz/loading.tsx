/**
 * Szkielet ładowania kalendarza.
 *
 * Musi odwzorować nowy układ (wybór miesiąca + siatka miesiąca + panele po
 * prawej), a nie starą listę wydarzeń — inaczej po wejściu na ekran treść
 * „przeskakuje” i wygląda jak błąd renderowania.
 */
export default function KalendarzLoading() {
  return (
    <div className="w-full pb-24 xl:pb-8" aria-busy="true" aria-label="Ładowanie kalendarza">
      {/* Wybór miesiąca: tytuł rozwija siatkę 12 miesięcy, więc szkielet ma
          tylko jeden wiersz — inaczej treść przeskakuje po wczytaniu. Z prawej
          dwie ikony (okresy wolne, eksport PDF) i strzałka „następny miesiąc”. */}
      <div className="mb-3 rounded-2xl border border-line bg-surface-1/80 p-2">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 flex-shrink-0 rounded-xl bg-surface-2/70 animate-pulse" />
          <div className="h-9 flex-1 rounded-xl bg-surface-2/60 animate-pulse" />
          <div className="h-9 w-9 flex-shrink-0 rounded-xl bg-surface-2/70 animate-pulse" />
          <div className="h-9 w-9 flex-shrink-0 rounded-xl bg-surface-2/70 animate-pulse" />
          <div className="h-9 w-9 flex-shrink-0 rounded-xl bg-surface-2/70 animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 md:gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Siatka miesiąca */}
        <div className="rounded-2xl border border-line bg-surface-1/90 p-2.5 shadow-lg md:p-4">
          {/* Podsumowanie miesiąca — jedna linia nad siatką */}
          <div className="mb-2 flex gap-2.5 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-2.5 w-12 flex-shrink-0 rounded bg-surface-2/50 animate-pulse"
              />
            ))}
          </div>
          <div className="mb-1.5 grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-3 rounded bg-surface-2/50 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-lg bg-surface-2/60 animate-pulse"
                style={{ animationDelay: `${(i % 7) * 30}ms` }}
              />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-2.5 w-14 rounded bg-surface-2/50 animate-pulse" />
            ))}
          </div>
        </div>

        {/* Panel wybranego dnia — jedyna karta prawej kolumny; okresy wolne
            mają własną trasę, statystyki miesiąca siedzą nad siatką */}
        <div>
          <div className="rounded-2xl border border-line bg-surface-1/80 p-3">
            <div className="h-4 w-32 rounded bg-surface-2/70 animate-pulse" />
            <div className="mt-2 space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-12 rounded-xl bg-surface-2/60 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
