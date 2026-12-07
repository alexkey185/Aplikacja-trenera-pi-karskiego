import Link from 'next/link';
import { ArrowRight, CalendarDays, ClipboardCheck, Clock, MapPin } from 'lucide-react';
import { LicznikDeklaracji } from '@/components/LicznikDeklaracji';
import { formatLiczbeWydarzen } from '@/lib/dashboard-prezentacja';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Desktopowa karta „Dzisiaj” (widoczna od `md`): dzisiejsze wydarzenia
 * albo najbliższe z planu. Wydzielona z `dashboardClient.tsx`.
 *
 * `deklaracje` to liczniki odpowiedzi rodziców per wydarzenie — pokazujemy je
 * przy każdej pozycji, żeby trener przed zajęciami widział, ilu zawodników
 * zadeklarowało obecność, a ilu nieobecność.
 */
export function PodsumowanieDniaDesktop({
  dzisISO,
  wydarzeniaDzis,
  najblizszeWydarzenie,
  deklaracje = {},
}: {
  dzisISO: string;
  wydarzeniaDzis: TreningZObecnoscia[];
  najblizszeWydarzenie?: TreningZObecnoscia;
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
}) {
  return (
    <section
      aria-label="Podsumowanie dnia"
      className="mb-5 hidden items-start gap-5 rounded-3xl border border-surface-2 bg-surface-1/90 p-5 shadow-xl shadow-black/40 md:grid md:grid-cols-[minmax(190px,0.8fr)_minmax(0,2fr)]"
    >
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-green-500/10 text-ok">
          <CalendarDays className="h-6 w-6" />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-ok">Dzisiaj</p>
          <p className="mt-0.5 text-sm font-bold capitalize text-fg">
            {new Date(dzisISO + 'T00:00:00').toLocaleDateString('pl-PL', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          <p className="mt-0.5 text-xs text-fg-muted">
            {wydarzeniaDzis.length} {formatLiczbeWydarzen(wydarzeniaDzis.length)} w planie
          </p>
        </div>
      </div>

      <div className="min-w-0 border-l border-line pl-5">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-fg-muted">
          {wydarzeniaDzis.length > 0 ? 'Dzisiejsze wydarzenia' : 'Najbliższe wydarzenie'}
        </p>

        {wydarzeniaDzis.length > 0 ? (
          <div className="space-y-2">
            {wydarzeniaDzis.map((wydarzenie) => (
              <div
                key={wydarzenie.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-line-soft bg-overlay-1 px-3 py-2.5"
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
                      <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-danger" />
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
                  <ClipboardCheck className="h-4 w-4" />
                  Obecność
                </Link>
              </div>
            ))}
          </div>
        ) : null}

        {wydarzeniaDzis.length === 0 && najblizszeWydarzenie ? (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-line-soft bg-overlay-1 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold capitalize text-fg">
                {najblizszeWydarzenie.typ}
                {najblizszeWydarzenie.przeciwnik && ` vs ${najblizszeWydarzenie.przeciwnik}`}
                {najblizszeWydarzenie.druzyna_nazwa && (
                  <span className="font-medium text-fg-muted">
                    {' '}
                    · {najblizszeWydarzenie.druzyna_nazwa}
                  </span>
                )}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-info" />
                  {new Date(najblizszeWydarzenie.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                  {' · '}
                  {najblizszeWydarzenie.godzina.slice(0, 5)}
                </span>
                {najblizszeWydarzenie.miejsce && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-danger" />
                    <span className="max-w-56 truncate">{najblizszeWydarzenie.miejsce}</span>
                  </span>
                )}
              </div>
              <div className="mt-1">
                <LicznikDeklaracji podsumowanie={deklaracje[najblizszeWydarzenie.id]} />
              </div>
            </div>
            <Link
              href={`/kalendarz/${najblizszeWydarzenie.id}/obecnosc`}
              className="flex flex-shrink-0 items-center gap-2 rounded-lg bg-green-500/10 px-3 py-2 text-xs font-bold text-ok-strong transition-colors hover:bg-green-500/20"
            >
              <ClipboardCheck className="h-4 w-4" />
              Obecność
            </Link>
          </div>
        ) : null}

        {wydarzeniaDzis.length === 0 && !najblizszeWydarzenie ? (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-fg-muted">Brak kolejnych wydarzeń w najbliższym planie.</p>
            <Link
              href="/kalendarz"
              className="flex flex-shrink-0 items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-bold text-fg-soft transition-colors hover:bg-overlay-1 hover:text-fg"
            >
              Otwórz kalendarz
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
