'use client';

import { TrendingUp } from 'lucide-react';

import type { SlupekDanych } from '@/lib/statystyki-obliczenia';

/** Poziomy osi Y wykresu frekwencji — wspólne dla etykiet i linii siatki. */
const OS_Y = [100, 75, 50, 25, 0] as const;

/**
 * Wykres słupkowy frekwencji — dynamiczna liczba słupków (3 miesiące kwartału,
 * 4 kwartały roku albo 6 miesięcy).
 *
 * Układ to DWA osobne wiersze: góra (`h-48`) to obszar rysowania (oś Y, siatka,
 * słupki), a dół to osobny wiersz etykiet osi X POD linią 0% — słupek nigdy nie
 * nachodzi na nazwę miesiąca. `h-full` na kontenerach pośrednich jest obowiązkowe:
 * WebKit/Safari nie rozwiąże `height: %` słupka, gdy rodzic ma wysokość `auto`.
 */
export function WykresTrendu({
  slupki,
  tytul,
  podtytul,
  aktywnyIso = null,
}: {
  slupki: readonly SlupekDanych[];
  tytul: string;
  podtytul?: string;
  /** Podświetlony słupek (np. bieżący miesiąc w trybie Miesiąc). */
  aktywnyIso?: string | null;
}) {
  const liczba = Math.max(1, slupki.length);
  const szablon = `repeat(${liczba}, minmax(0, 1fr))`;
  const najlepszy = slupki
    .filter((s) => s.procent !== null)
    .sort((a, b) => (b.procent ?? 0) - (a.procent ?? 0))[0];

  return (
    <div className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md md:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-fg/80 sm:text-sm sm:tracking-widest">
              {tytul}
            </h3>
            {podtytul && <p className="mt-0.5 text-[11px] text-fg-muted">{podtytul}</p>}
          </div>
        </div>
        {najlepszy && (
          <div className="shrink-0 text-right leading-tight">
            <div className="text-[9px] font-bold uppercase tracking-wider text-fg-faint sm:text-[10px] sm:tracking-widest">
              Najlepszy
            </div>
            <div className="text-xs font-bold text-ok sm:text-base">
              {najlepszy.label} · {najlepszy.procent}%
            </div>
          </div>
        )}
      </div>

      <div className="relative h-48" data-testid="statystyki-wykres">
        {/* 20 px zapasu nad linią 100% na etykietę wartości (np. 100%). */}
        <div className="absolute inset-x-0 bottom-0 top-5 flex gap-2 sm:gap-3">
          <div className="relative w-9 shrink-0">
            {OS_Y.map((v) => (
              <span
                key={v}
                className={`absolute right-1 text-[10px] leading-none tabular-nums text-fg-faint ${
                  v === 0 ? 'translate-y-0' : v === 100 ? '-translate-y-full' : 'translate-y-1/2'
                }`}
                style={{ bottom: `${v}%` }}
              >
                {v}%
              </span>
            ))}
          </div>

          <div className="relative h-full flex-1">
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {OS_Y.map((v) => (
                <div
                  key={v}
                  className={`absolute inset-x-0 border-t ${
                    v === 0 ? 'border-line' : 'border-dashed border-line-soft'
                  }`}
                  style={{ bottom: `${v}%` }}
                />
              ))}
            </div>

            <div
              className="relative grid h-full grid-rows-1 items-end gap-1.5 sm:gap-3"
              style={{ gridTemplateColumns: szablon }}
            >
              {slupki.map((slupek) => {
                const pusty = slupek.procent === null;
                const podswietlony = aktywnyIso === slupek.iso;
                return (
                  <div
                    key={slupek.iso}
                    className="relative flex h-full flex-col items-center justify-end"
                  >
                    {!pusty && (
                      <div
                        className="absolute left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold leading-none tabular-nums text-fg sm:text-xs"
                        style={{ bottom: `${slupek.procent}%` }}
                      >
                        {slupek.procent}%
                      </div>
                    )}
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        pusty
                          ? 'h-1 bg-surface-3/40'
                          : podswietlony
                            ? 'bg-gradient-to-t from-ok to-ok-strong shadow-lg ring-2 ring-ok/60'
                            : 'bg-gradient-to-t from-ok to-ok-strong shadow-lg'
                      }`}
                      style={pusty ? undefined : { height: `${slupek.procent}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {/* Wiersz etykiet osi X — fizycznie poza obszarem rysowania. */}
      <div className="mt-2 flex gap-2 sm:gap-3">
        <div className="w-9 shrink-0" aria-hidden />
        <div
          className="grid flex-1 gap-1.5 sm:gap-3"
          style={{ gridTemplateColumns: szablon }}
          data-testid="statystyki-miesiace"
        >
          {slupki.map((slupek) => {
            const podswietlony = aktywnyIso === slupek.iso;
            return (
              <div
                key={slupek.iso}
                className={`whitespace-nowrap text-center text-[10px] font-medium leading-none sm:text-xs ${
                  podswietlony
                    ? 'font-bold text-ok'
                    : slupek.procent === null
                      ? 'text-fg-faint'
                      : 'text-fg-muted'
                }`}
              >
                {slupek.label}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
