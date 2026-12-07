// ═══════════════════════════════════════════════════════════════
// Deklaracje obecności — stałe, typy i czyste funkcje współdzielone
// przez serwer (zapytania, akcje) i klienta (przyciski, plakietki).
//
// Ten plik NIE może importować modułów server-only: trafia do bundla
// przeglądarki.
//
// Model jest dwustanowy — rodzic odpowiada „obecny” albo „nieobecny”.
// Nie ma już zgłoszeń czekających na decyzję trenera.
// ═══════════════════════════════════════════════════════════════

export const POWODY_NIEOBECNOSCI = [
  { value: 'choroba', label: 'Choroba' },
  { value: 'wyjazd', label: 'Wyjazd' },
  { value: 'sprawy_rodzinne', label: 'Sprawy rodzinne' },
  { value: 'inne', label: 'Inne' },
] as const;

export type PowodNieobecnosci = (typeof POWODY_NIEOBECNOSCI)[number]['value'];

export const POWODY_VALUES: readonly PowodNieobecnosci[] = POWODY_NIEOBECNOSCI.map(
  (powod) => powod.value,
);

export const POWOD_LABEL: Record<string, string> = Object.fromEntries(
  POWODY_NIEOBECNOSCI.map((powod) => [powod.value, powod.label]),
);

/** Wartości zgodne z CHECK `deklaracje_obecnosci_status_check`. */
export type StatusDeklaracji = 'obecny' | 'nieobecny';

export const STATUS_DEKLARACJI_LABEL: Record<StatusDeklaracji, string> = {
  obecny: 'Obecny',
  nieobecny: 'Nieobecny',
};

export const STATUS_DEKLARACJI_KLASA: Record<StatusDeklaracji, string> = {
  obecny: 'border-green-400/40 bg-green-500/20 text-ok-soft',
  nieobecny: 'border-red-400/40 bg-red-500/20 text-danger-soft',
};

export function jestStatusemDeklaracji(value: unknown): value is StatusDeklaracji {
  return value === 'obecny' || value === 'nieobecny';
}

/** Jedna deklaracja rodzica w widoku kadry (`/kalendarz/[id]/obecnosc`). */
export type DeklaracjaNaTreningu = {
  id: string;
  zawodnikId: number;
  zawodnik: string;
  status: StatusDeklaracji;
  powod: string | null;
};

/** Licznik zgłoszeń jednego wydarzenia. */
export type PodsumowanieDeklaracji = {
  obecni: number;
  nieobecni: number;
};

/**
 * Zlicza deklaracje. Wiersze z nieznanym statusem są pomijane —
 * baza pilnuje CHECK, więc to tylko zabezpieczenie przed starym cache.
 */
export function podsumujDeklaracje(statusy: readonly string[]): PodsumowanieDeklaracji {
  const podsumowanie: PodsumowanieDeklaracji = { obecni: 0, nieobecni: 0 };
  for (const status of statusy) {
    if (status === 'obecny') podsumowanie.obecni += 1;
    else if (status === 'nieobecny') podsumowanie.nieobecni += 1;
  }
  return podsumowanie;
}

/** `1 obecny` / `3 obecnych` — polska odmiana po liczbie. */
export function etykietaLicznika(status: StatusDeklaracji, liczba: number): string {
  const forma =
    liczba === 1 ? STATUS_DEKLARACJI_LABEL[status].toLowerCase() : `${status === 'obecny' ? 'obecnych' : 'nieobecnych'}`;
  return `${liczba} ${forma}`;
}
