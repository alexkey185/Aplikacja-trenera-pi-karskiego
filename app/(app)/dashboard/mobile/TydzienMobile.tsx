import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  dniOdDzisiaj,
  etykietaDruzyny,
  formatDzienTyg,
  formatLiczbeWydarzen,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorBorder,
  sortujPoGodzinie,
} from '@/lib/dashboard-prezentacja';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import { PigulkaFrekwencji } from '@/components/dashboard/PigulkaFrekwencji';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';
import { linkObecnosci } from '@/lib/obecnosc-powrot';

/**
 * Nawigacja tygodnia + lista dni w widoku mobilnym.
 *
 * Lista startuje od **dzisiaj** i leci kolejnymi dniami w przód (`dniOdDzisiaj`).
 * Wcześniej pierwszym wierszem był poniedziałek, więc w środę połowa listy to
 * były dni, które już minęły, a dzisiejsze zajęcia trzeba było wypatrywać
 * w środku ekranu. Zakres w nagłówku bierze się z dni faktycznie pokazanych,
 * żeby „07 gru — 13 gru” nie opisywało listy zaczynającej się 9 grudnia.
 *
 * Logika (formatowanie, sortowanie, kolory, wybór dni) siedzi
 * w `lib/dashboard-prezentacja`.
 */
export function TydzienMobile({
  dniISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  eventMap,
  pigulki = {},
  grafikWszystkichDruzyn = false,
}: {
  dniISO: string[];
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  /** Pigułki frekwencji per id wydarzenia — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  /** Trener ma więcej niż jedną drużynę — lista dni jest wspólna dla wszystkich. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const dniWidoczne = dniOdDzisiaj(dniISO, dzisISO);
  const pierwszyDzien = new Date((dniWidoczne[0] ?? dzisISO) + 'T00:00:00');
  const ostatniDzien = new Date(
    (dniWidoczne[dniWidoczne.length - 1] ?? dzisISO) + 'T00:00:00',
  );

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
            {pierwszyDzien.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
            {' — '}
            {ostatniDzien.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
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
          {grafikWszystkichDruzyn && (
            <div className="mt-0.5 text-[10px] font-semibold text-fg-faint">
              grafik wszystkich drużyn
            </div>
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
        {dniWidoczne.map((iso) => {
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
                      : `${wydarzenia.length} ${formatLiczbeWydarzen(wydarzenia.length)}`}
                  </div>
                </div>
              </div>

              {wydarzenia.length > 0 && (
                <div className="space-y-1 px-2 pb-2">
                  {wydarzenia.map((trening) => {
                    const etykieta = etykietaDruzyny(trening);

                    return (
                      <Link
                        key={trening.id}
                        href={linkObecnosci(trening.id, 'pulpit')}
                        className={`flex items-center gap-3 rounded-xl border-l-4 bg-surface-0/60 p-3 active:bg-surface-2 ${getKolorBorder(
                          trening.druzyna_kolor,
                        )}`}
                      >
                        <IkonaTypu typ={trening.typ} className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-fg">
                            {formatTypWydarzenia(trening.typ)}
                            {trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''}
                          </div>
                          {/* Godzina, rocznik, miejsce — w tej kolejności.
                              Rocznik stał wcześniej przy tytule i walczył
                              o szerokość z pigułką frekwencji: „Mecz vs. Górnik
                              Zabr…” ucinał się, choć w linii metadanych było
                              pusto. Teraz tytuł ma całą szerokość, a rocznik
                              siedzi przy godzinie — nie przesuwa się też przy
                              długiej nazwie boiska, bo to miejsce się ucina. */}
                          <div className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted">
                            <span className="flex-shrink-0 tabular-nums">{trening.godzina}</span>
                            {etykieta && (
                              <span
                                className={`flex-shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${getKolorBadge(
                                  trening.druzyna_kolor,
                                )}`}
                              >
                                {etykieta}
                              </span>
                            )}
                            {trening.miejsce && (
                              <span className="truncate">· {trening.miejsce}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2">
                          {/* Jedna pigułka na wydarzenie — deklaracje rodziców
                              i wpisy trenera scalone per zawodnik. Bez niej
                              trener musiał wchodzić w każdy trening, żeby
                              zobaczyć frekwencję. */}
                          <PigulkaFrekwencji podsumowanie={pigulki[trening.id]} />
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
