import { CalendarDays } from 'lucide-react';
import {
  formatLiczbeWydarzen,
  getKolorBadge,
  powitanieTrenera,
} from '@/lib/dashboard-prezentacja';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Karta „Dzisiaj” w widoku mobilnym pulpitu: powitanie, data, licznik
 * dzisiejszych wydarzeń i plakietka aktywnej drużyny.
 *
 * Lista dzisiejszych wydarzeń zniknęła z tej karty: pierwszy wiersz tygodnia
 * poniżej to od teraz ZAWSZE dzisiejszy dzień (`dniOdDzisiaj`), więc ta sama
 * karta stała w dwóch miejscach — z tymi samymi godzinami i frekwencją —
 * i wypychała plan tygodnia pod zgięcie ekranu. Frekwencję dzisiejszych zajęć
 * trener widzi w pigułce przy wydarzeniu w wierszu „Dziś”.
 *
 * Zostaje sam licznik („Dzisiaj · 9 grudnia · 1 wydarzenie”), bo mówi od razu,
 * czy w ogóle jest co robić, bez rozwijania listy.
 *
 * Tak jak na desktopie nie ma tu pustego stanu „Dziś brak zajęć”: gdy dzień
 * jest wolny, karta pokazuje samo powitanie.
 */
export function PodsumowanieDniaMobile({
  dzisISO,
  dzisiajEvents,
  druzyna = null,
  imieTrenera = null,
}: {
  dzisISO: string;
  dzisiajEvents: TreningZObecnoscia[];
  druzyna?: DruzynaPulpitu | null;
  /** Imię trenera z metadanych konta — powitanie personalne zamiast ogólnego. */
  imieTrenera?: string | null;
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
          <h2 className="text-sm font-bold text-fg">{powitanieTrenera(imieTrenera)}</h2>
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
        </div>
      </div>
    </section>
  );
}
