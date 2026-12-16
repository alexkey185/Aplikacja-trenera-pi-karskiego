import {
  dniOdDzisiaj,
  formatDzienNaglowekPL,
  sortujPoGodzinie,
} from '@/lib/dashboard-prezentacja';
import { isEventStartPassed } from '@/lib/dates';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';
import { WydarzenieMobile } from './WydarzenieMobile';

/**
 * Mobilny harmonogram pulpitu: karta „Dziś” i cztery kolejne dni.
 *
 * Mobilny Pulpit zawsze pokazuje okno „dziś + 4 dni” — bez wiersza nawigacji
 * ze strzałkami i zakresem dat. Dzięki temu karta „Dziś” stoi bezpośrednio
 * pod powitaniem, a plan na najbliższe dni mieści się wyżej na ekranie.
 *
 * Dzisiejszy dzień jest jedynym mocnym punktem zaczepienia — ma zieloną ramkę
 * (`border-2 border-ok`) i zielony pasek z dniem tygodnia oraz datą. Pod nim
 * leżą wszystkie dzisiejsze wydarzenia drużyn trenera, rozdzielone `divide-y`.
 *
 * Pozostałe dni nie mają już bocznej plakietki daty: data jest nagłówkiem nad
 * pełnowymiarowymi kartami wydarzeń (`PIĄTEK, 18 GRUDNIA`). Dzień bez zajęć
 * to wiersz Wariantu A — ta sama data po lewej, pozioma linia pośrodku
 * i wyróżnione typograficznie `wolne` po prawej (bez ramki i bez
 * dodatkowego dopisku o braku zajęć).
 */
export function TydzienMobile({
  dniISO,
  dzisISO,
  eventMap,
  pigulki = {},
}: {
  dniISO: string[];
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  /** Pigułki frekwencji per id wydarzenia — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
}) {
  const dniOkna = dniOdDzisiaj(dniISO, dzisISO);
  const dniReszty = dniOkna.filter((iso) => iso !== dzisISO);
  const teraz = new Date();
  const dzisiejsze = sortujPoGodzinie(eventMap[dzisISO] ?? []);

  return (
    <>
      <section
        aria-label="Dziś"
        className="mb-3 overflow-hidden rounded-2xl border-2 border-ok bg-surface-1 shadow-lg shadow-ok/10"
      >
        <div className="flex items-baseline gap-2 bg-gradient-to-br from-ok to-ok-strong px-3.5 py-2 text-surface-1">
          <h2 className="text-sm font-black uppercase tracking-widest">Dziś</h2>
          <span className="text-xs font-bold uppercase tracking-wide">
            {formatDzienNaglowekPL(dzisISO)}
          </span>
        </div>

        {dzisiejsze.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-fg-muted">Dziś nic nie zaplanowano.</p>
        ) : (
          <div className="divide-y divide-line">
            {dzisiejsze.map((trening) => (
              <WydarzenieMobile
                key={trening.id}
                trening={trening}
                podsumowanie={pigulki[trening.id]}
                zakonczone={isEventStartPassed(trening.data, trening.godzina, teraz)}
                className="px-2.5 py-2.5"
              />
            ))}
          </div>
        )}
      </section>

      <div className="mb-3 space-y-3">
        {dniReszty.map((iso) => {
          const wydarzenia = sortujPoGodzinie(eventMap[iso] ?? []);

          if (wydarzenia.length === 0) {
            return (
              <div key={iso} className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-xs font-bold uppercase tracking-wide text-fg-muted">
                  {formatDzienNaglowekPL(iso)}
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
                <span className="shrink-0 text-xs font-bold tracking-wide text-ok">wolne</span>
              </div>
            );
          }

          return (
            <div key={iso} className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-fg-muted">
                {formatDzienNaglowekPL(iso)}
              </h3>
              <div className="space-y-1.5">
                {wydarzenia.map((trening) => (
                  <WydarzenieMobile
                    key={trening.id}
                    trening={trening}
                    podsumowanie={pigulki[trening.id]}
                    zakonczone={isEventStartPassed(trening.data, trening.godzina, teraz)}
                    className="rounded-2xl border border-line bg-surface-1 px-2.5 py-2.5"
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
