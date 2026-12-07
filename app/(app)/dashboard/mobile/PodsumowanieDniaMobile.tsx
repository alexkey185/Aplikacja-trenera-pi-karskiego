import Link from 'next/link';
import { ArrowRight, CalendarDays, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { LicznikDeklaracji } from '@/components/LicznikDeklaracji';
import { formatLiczbeWydarzen } from '@/lib/dashboard-prezentacja';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Karta „Dzisiaj” w widoku mobilnym pulpitu: dzisiejsze wydarzenia albo
 * najbliższe z planu. Wydzielona z `DashboardMobile.tsx`, który po podziale
 * jest już tylko kompozycją sekcji.
 *
 * `deklaracje` = liczniki odpowiedzi rodziców per wydarzenie.
 */
export function PodsumowanieDniaMobile({
  dzisISO,
  dzisiajEvents,
  najblizszeWydarzenie,
  deklaracje = {},
}: {
  dzisISO: string;
  dzisiajEvents: TreningZObecnoscia[];
  najblizszeWydarzenie?: TreningZObecnoscia;
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
}) {
  return (
    <section
      aria-label="Podsumowanie dnia"
      className="mb-4 rounded-2xl border border-surface-3/70 bg-surface-1/80 p-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-500/10 text-ok">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <h2 className="text-sm font-bold capitalize text-fg">
              Dzisiaj ·{' '}
              {new Date(dzisISO + 'T00:00:00').toLocaleDateString('pl-PL', {
                day: 'numeric',
                month: 'long',
              })}
            </h2>
            <span className="text-xs text-fg-muted">
              {dzisiajEvents.length} {formatLiczbeWydarzen(dzisiajEvents.length)}
            </span>
          </div>

          {dzisiajEvents.length > 0 ? (
            <div className="mt-3 space-y-2">
              {dzisiajEvents.map((wydarzenie) => (
                <Link
                  key={wydarzenie.id}
                  href={`/kalendarz/${wydarzenie.id}/obecnosc`}
                  className="block rounded-xl border border-line-soft bg-surface-0/50 p-3 active:bg-surface-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold capitalize text-fg">
                        {wydarzenie.godzina.slice(0, 5)} · {wydarzenie.typ}
                        {wydarzenie.przeciwnik && ` vs ${wydarzenie.przeciwnik}`}
                      </p>
                      {wydarzenie.druzyna_nazwa && (
                        <p className="truncate text-xs text-fg-muted">{wydarzenie.druzyna_nazwa}</p>
                      )}
                    </div>
                    <span className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-green-500/10 px-2 py-1.5 text-[10px] font-bold text-ok-strong">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Obecność
                    </span>
                  </div>
                  {wydarzenie.miejsce && (
                    <p className="mt-1 flex items-center gap-1 truncate text-xs text-fg-muted">
                      <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-danger" />
                      {wydarzenie.miejsce}
                    </p>
                  )}
                  <div className="mt-1">
                    <LicznikDeklaracji podsumowanie={deklaracje[wydarzenie.id]} rozmiar="xs" />
                  </div>
                </Link>
              ))}
            </div>
          ) : najblizszeWydarzenie ? (
            <div className="mt-3 rounded-xl border border-line-soft bg-surface-0/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold capitalize text-fg">
                    {najblizszeWydarzenie.typ}
                    {najblizszeWydarzenie.przeciwnik && ` vs ${najblizszeWydarzenie.przeciwnik}`}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-fg-muted">
                    <Clock className="h-3.5 w-3.5 flex-shrink-0 text-info" />
                    {new Date(najblizszeWydarzenie.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                    {' · '}
                    {najblizszeWydarzenie.godzina.slice(0, 5)}
                  </p>
                </div>
                <Link
                  href={`/kalendarz/${najblizszeWydarzenie.id}/obecnosc`}
                  className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-green-500/10 px-2.5 py-2 text-xs font-bold text-ok-strong"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Obecność
                </Link>
              </div>
              {najblizszeWydarzenie.miejsce && (
                <p className="mt-1 flex items-center gap-1 truncate text-xs text-fg-muted">
                  <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-danger" />
                  {najblizszeWydarzenie.miejsce}
                </p>
              )}
              <div className="mt-1">
                <LicznikDeklaracji
                  podsumowanie={deklaracje[najblizszeWydarzenie.id]}
                  rozmiar="xs"
                />
              </div>
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-sm text-fg-muted">Brak wydarzeń w najbliższym planie.</p>
              <Link
                href="/kalendarz"
                className="flex flex-shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-2 text-xs font-bold text-fg-soft"
              >
                Kalendarz
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
