import Link from 'next/link';
import { ChevronLeft, ChevronRight, UserCheck, UserX } from 'lucide-react';
import {
  etykietaDruzyny,
  formatDzienTyg,
  getKolorBadge,
  getKolorBorder,
  obecnoscWydarzenia,
  sortujPoGodzinie,
} from '@/lib/dashboard-prezentacja';
import { etykietaLicznika } from '@/lib/deklaracje';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import type { StatsMap, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Nawigacja tygodnia + lista 7 dni w widoku mobilnym.
 * Logika (formatowanie, sortowanie, kolory) siedzi w `lib/dashboard-prezentacja`.
 */
export function TydzienMobile({
  dniISO,
  poniedzialekISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  eventMap,
  stats,
}: {
  dniISO: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  /** Liczniki obecnych/nieobecnych per id wydarzenia (tylko bieżący tydzień). */
  stats: StatsMap;
}) {
  const pn = new Date(poniedzialekISO + 'T00:00:00');
  const nd = new Date(niedzielaISO + 'T00:00:00');

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link
          href={`/dashboard?w=${prevWeek}`}
          aria-label="Poprzedni tydzień"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-soft active:bg-surface-3"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>

        <div className="flex-1 text-center">
          <div className="text-sm font-bold leading-tight text-fg">
            {pn.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
            {' — '}
            {nd.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
          </div>
          {jestWTygodniu ? (
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-ok">
              Bieżący tydzień
            </div>
          ) : (
            <Link href="/dashboard" className="text-[11px] font-semibold text-ok">
              Wróć do bieżącego
            </Link>
          )}
        </div>

        <Link
          href={`/dashboard?w=${nextWeek}`}
          aria-label="Następny tydzień"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-soft active:bg-surface-3"
        >
          <ChevronRight className="h-5 w-5" />
        </Link>
      </div>

      <div className="mb-4 space-y-2">
        {dniISO.map((iso) => {
          const dzien = new Date(iso + 'T00:00:00');
          const wydarzenia = sortujPoGodzinie(eventMap[iso] ?? []);
          const isToday = iso === dzisISO;
          const isPast = iso < dzisISO && !isToday;

          return (
            <div
              key={iso}
              className={`rounded-2xl border ${
                isToday ? 'border-green-500/40 bg-surface-1/90' : 'border-line bg-surface-1/50'
              }`}
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <div
                  className={`flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl ${
                    isToday
                      ? 'bg-green-500 text-fg shadow-lg shadow-green-500/40'
                      : isPast
                        ? 'bg-surface-2/60 text-fg-muted'
                        : 'bg-surface-2 text-fg-soft'
                  }`}
                >
                  <span className="text-[9px] font-bold uppercase leading-none tracking-wider">
                    {formatDzienTyg(dzien)}
                  </span>
                  <span className="mt-1 text-base font-black leading-none tabular-nums">
                    {dzien.getDate()}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  {isToday && (
                    <div className="text-[10px] font-bold uppercase tracking-widest text-ok">
                      Dziś
                    </div>
                  )}
                  <div className={`text-sm ${isPast ? 'text-fg-muted' : 'text-fg-soft'}`}>
                    {wydarzenia.length === 0
                      ? 'wolne'
                      : `${wydarzenia.length} ${
                          wydarzenia.length === 1 ? 'wydarzenie' : 'wydarzenia'
                        }`}
                  </div>
                </div>
              </div>

              {wydarzenia.length > 0 && (
                <div className="space-y-1 px-2 pb-2">
                  {wydarzenia.map((trening) => {
                    const etykieta = etykietaDruzyny(trening);
                    const obecnosc = obecnoscWydarzenia(stats, trening.id);

                    return (
                      <Link
                        key={trening.id}
                        href={`/kalendarz/${trening.id}/obecnosc`}
                        className={`flex items-center gap-3 rounded-xl border-l-4 bg-surface-0/60 p-3 active:bg-surface-2 ${getKolorBorder(
                          trening.druzyna_kolor,
                        )}`}
                      >
                        <IkonaTypu typ={trening.typ} className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-sm font-semibold capitalize text-fg">
                              {trening.typ}
                              {trening.przeciwnik ? ` vs ${trening.przeciwnik}` : ''}
                            </span>
                            {/* Sam kolor krawędzi nie mówi, czyje to zajęcia —
                                rocznik drużyny rozróżnia dwa treningi tego dnia. */}
                            {etykieta && (
                              <span
                                className={`flex-shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getKolorBadge(
                                  trening.druzyna_kolor,
                                )}`}
                              >
                                {etykieta}
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs text-fg-muted">
                            {trening.godzina}
                            {trening.miejsce ? ` · ${trening.miejsce}` : ''}
                          </div>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2">
                          {/* Obecni/nieobecni: dwie plakietki w miejscu, gdzie
                              wcześniej był tylko chevron. Bez nich trener musiał
                              wchodzić w każdy trening, żeby zobaczyć frekwencję.
                              Liczby są widoczne, a pełne zdanie czyta czytnik
                              ekranu (`sr-only`) — „9” i „2” bez etykiety były
                              nieczytelne. */}
                          {obecnosc && (
                            <span className="flex flex-col items-end gap-1">
                              <span
                                className="inline-flex items-center gap-1 rounded-md border border-green-500/25 bg-green-500/10 px-1.5 py-0.5 text-[11px] font-bold leading-none text-ok-strong tabular-nums"
                                aria-hidden="true"
                              >
                                <UserCheck className="h-3 w-3" />
                                {obecnosc.obecni}
                              </span>
                              <span
                                className="inline-flex items-center gap-1 rounded-md border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 text-[11px] font-bold leading-none text-danger-soft tabular-nums"
                                aria-hidden="true"
                              >
                                <UserX className="h-3 w-3" />
                                {obecnosc.nieobecni}
                              </span>
                              <span className="sr-only">
                                {etykietaLicznika('obecny', obecnosc.obecni)},{' '}
                                {etykietaLicznika('nieobecny', obecnosc.nieobecni)}
                              </span>
                            </span>
                          )}
                          <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
