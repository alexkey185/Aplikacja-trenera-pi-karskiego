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
 * Filtr drużyny w kalendarzu: `null` = wszystkie drużyny trenera, `string` =
 * dokładnie ta jedna drużyna (pigułka pod siatką miesiąca).
 *
 * Wcześniej legenda była zbiorem „ukrytych” drużyn (`ReadonlySet<string>`):
 * pigułka `2014` UKRYWAŁA 2014 (a nie zawężała do niej), więc po tapnięciu
 * widać było drugą drużynę, a okresy wolne i tak szły z przełącznika
 * w nagłówku — jedno tapnięcie nie dawało spójnego widoku. Teraz jest jedno
 * źródło prawdy dla siatki, liczników, panelu dnia i okresów wolnych.
 */
export type FiltrDruzyny = string | null;

/**
 * Wydarzenia wybranej drużyny (`null` = wszystkie przypisane trenerowi).
 * `null` zwraca wejście bez kopiowania — to stan domyślny po wejściu w Plan.
 */
export function wydarzeniaDruzyny<T extends { druzyna_id: string }>(
  wydarzenia: readonly T[],
  filtr: FiltrDruzyny,
): readonly T[] {
  if (filtr === null) return wydarzenia;
  return wydarzenia.filter((wydarzenie) => wydarzenie.druzyna_id === filtr);
}

/**
 * To samo dla mapy `data → wydarzenia`, na której pracuje siatka miesiąca.
 *
 * Dni bez widocznych wydarzeń znikają z mapy (a nie zostają jako puste listy),
 * bo i tak trafiają do gałęzi „brak wydarzeń” — a mniejsza mapa to mniej pracy
 * przy każdym kliknięciu dnia. Dzięki temu po wybraniu `2014` kropki `2019`
 * znikają z siatki.
 */
export function filtrujMapeDruzyny<T extends { druzyna_id: string }>(
  mapa: MapaWydarzen<T>,
  filtr: FiltrDruzyny,
): MapaWydarzen<T> {
  if (filtr === null) return mapa;

  const wynik: Record<string, readonly T[]> = {};
  for (const [data, wydarzenia] of Object.entries(mapa)) {
    const widoczne = wydarzeniaDruzyny(wydarzenia, filtr);
    if (widoczne.length > 0) wynik[data] = widoczne;
  }
  return wynik;
}

/**
 * Liczniki kategorii (Treningi / Mecze / Sparingi / Turnieje) z JEDNEGO,
 * już przefiltrowanego zbioru wydarzeń miesiąca. Każdy typ jest zawsze
 * obecny (także z zerem), żeby panel podsumowania nie „skakał” po filtrze.
 */
export function licznikiTypow<T extends { typ: string }>(
  wydarzenia: readonly T[],
  typy: readonly string[],
): Record<string, number> {
  const wynik: Record<string, number> = {};
  for (const typ of typy) wynik[typ] = 0;
  for (const wydarzenie of wydarzenia) {
    if (wydarzenie.typ in wynik) wynik[wydarzenie.typ] += 1;
  }
  return wynik;
}

/**
 * Wydarzenie w kratce siatki: tylko klucz i kolor kropki.
 *
 * Tę samą siatkę rysuje kalendarz trenera i kalendarz rodzica, a ich wydarzenia
 * mają inne pola (`druzyna_kolor` u trenera, `druzynaKolor` u rodzica). Zamiast
 * dwóch wersji komponentu sprowadzamy mapę do najmniejszego wspólnego kształtu —
 * dzięki temu przez granicę serwer → klient nie przechodzi żadna funkcja
 * (`kolorWydarzenia` zostałby odrzucony jako nie-serializowalny props).
 */
export type KropkaWydarzenia = {
  id: number | string;
  kolor: string | null;
};

/**
 * Mapa `data → wydarzenia` sprowadzona do krotek `{ id, kolor }`.
 * Kolejność dni i wydarzeń zostaje bez zmian (siatka pokazuje pierwsze trzy).
 */
export function kropkiWydarzen<T extends { id: number | string }>(
  mapa: MapaWydarzen<T>,
  kolor: (wydarzenie: T) => string | null,
): MapaWydarzen<KropkaWydarzenia> {
  const wynik: Record<string, readonly KropkaWydarzenia[]> = {};

  for (const [data, wydarzenia] of Object.entries(mapa)) {
    wynik[data] = wydarzenia.map((wydarzenie) => ({
      id: wydarzenie.id,
      kolor: kolor(wydarzenie),
    }));
  }

  return wynik;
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
