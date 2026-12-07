// ═══════════════════════════════════════════════════════════════
// Statusy obecności — dwa stany i nic więcej
// ---------------------------------------------------------------
// Trener odhacza na liście tylko „obecny” albo „nieobecny”.
// Baza zna jeszcze historyczne 'spozniony' i 'usprawiedliwiony',
// dlatego surowe wartości sprowadzamy do dwóch stanów w JEDNYM
// miejscu — inaczej każdy ekran robi to po swojemu i kafelki,
// legenda oraz historia zaczynają się rozjeżdżać.
// ═══════════════════════════════════════════════════════════════

export type StatusObecnosci = 'obecny' | 'nieobecny';

/**
 * Surowy status z bazy → jeden z dwóch stanów.
 * `null` oznacza brak wpisu (albo wartość, której nie znamy) — takie
 * wiersze zostają „nieodnotowane”, nie zaś domyślnie nieobecne.
 */
export function naStatusObecnosci(status: string | null | undefined): StatusObecnosci | null {
  if (status === 'obecny' || status === 'spozniony') return 'obecny';
  if (status === 'nieobecny' || status === 'usprawiedliwiony') return 'nieobecny';
  return null;
}

/** Etykiety widoczne w UI (mianownik). */
export const ETYKIETA_OBECNOSCI: Record<StatusObecnosci, string> = {
  obecny: 'Obecny',
  nieobecny: 'Nieobecny',
};
