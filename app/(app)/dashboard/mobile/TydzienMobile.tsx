import {
  dniOdDzisiaj,
  formatDzienDlugoPL,
  formatDzienTyg,
  sortujPoGodzinie,
} from '@/lib/dashboard-prezentacja';
import { isEventStartPassed } from '@/lib/dates';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';
import { WydarzenieMobile } from './WydarzenieMobile';

/**
 * Tygodniowy harmonogram mobilnego pulpitu: karta „Dziś” i pozostałe dni.
 *
 * Mobilny Pulpit zawsze pokazuje bieżący tydzień — bez wiersza nawigacji ze
 * strzałkami i zakresem dat. Dzięki temu karta „Dziś” stoi bezpośrednio pod
 * powitaniem, a cały tydzień mieści się wyżej na ekranie.
 *
 * Dzisiejszy dzień jest jedynym mocnym punktem zaczepienia — ma zieloną ramkę
 * (`border-2 border-ok`) i zielony pasek z dniem tygodnia oraz datą. Pod nim
 * leżą wszystkie dzisiejsze wydarzenia drużyn trenera, rozdzielone `divide-y`.
 *
 * Pozostałe dni tygodnia mają układ dwóch kolumn: po lewej zaokrąglony kafelek
 * dnia (`w-12 rounded-2xl`, wyraźniejsza ramka dla najbliższego kolejnego
 * dnia), a po prawej osobne karty wydarzeń z tym samym układem co w karcie
 * „Dziś”. Dni bez zajęć są jednym niskim wierszem z przerywaną ramką
 * (`CZW 17  wolne`), żeby cały tydzień zmieścił się na ekranie bez przewijania.
 * Etykieta `wolne` stoi po lewej, tuż obok daty — nie ucieka pod zielony FAB
 * po prawej stronie ekranu.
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
  const dniTygodnia = dniOdDzisiaj(dniISO, dzisISO);
  const dniReszty = dniTygodnia.filter((iso) => iso !== dzisISO);
  const teraz = new Date();
  const dzisiejsze = sortujPoGodzinie(eventMap[dzisISO] ?? []);
  const nastepnyDzien = dniReszty[0] ?? null;

  return (
    <>
      <section
        aria-label="Dziś"
        className="mb-3 overflow-hidden rounded-2xl border-2 border-ok bg-surface-1 shadow-lg shadow-ok/10"
      >
        <div className="flex items-baseline gap-2 bg-gradient-to-br from-ok to-ok-strong px-3.5 py-2 text-surface-1">
          <h2 className="text-sm font-black uppercase tracking-widest">Dziś</h2>
          <span className="text-xs font-bold">{formatDzienDlugoPL(dzisISO)}</span>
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

      <div className="mb-3 space-y-2">
        {dniReszty.map((iso) => {
          const dzien = new Date(iso + 'T00:00:00');
          const wydarzenia = sortujPoGodzinie(eventMap[iso] ?? []);

          if (wydarzenia.length === 0) {
            return (
              <div
                key={iso}
                className="flex items-center justify-start gap-3 border border-dashed border-line rounded-xl px-3.5 py-2"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                  {formatDzienTyg(dzien)}
                </span>
                <span className="text-sm font-black tabular-nums text-fg-soft">
                  {dzien.getDate()}
                </span>
                <span className="text-[11px] font-semibold text-fg-muted">wolne</span>
              </div>
            );
          }

          const najblizszy = iso === nastepnyDzien;

          return (
            <div
              key={iso}
              className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2"
            >
              <div
                className={`flex w-12 flex-col items-center justify-center rounded-2xl py-2 ${
                  najblizszy
                    ? 'border-2 border-ok/60 bg-ok/10 text-ok'
                    : 'border border-line bg-surface-2/70 text-fg-soft'
                }`}
              >
                <span className="text-[10px] font-bold uppercase leading-none tracking-wider">
                  {formatDzienTyg(dzien)}
                </span>
                <span className="mt-1 text-base font-black leading-none tabular-nums">
                  {dzien.getDate()}
                </span>
              </div>

              <div className="min-w-0 space-y-1.5">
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
