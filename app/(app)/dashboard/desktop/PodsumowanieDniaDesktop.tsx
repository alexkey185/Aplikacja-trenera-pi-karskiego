import Link from 'next/link';
import { BarChart3, CalendarDays, ClipboardCheck, Clock, MapPin, Sparkles } from 'lucide-react';
import { LicznikDeklaracji } from '@/components/LicznikDeklaracji';
import {
  formatLiczbeWydarzen,
  getKolorBadge,
  getKolorBorder,
  obliczProcentFrekwencji,
} from '@/lib/dashboard-prezentacja';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Desktopowe powitanie trenera (widoczne od `md`): duża data, plakietka
 * aktywnej drużyny w jej kolorze, frekwencja tej drużyny i — jeśli coś jest
 * zaplanowane — dzisiejsze wydarzenia.
 *
 * Świadomie nie ma tu bloku „Dziś brak zajęć / Nic nie zaplanowano na dziś”:
 * pusty stan zajmował pół karty i powtarzał to, co trener widzi w siatce
 * tygodnia. Gdy dzień jest wolny, zostaje samo powitanie.
 *
 * `deklaracje` to liczniki odpowiedzi rodziców per wydarzenie — pokazujemy je
 * przy każdej pozycji, żeby trener przed zajęciami widział, ilu zawodników
 * zadeklarowało obecność, a ilu nieobecność.
 */
export function PodsumowanieDniaDesktop({
  dzisISO,
  wydarzeniaDzis,
  deklaracje = {},
  druzyna = null,
  frekwencjaMiesiaca,
}: {
  dzisISO: string;
  wydarzeniaDzis: TreningZObecnoscia[];
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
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

      <div className="relative flex flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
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

        {wydarzeniaDzis.length > 0 && (
          <div className="min-w-0 lg:w-[44%] lg:flex-shrink-0">
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              <Clock className="h-3 w-3" aria-hidden />
              Dziś w planie
            </p>
            <div className="space-y-2">
              {wydarzeniaDzis.map((wydarzenie) => (
                <div
                  key={wydarzenie.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border border-line-soft border-l-4 bg-overlay-1 px-3 py-2.5 ${getKolorBorder(
                    wydarzenie.druzyna_kolor,
                  )}`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold capitalize text-fg">
                      {wydarzenie.godzina.slice(0, 5)} · {wydarzenie.typ}
                      {wydarzenie.przeciwnik && ` vs ${wydarzenie.przeciwnik}`}
                      {wydarzenie.druzyna_nazwa && (
                        <span className="font-medium text-fg-muted"> · {wydarzenie.druzyna_nazwa}</span>
                      )}
                    </p>
                    {wydarzenie.miejsce && (
                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-fg-muted">
                        <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-danger" aria-hidden />
                        {wydarzenie.miejsce}
                      </p>
                    )}
                    <div className="mt-1">
                      <LicznikDeklaracji podsumowanie={deklaracje[wydarzenie.id]} />
                    </div>
                  </div>
                  <Link
                    href={`/kalendarz/${wydarzenie.id}/obecnosc`}
                    className="flex flex-shrink-0 items-center gap-2 rounded-lg bg-green-500/10 px-3 py-2 text-xs font-bold text-ok-strong transition-colors hover:bg-green-500/20"
                    aria-label={`Obecność: ${wydarzenie.typ}, ${wydarzenie.godzina.slice(0, 5)}`}
                  >
                    <ClipboardCheck className="h-4 w-4" aria-hidden />
                    Obecność
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
