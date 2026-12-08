/**
 * Czysta arytmetyka siatki miesiąca dla kalendarza.
 *
 * Wydzielone z komponentów, bo tę samą siatkę rysuje widok mobilny i desktopowy,
 * a wcześniej każdy liczył „ile wydarzeń w miesiącu” po swojemu (mobile w ogóle
 * tego nie pokazywał). Tu nie ma Reacta — da się to przetestować.
 */
import { buildISO, daysInMonth, firstWeekdayMon, pad2 } from './dates';

/** Mapa `data ISO -> wydarzenia tego dnia` (tak jak trzyma ją kalendarz). */
export type MapaWydarzen<T> = Readonly<Record<string, readonly T[]>>;

/**
 * Komórki siatki miesiąca: `null` to puste pole na początku/końcu tygodnia,
 * reszta to daty w formacie `YYYY-MM-DD`.
 */
export function dniMiesiaca(rok: number, miesiacIdx: number): (string | null)[] {
  const komorki: (string | null)[] = [];
  for (let i = 0; i < firstWeekdayMon(rok, miesiacIdx); i++) komorki.push(null);

  const ileDni = daysInMonth(rok, miesiacIdx);
  for (let dzien = 1; dzien <= ileDni; dzien++) {
    komorki.push(buildISO(rok, miesiacIdx, dzien));
  }

  // Dopełnienie do pełnych tygodni — bez tego ostatni rząd „skacze” przy
  // przełączaniu miesięcy (5 vs 6 rzędów).
  while (komorki.length % 7 !== 0) komorki.push(null);
  return komorki;
}

/** Klucz miesiąca `YYYY-MM` (np. do parametru `?m=` i cache). */
export function miesiacKlucz(rok: number, miesiacIdx: number): string {
  return `${rok}-${pad2(miesiacIdx + 1)}`;
}

/** Przesunięcie miesiąca o `delta` (ujemne = wstecz), z przejściem przez rok. */
export function przesunMiesiac(
  rok: number,
  miesiacIdx: number,
  delta: number,
): { rok: number; miesiacIdx: number } {
  const suma = rok * 12 + miesiacIdx + delta;
  return { rok: Math.floor(suma / 12), miesiacIdx: ((suma % 12) + 12) % 12 };
}

/** Ile wydarzeń wypada w danym miesiącu (wszystkie typy razem). */
export function liczbaWydarzenWMiesiacu<T>(
  mapa: MapaWydarzen<T>,
  rok: number,
  miesiacIdx: number,
): number {
  const prefiks = `${miesiacKlucz(rok, miesiacIdx)}-`;
  let suma = 0;
  for (const [data, wydarzenia] of Object.entries(mapa)) {
    if (data.startsWith(prefiks)) suma += wydarzenia.length;
  }
  return suma;
}

/** Liczba wydarzeń w każdym miesiącu roku — do paska miesięcy z podglądem. */
export function liczbaWydarzenWRoku<T>(mapa: MapaWydarzen<T>, rok: number): number[] {
  return Array.from({ length: 12 }, (_, miesiac) => liczbaWydarzenWMiesiacu(mapa, rok, miesiac));
}

/**
 * Dzień, który kalendarz zaznacza od razu po wejściu w miesiąc.
 *
 * Kolejność: dzisiaj (jeśli miesiąc jest bieżący) → pierwszy dzień z
 * wydarzeniami → pierwszy dzień miesiąca. Dzięki temu panel dnia nigdy nie
 * startuje pusty, gdy w miesiącu coś jest zaplanowane.
 */
export function domyslnyDzienWMiesiacu<T>(
  mapa: MapaWydarzen<T>,
  rok: number,
  miesiacIdx: number,
  dzis: string,
): string {
  const prefiks = `${miesiacKlucz(rok, miesiacIdx)}-`;
  if (dzis.startsWith(prefiks)) return dzis;

  const dniZWydarzeniami = Object.keys(mapa)
    .filter((data) => data.startsWith(prefiks))
    .sort();

  return dniZWydarzeniami[0] ?? `${prefiks}01`;
}
