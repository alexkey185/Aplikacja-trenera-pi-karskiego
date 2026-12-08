import Link from 'next/link';
import { BarChart3, CalendarDays, Sparkles } from 'lucide-react';
import {
  formatLiczbeWydarzen,
  getKolorBadge,
  obliczProcentFrekwencji,
} from '@/lib/dashboard-prezentacja';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Desktopowe powitanie trenera (widoczne od `md`): duża data, plakietka
 * aktywnej drużyny w jej kolorze, frekwencja tej drużyny oraz licznik
 * dzisiejszych wydarzeń.
 *
 * Karta jest wyłącznie powitaniem. Lista „Dziś w planie” zniknęła, bo
 * powtarzała to, co trener widzi w siatce tygodnia (klik w dzień otwiera
 * modal z obecnością), a zabierała pół szerokości nagłówka. Deklaracje
 * rodziców pokazuje teraz „Nadchodzące”.
 *
 * Świadomie nie ma tu bloku „Dziś brak zajęć / Nic nie zaplanowano na dziś”:
 * pusty stan zajmował pół karty i powtarzał to, co trener widzi w siatce
 * tygodnia. Gdy dzień jest wolny, zostaje samo powitanie.
 */
export function PodsumowanieDniaDesktop({
  dzisISO,
  wydarzeniaDzis,
  druzyna = null,
  frekwencjaMiesiaca,
}: {
  dzisISO: string;
  wydarzeniaDzis: TreningZObecnoscia[];
  druzyna?: DruzynaPulpitu | null;
  frekwencjaMiesiaca: { obecni: number; total: number };
}) {
  const data = new Date(dzisISO + 'T00:00:00').toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const procent = obliczProcentFrekwencji(frekwencjaMiesiaca);

  return (
    <section
      aria-label="Powitanie"
      className="relative mb-5 hidden overflow-hidden rounded-3xl border border-surface-2 bg-surface-1/90 shadow-xl shadow-black/40 md:block"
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

      <div className="relative flex flex-col gap-6 p-6">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ok-strong">
            <Sparkles className="h-3 w-3" aria-hidden />
            Cześć trenerze!
          </span>

          <p className="mt-3 text-3xl font-black capitalize leading-tight text-fg lg:text-4xl">
            {data}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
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

            {procent !== null && (
              <Link
                href="/statystyki"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-overlay-1 px-2.5 py-1 text-[11px] font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
              >
                <BarChart3 className="h-3.5 w-3.5 text-info" aria-hidden />
                Frekwencja {procent}%
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
