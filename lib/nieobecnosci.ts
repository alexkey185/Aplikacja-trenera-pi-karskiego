// ═══════════════════════════════════════════════════════════════
// Zgłoszenia nieobecności — stałe i typy współdzielone przez
// serwer (akcje, zapytania) i klienta (formularze, plakietki).
//
// Ten plik NIE może importować modułów server-only: trafia do
// bundla przeglądarki.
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

/** Wartości zgodne z CHECK `zgloszenia_nieobecnosci_status_check`. */
export type StatusNieobecnosci = 'zgloszone' | 'zaakceptowane' | 'odrzucone';

export const STATUS_NIEOBECNOSCI_LABEL: Record<StatusNieobecnosci, string> = {
  zgloszone: 'Oczekuje',
  zaakceptowane: 'Zaakceptowane',
  odrzucone: 'Odrzucone',
};

export const STATUS_NIEOBECNOSCI_KLASA: Record<StatusNieobecnosci, string> = {
  zgloszone: 'border-yellow-400/40 bg-yellow-500/20 text-warn-soft',
  zaakceptowane: 'border-green-400/40 bg-green-500/20 text-ok-soft',
  odrzucone: 'border-red-400/40 bg-red-500/20 text-danger-soft',
};

export function jestStatusemNieobecnosci(value: unknown): value is StatusNieobecnosci {
  return value === 'zgloszone' || value === 'zaakceptowane' || value === 'odrzucone';
}

/**
 * Wiersz zgłoszenia w widoku kadry (`/kalendarz/[id]/obecnosc`, pulpit).
 * Typ trzymamy w module współdzielonym z klientem, żeby komponent
 * `'use client'` nie importował pliku z `server-only`.
 */
export type ZgloszenieWidokTrenera = {
  id: string;
  zawodnikId: number;
  zawodnik: string;
  powod: string;
  komentarz: string | null;
  status: StatusNieobecnosci;
  dataOd: string;
  dataDo: string;
  zgloszonoAt: string;
  /** Wydarzenie, do którego przypięte jest zgłoszenie (null dla wielodniowych). */
  wydarzenie?: {
    id: number;
    data: string;
    godzina: string;
    typ: string;
  } | null;
};
