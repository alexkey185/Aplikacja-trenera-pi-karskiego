/**
 * Okresy wolne od treningów (np. wakacje, ferie, przerwa świąteczna).
 *
 * To osobny byt niż wydarzenie: trener zaznacza zakres dni, w których drużyna
 * nie trenuje, i kalendarz maluje go na pomarańczowo — żeby nie planować
 * zajęć „w środku wakacji” i żeby statystyki nie wyglądały na zaniżone.
 * Rekord trzyma jedna drużyna (`druzyna_id`), więc przełączenie drużyny
 * w nagłówku od razu zmienia zaznaczone okresy.
 */
import { formatDisplay, isValidISO } from './dates';

export type OkresWolny = {
  id: string;
  druzyna_id: string;
  nazwa: string;
  /** Pierwszy dzień okresu (`YYYY-MM-DD`). */
  od: string;
  /** Ostatni dzień okresu (`YYYY-MM-DD`, włącznie). */
  do_dnia: string;
};

/** Czy zakres dat jest poprawny (obie daty ISO i koniec nie przed początkiem). */
export function czyZakresPoprawny(od: string, doDnia: string): boolean {
  return isValidISO(od) && isValidISO(doDnia) && doDnia >= od;
}

/** Okres, w który wpada dana data, albo `null`. */
export function okresDlaDnia(iso: string, okresy: readonly OkresWolny[]): OkresWolny | null {
  // Daty w formacie ISO porównują się leksykograficznie tak jak chronologicznie.
  return okresy.find((okres) => iso >= okres.od && iso <= okres.do_dnia) ?? null;
}

/** Sortowanie po dacie startu — lista okresów ma być przewidywalna. */
export function sortujOkresy(okresy: readonly OkresWolny[]): OkresWolny[] {
  return [...okresy].sort((a, b) => a.od.localeCompare(b.od) || a.nazwa.localeCompare(b.nazwa));
}

/** „01.07.2026 – 31.08.2026” — jedna data, gdy okres jest jednodniowy. */
export function opisZakresu(od: string, doDnia: string): string {
  if (od === doDnia) return formatDisplay(od);
  return `${formatDisplay(od)} – ${formatDisplay(doDnia)}`;
}
