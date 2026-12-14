import { CalendarDays } from 'lucide-react';
import { powitanieTrenera } from '@/lib/dashboard-prezentacja';

/**
 * Karta powitania w widoku mobilnym pulpitu: powitanie i dzisiejsza data.
 *
 * Licznika dzisiejszych wydarzeń ani pigułki „X wydarzeń do końca tygodnia”
 * tu nie ma — liczba wydarzeń dnia stoi w zielonej karcie „Dziś” poniżej,
 * a plan tygodnia widać w liście dni pod nagłówkiem. Karta ma zostać lekkim
 * paskiem nad planem, a nie drugim podsumowaniem.
 *
 * Plakietki aktywnej drużyny też nie ma: nazwa drużyny stoi w przełączniku
 * w nagłówku (ona decyduje o frekwencji w karcie poniżej), a lista dni pokazuje
 * wydarzenia wszystkich drużyn trenera. Tak jak na desktopie nie ma tu pustego
 * stanu „Dziś brak zajęć”: gdy dzień jest wolny, karta pokazuje samo powitanie.
 */
export function PodsumowanieDniaMobile({
  dzisISO,
  imieTrenera = null,
}: {
  dzisISO: string;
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
      className="mb-3 rounded-2xl border border-surface-3/70 bg-surface-1/80 p-3"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-500/10 text-ok">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-fg">{powitanieTrenera(imieTrenera)}</h2>
          <p className="mt-0.5 text-xs text-fg-muted">Dzisiaj · {dataDzis}</p>
        </div>
      </div>
    </section>
  );
}
