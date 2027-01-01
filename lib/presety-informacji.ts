/**
 * Presety „1-klik na boisku” (Sprint B → komunikacja trener → rodzic).
 *
 * Moduł siedzi w `lib/`, a nie w `app/(app)/kalendarz/actions.ts`, bo plik
 * z `'use server'` może eksportować **wyłącznie funkcje `async`** (plus typy).
 * Obiekt wyeksportowany z pliku akcji wywala build produkcyjny błędem
 * Next.js `invalid-use-server-value` („A "use server" file can only export
 * async functions, found object”) — i to dopiero na trasie, która ten plik
 * zaimportuje.
 */

/** Dopiski presetów. Ten sam tekst idzie do notatki i pusha. */
export const PRESETY_INFORMACJI = {
  hala: 'Zajęcia na hali (halówki) — proszę o buty halowe.',
  zbior: 'Zbiórka 15 minut wcześniej.',
} as const;

export type PresetInformacji = keyof typeof PRESETY_INFORMACJI;
