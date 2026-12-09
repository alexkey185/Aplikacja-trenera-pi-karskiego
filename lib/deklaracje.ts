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

/**
 * Licznik zgłoszeń jednego wydarzenia.
 *
 * `bezOdpowiedzi` to trzeci, szary stan pigułki: ilu zawodników drużyny nie
 * odpowiedziało jeszcze na to wydarzenie. Liczy się po stronie serwera
 * (`page.tsx`), bo tylko on zna wielkość kadry danej drużyny — dlatego pole
 * jest opcjonalne i `podsumujDeklaracje` go nie wypełnia.
 */
export type PodsumowanieDeklaracji = {
  obecni: number;
  nieobecni: number;
  bezOdpowiedzi?: number;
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

/**
 * Ilu zawodników jeszcze nie odpowiedziało na wydarzenie.
 *
 * Kadra minus zgłoszenia — trzeci, szary stan pigułki deklaracji. Zwraca `0`,
 * gdy nie znamy kadry (zapytanie padło, drużyna bez zawodników): brak danych
 * nie może udawać „nikt nie odpowiedział”, bo trener dostałby alarm o czymś,
 * czego nie wie. Wartość jest przycinana do zera, bo deklarację może złożyć
 * ktoś, kto wypadł z kadry już po zgłoszeniu.
 */
export function policzBezOdpowiedzi(
  podsumowanie: PodsumowanieDeklaracji | undefined,
  liczbaZawodnikow: number | null | undefined,
): number {
  const kadra = liczbaZawodnikow ?? 0;
  if (!Number.isFinite(kadra) || kadra <= 0) return 0;

  const zgloszeni = (podsumowanie?.obecni ?? 0) + (podsumowanie?.nieobecni ?? 0);
  return Math.max(kadra - zgloszeni, 0);
}

/**
 * Czy przy wydarzeniu jest cokolwiek do pokazania: zgłoszenia albo sam szary
 * stan „nikt jeszcze nie odpowiedział”. Puste podsumowanie (kadra nieznana,
 * zero zgłoszeń) nie renderuje pigułki wcale.
 */
export function maDeklaracje(podsumowanie: PodsumowanieDeklaracji | undefined): boolean {
  if (!podsumowanie) return false;
  return (
    podsumowanie.obecni > 0 ||
    podsumowanie.nieobecni > 0 ||
    (podsumowanie.bezOdpowiedzi ?? 0) > 0
  );
}
