import { CalendarDays, CalendarRange } from 'lucide-react';
import { formatLiczbeWydarzen, powitanieTrenera } from '@/lib/dashboard-prezentacja';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Karta „Dzisiaj” w widoku mobilnym pulpitu: powitanie, data, licznik
 * dzisiejszych wydarzeń i licznik wydarzeń oglądanego tygodnia.
 *
 * Plakietki aktywnej drużyny tu nie ma. Nazwa drużyny stoi w przełączniku
 * w nagłówku (ona decyduje też o frekwencji w karcie poniżej), a plakietka
 * „KS Wielopole 2014” w powitaniu sugerowała, że cały widoczny grafik dotyczy
 * tylko tego rocznika — tymczasem lista dni pokazuje wydarzenia wszystkich
 * drużyn trenera. Na jej miejscu jest informacja, której pulpit nie miał:
 * ile wydarzeń czeka w oglądanym tygodniu („2 wydarzenia do końca tygodnia”).
 *
 * Lista dzisiejszych wydarzeń zniknęła z tej karty: pierwszy wiersz tygodnia
 * poniżej to od teraz ZAWSZE dzisiejszy dzień (`dniOdDzisiaj`), więc ta sama
 * karta stała w dwóch miejscach — z tymi samymi godzinami i frekwencją —
 * i wypychała plan tygodnia pod zgięcie ekranu. Frekwencję dzisiejszych zajęć
 * trener widzi w pigułce przy wydarzeniu w wierszu „Dziś”.
 *
 * Zostaje sam licznik („Dzisiaj · 9 grudnia · 1 wydarzenie”), bo mówi od razu,
 * czy w ogóle jest co robić, bez rozwijania listy. Pod nim stoi licznik
 * tygodnia („2 wydarzenia w tym tygodniu”) — on odpowiada na pytanie „jak
 * gęsty jest ten tydzień”, na które dotąd trzeba było odpowiedzieć, licząc
 * wiersze listy.
 *
 * Tak jak na desktopie nie ma tu pustego stanu „Dziś brak zajęć”: gdy dzień
 * jest wolny, karta pokazuje samo powitanie.
 */
export function PodsumowanieDniaMobile({
  dzisISO,
  dzisiajEvents,
  liczbaWydarzenWTygodniu = 0,
  jestWTygodniu = true,
  imieTrenera = null,
}: {
  dzisISO: string;
  dzisiajEvents: TreningZObecnoscia[];
  /** Liczba wydarzeń w dniach widocznych w liście poniżej (dziś → koniec tygodnia). */
  liczbaWydarzenWTygodniu?: number;
  /** Oglądany tydzień to bieżący — zmienia podpis licznika tygodnia. */
  jestWTygodniu?: boolean;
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
      className="mb-3 rounded-2xl border border-surface-3/70 bg-surface-1/80 p-3.5"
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
          {liczbaWydarzenWTygodniu > 0 && (
            <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-[11px] font-semibold text-fg-soft">
              <CalendarRange className="h-3 w-3 flex-shrink-0 text-ok" aria-hidden />
              <span className="truncate">
                {liczbaWydarzenWTygodniu} {formatLiczbeWydarzen(liczbaWydarzenWTygodniu)}{' '}
                {jestWTygodniu ? 'do końca tygodnia' : 'w tym tygodniu'}
              </span>
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
