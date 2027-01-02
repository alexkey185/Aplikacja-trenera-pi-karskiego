import Link from 'next/link';
import { CalendarDays, Sparkles, Users } from 'lucide-react';
import {
  formatLiczbeWydarzen,
  getKolorBadge,
  odmienPoLiczbie,
  powitanieTrenera,
} from '@/lib/dashboard-prezentacja';
import { formatDzienMiesiacPL } from '@/lib/dates';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Desktopowe powitanie trenera (widoczne od `md`): data, plakietka aktywnej
 * drużyny w jej kolorze, licznik dzisiejszych wydarzeń i wielkość kadry.
 *
 * Herb klubu nie jest tu powtarzany: na desktopie stoi już w `PageHeader`
 * bezpośrednio nad kartą (`Pulpit`) oraz w `TopBar`. Na telefonie (< md)
 * nagłówek znika i herb przejmuje `PodsumowanieDniaMobile`.
 *
 * Karta jest wyłącznie powitaniem. Lista „Dziś w planie” zniknęła, bo
 * powtarzała to, co trener widzi w siatce tygodnia (klik w dzień otwiera
 * modal z obecnością), a zabierała pół szerokości nagłówka. Deklaracje
 * rodziców pokazuje teraz „Nadchodzące”.
 *
 * Karta i siatka tygodnia były na tyle wysokie, że „Nadchodzące” uciekało
 * pod zgięcie ekranu, a w środku zostawało puste miejsce. Dlatego od `lg`
 * data i pigułki stoją w jednym rzędzie, a wysokość zeszła z ~180 px do ~100.
 *
 * Świadomie nie ma tu bloku „Dziś brak zajęć / Nic nie zaplanowano na dziś”:
 * pusty stan zajmował pół karty i powtarzał to, co trener widzi w siatce
 * tygodnia. Gdy dzień jest wolny, zostaje samo powitanie.
 *
 * Procentu frekwencji tu nie ma: powtarzał co do wartości kafelek
 * „Frekwencja” w prawej kolumnie. Zamiast niego jest liczba zawodników
 * w kadrze — jedyna informacja o stanie drużyny, której pulpit nie pokazywał.
 *
 * Wszystkie trzy pigułki (drużyna, liczba wydarzeń, kadra) mają JEDEN zestaw
 * klas: `rounded-lg`, `px-2.5 py-1`, `text-[11px]` i ikonę `h-3.5 w-3.5`.
 * Wcześniej link „Kadra: X zawodników” miał dodatkowe `min-h-11` (44 px celu
 * dotyku z widoku telefonu) i w desktopowym rzędzie wystawał ponad sąsiadów —
 * na desktopie klika się myszką, więc pigułka jest tej samej wysokości co
 * „KS Wielopole 2014” i „N wydarzeń dziś”.
 */
export function PodsumowanieDniaDesktop({
  dzisISO,
  wydarzeniaDzis,
  druzyna = null,
  liczbaZawodnikow = null,
  imieTrenera = null,
}: {
  dzisISO: string;
  wydarzeniaDzis: TreningZObecnoscia[];
  druzyna?: DruzynaPulpitu | null;
  /** Wielkość kadry aktywnej drużyny; `null`, gdy zapytanie nie zwróciło liczby. */
  liczbaZawodnikow?: number | null;
  /** Imię trenera z metadanych konta — powitanie personalne zamiast ogólnego. */
  imieTrenera?: string | null;
}) {
  const data = formatDzienMiesiacPL(dzisISO);

  return (
    <section
      aria-label="Powitanie"
      className="relative mb-4 hidden overflow-hidden rounded-3xl border border-surface-2 bg-surface-1/90 shadow-xl shadow-black/40 md:block"
    >
      {/* Poświata w tle — dekoracja, nie informacja. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-green-500/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 left-1/4 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ok-strong">
            <Sparkles className="h-3 w-3" aria-hidden />
            {powitanieTrenera(imieTrenera)}
          </span>

          <p className="mt-2 text-2xl font-black leading-tight text-fg lg:text-3xl">{data}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {druzyna && (
            <span
              className={`inline-flex max-w-full truncate rounded-lg border px-2.5 py-1 text-[11px] font-bold ${getKolorBadge(
                druzyna.kolor,
              )}`}
            >
              {druzyna.nazwa}
            </span>
          )}

          {wydarzeniaDzis.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-overlay-1 px-2.5 py-1 text-[11px] font-semibold text-fg-soft">
              <CalendarDays className="h-3.5 w-3.5 text-ok" aria-hidden />
              {wydarzeniaDzis.length} {formatLiczbeWydarzen(wydarzeniaDzis.length)} dziś
            </span>
          )}

          {liczbaZawodnikow !== null && (
            <Link
              href="/kadra"
              prefetch={false}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-overlay-1 px-2.5 py-1 text-[11px] font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
            >
              <Users className="h-3.5 w-3.5 text-info" aria-hidden />
              Kadra: {liczbaZawodnikow}{' '}
              {odmienPoLiczbie(liczbaZawodnikow, ['zawodnik', 'zawodników', 'zawodników'])}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
