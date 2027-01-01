/**
 * Czas trwania wydarzenia (`treningi.czas_trwania_min`) — dozwolone wartości
 * i formatowanie przedziału godzin, który widzi rodzic.
 *
 * W bazie trzymamy LICZBĘ MINUT, a nie godzinę końca. Dzięki temu zmiana
 * godziny startu (pojedynczego wydarzenia albo całej serii) sama przelicza
 * przedział `17:00–18:30` — nie ma drugiego pola, które trzeba pamiętać
 * zaktualizować.
 *
 * Moduł nie ma żadnych zależności (nawet `@/lib/dates`), bo korzysta z niego
 * zarówno `lib/dates.ts`, jak i komponenty klienckie.
 */

/**
 * Wartości, które formularz trenera pozwala wybrać (minuty).
 *
 * Świadomie tylko trzy — „Brak”, 60, 75 i 90 minut to realne długości zajęć
 * w tym klubie. Pole „własny” czas trwania celowo nie istnieje, a baza pilnuje
 * jedynie sensownego zakresu (1–480 min), więc przyszłe „45 min” nie wymaga
 * migracji.
 */
export const CZASY_TRWANIA_WYDARZENIA = [60, 75, 90] as const;

export type CzasTrwaniaWydarzenia = (typeof CZASY_TRWANIA_WYDARZENIA)[number];

/** Półpauza bez spacji — `17:00–18:30` mieści się wtedy w jednym kawałku. */
const POLPAUZA = '\u2013';

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * „17:00–18:30” dla rodzica — godzina startu plus opcjonalny czas trwania.
 *
 * Zasady:
 *  - godzina z bazy (`HH:MM:SS`) jest normalizowana do `HH:MM` (sekundy
 *    w planie zajęć nie istnieją),
 *  - `null` / `undefined` / `<= 0` = brak czasu trwania → samo `17:00`
 *    (stare wydarzenia wyglądają dokładnie tak jak dotąd),
 *  - dodatni czas trwania → godzina końca liczona modulo 24 h, więc
 *    `23:00` + 90 min daje `23:00–00:30` (a nie `24:30`),
 *  - nieczytelna godzina → zwracamy wejście bez zmian, zamiast „NaN:NaN”.
 */
export function formatujPrzedzialGodzin(
  godzina: string,
  czasTrwaniaMin?: number | null,
): string {
  const start = godzina.slice(0, 5);
  const [godziny, minuty] = start.split(':').map(Number);
  if (!Number.isFinite(godziny) || !Number.isFinite(minuty)) return start;

  if (!czasTrwaniaMin || czasTrwaniaMin <= 0) return start;

  const koniecMinuty = (godziny * 60 + minuty + czasTrwaniaMin) % (24 * 60);
  const koniec = `${pad2(Math.floor(koniecMinuty / 60))}:${pad2(koniecMinuty % 60)}`;
  return `${start}${POLPAUZA}${koniec}`;
}
