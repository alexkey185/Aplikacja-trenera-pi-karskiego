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
 * Dzisiejszy dzień nie jest wierszem tej listy, a kartą z zielonym
 * nagłówkiem — jedynym mocnym punktem zaczepienia na ekranie. Trener otwiera
 * pulpit zwykle przed zajęciami i ma od razu widzieć, co go dziś czeka.
 * Nagłówek stoi na akcencie (`ok` → `ok-strong`), a wydarzenia pod nim na
 * `surface-1`: na zielonym tle kolor drużyny i pigułka frekwencji traciłyby
 * kontrast. Pozostałe dni zostają szarymi wierszami — inaczej nic nie
 * wyróżniałoby się na ekranie.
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
            <Link href="/dashboard" className="inline-flex min-h-11 items-center text-[11px] font-semibold text-ok">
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

      <div className="mb-3 space-y-2">
        {dniWidoczne.map((iso) => {
          const dzien = new Date(iso + 'T00:00:00');
          const wydarzenia = sortujPoGodzinie(eventMap[iso] ?? []);
          const isToday = iso === dzisISO;
          const isPast = iso < dzisISO && !isToday;

          // Dzisiejszy dzień to karta z zielonym nagłówkiem — jedyny mocny
          // punkt zaczepienia na ekranie.
          if (isToday) {
            return (
              <div
                key={iso}
                className="overflow-hidden rounded-2xl border border-ok/50 bg-surface-1 shadow-lg shadow-ok/15"
              >
                <div className="flex items-center gap-3 bg-gradient-to-br from-ok to-ok-strong px-3 py-2">
                  {/* Plakietka dnia leży na akcencie, więc bierze parę
                      `surface-1` + `fg`: w jasnym motywie to biała plakietka
                      z grafitowym tekstem, w ciemnym ciemna z białym. Kontrast
                      tekstu do tła plakietki przekracza 10:1 w obu paletach,
                      a plakietka do zieleni nagłówka — 5:1. */}
                  <div className="flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-surface-1 text-fg shadow-sm">
                    <span className="text-[9px] font-bold uppercase leading-none tracking-wider">
                      {formatDzienTyg(dzien)}
                    </span>
                    <span className="mt-1 text-base font-black leading-none tabular-nums">
                      {dzien.getDate()}
                    </span>
                  </div>
                  {/* Etykieta i pigułka biorą `surface-1` (kolor wnętrza karty),
                      nie `fg`: na ciemnej zieleni jasnego motywu `fg` daje
                      3:1, a `surface-1` — 5:1; w ciemnym motywie ten sam token
                      to grafit na jasnej zieleni (10:1). Pigułka jest
                      półprzezroczysta (`overlay-3`, 12–16 %), więc wtapia się
                      w nagłówek zamiast kleić na nim biały prostokąt. */}
                  <div className="flex-shrink-0 text-sm font-black uppercase tracking-widest text-surface-1">
                    Dziś
                  </div>
                  <span className="ml-auto flex-shrink-0 rounded-full bg-overlay-3 px-2.5 py-1 text-[11px] font-bold text-surface-1">
                    {wydarzenia.length === 0
                      ? 'wolne'
                      : `${wydarzenia.length} ${formatLiczbeWydarzen(wydarzenia.length)}`}
                  </span>
                </div>

                {/* Wydarzenia leżą na `surface-1`, nie na akcencie: kolor
                    drużyny i pigułka frekwencji potrzebują neutralnego tła.
                    Wiersze dzieli `divide-line` — bez kafelka w kafelku, żeby
                    przy trzech wydarzeniach karta nie zamieniła się w stos
                    pudełek. `min-h-11` to 44 px celu dotyku. */}
                {wydarzenia.length > 0 && (
                  <div className="divide-y divide-line">
                    {wydarzenia.map((trening) => (
                      <Link
                        key={trening.id}
                        href={linkObecnosci(trening.id, 'pulpit')}
                        className="flex min-h-11 items-center gap-2 px-3 py-2 flex-wrap gap-y-1 active:bg-surface-2"
                      >
                        <span className="w-11 flex-shrink-0 text-[13px] font-bold tabular-nums text-fg">
                          {trening.godzina}
                        </span>
                        <IkonaTypu typ={trening.typ} className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                        {/* Tytuł dostaje pełną szerokość z `basis`, a plakietki
                            schodzą do drugiego rzędu zamiast ucinać nazwę
                            rywala do „Mecz vs. Górnik…”. */}
                        <span className="min-w-0 flex-1 truncate basis-40 text-[13px] font-semibold text-fg">
                          {formatTypWydarzenia(trening.typ)}
                          {trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''}
                        </span>
                        <span className="ml-auto flex flex-shrink-0 items-center gap-2">
                          <PlakietkaRocznika trening={trening} />
                          <PigulkaFrekwencji podsumowanie={pigulki[trening.id]} />
                          <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div key={iso} className="rounded-2xl border border-line bg-surface-1/50">
              <div className="flex items-center gap-3 px-3 py-2">
                <div
                  className={`flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl ${
                    isPast ? 'bg-surface-2/60 text-fg-muted' : 'bg-surface-2 text-fg-soft'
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
                  <div className={`text-sm ${isPast ? 'text-fg-muted' : 'text-fg-soft'}`}>
                    {wydarzenia.length === 0
                      ? 'wolne'
                      : `${wydarzenia.length} ${formatLiczbeWydarzen(wydarzenia.length)}`}
                  </div>
                </div>
              </div>

              {wydarzenia.length > 0 && (
                <div className="space-y-1 px-1.5 pb-1.5">
                  {wydarzenia.map((trening) => {
                    return (
                      <Link
                        key={trening.id}
                        href={linkObecnosci(trening.id, 'pulpit')}
                        className={`flex items-center gap-2.5 rounded-xl border-l-4 bg-surface-0/60 p-2.5 active:bg-surface-2 ${getKolorBorder(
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
                            <PlakietkaRocznika trening={trening} />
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
/**
 * Plakietka rocznika (a gdy drużyna go nie ma — nazwy) przy wydarzeniu.
 *
 * Wspólna dla karty „Dziś” i pozostałych dni: wcześniej ten sam `span`
 * z klasami `getKolorBadge` stał w pliku dwa razy, więc każda zmiana
 * wielkości plakietki musiała trafić w oba miejsca. Kolory pochodzą
 * z `getKolorBadge`, czyli z tokenów motywu — plakietka jest czytelna
 * w jasnym i ciemnym motywie.
 *
 * `max-w-[5.5rem]` + `truncate`: rocznik („2019”) mieści się zawsze, a drużyna
 * bez rocznika podpisuje się pełną nazwą — bez limitu plakietka jest
 * `flex-shrink-0` i wypchnęłaby pigułkę frekwencji za krawędź karty
 * (`overflow-hidden` ucina wtedy właśnie ją, czyli to, po co trener tu wchodzi).
 */
function PlakietkaRocznika({ trening }: { trening: TreningZObecnoscia }) {
  const etykieta = etykietaDruzyny(trening);
  if (!etykieta) return null;

  return (
    <span
      className={`max-w-[5.5rem] flex-shrink-0 truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${getKolorBadge(
        trening.druzyna_kolor,
      )}`}
    >
      {etykieta}
    </span>
  );
}
