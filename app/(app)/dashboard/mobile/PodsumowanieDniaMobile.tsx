import Link from 'next/link';
import { CalendarDays, CheckCircle2, MapPin } from 'lucide-react';
import { LicznikDeklaracji } from '@/components/LicznikDeklaracji';
import {
  formatLiczbeWydarzen,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorBorder,
} from '@/lib/dashboard-prezentacja';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Karta „Dzisiaj” w widoku mobilnym pulpitu: powitanie, plakietka aktywnej
 * drużyny i wyłącznie dzisiejsze wydarzenia.
 *
 * Tak jak na desktopie nie ma tu pustego stanu „Dziś brak zajęć” — gdy dzień
 * jest wolny, karta pokazuje samo powitanie, a plan trener widzi w tygodniu
 * poniżej.
 *
 * `pigulki` = liczniki frekwencji per wydarzenie: odpowiedzi rodziców i wpisy
 * trenera scalone per zawodnik (`scalFrekwencje`). Karta pokazuje je w wersji
 * tekstowej, bo przy dwóch wydarzeniach pigułka z trzema segmentami nie mieści
 * się w wierszu.
 */
export function PodsumowanieDniaMobile({
  dzisISO,
  dzisiajEvents,
  pigulki = {},
  druzyna = null,
}: {
  dzisISO: string;
  dzisiajEvents: TreningZObecnoscia[];
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  druzyna?: DruzynaPulpitu | null;
}) {
  const dataDzis = new Date(dzisISO + 'T00:00:00').toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'long',
  });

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
          <h2 className="text-sm font-bold text-fg">Cześć trenerze!</h2>
          <p className="mt-0.5 text-xs text-fg-muted">
            Dzisiaj · {dataDzis}
            {dzisiajEvents.length > 0 && (
              <>
                {' · '}
                {dzisiajEvents.length} {formatLiczbeWydarzen(dzisiajEvents.length)}
              </>
            )}
          </p>
          {druzyna && (
            <span
              className={`mt-2 inline-flex max-w-full truncate rounded-md border px-2 py-0.5 text-[10px] font-bold ${getKolorBadge(
                druzyna.kolor,
              )}`}
            >
              {druzyna.nazwa}
            </span>
          )}

          {dzisiajEvents.length > 0 && (
            <div className="mt-3 space-y-2">
              {dzisiajEvents.map((wydarzenie) => (
                <Link
                  key={wydarzenie.id}
                  href={`/kalendarz/${wydarzenie.id}/obecnosc`}
                  className={`block rounded-xl border border-line-soft border-l-4 bg-surface-0/50 p-3 active:bg-surface-2 ${getKolorBorder(
                    wydarzenie.druzyna_kolor,
                  )}`}
                >
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-fg">
                        {wydarzenie.godzina.slice(0, 5)} · {formatTypWydarzenia(wydarzenie.typ)}
                        {wydarzenie.przeciwnik && ` vs. ${wydarzenie.przeciwnik}`}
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
                    <LicznikDeklaracji podsumowanie={pigulki[wydarzenie.id]} rozmiar="xs" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
