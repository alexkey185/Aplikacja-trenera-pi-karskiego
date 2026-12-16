/**
 * Sortowanie listy kadry — wspólne dla renderu serwerowego (`/kadra`) i
 * przełącznika w toolbarze. Jeden komparator gwarantuje, że pierwsze
 * renderowanie i hydracja dają tę samą kolejność (bez przeskoku na ekranie).
 */

export type KierunekSortowaniaKadry = 'frekwencja' | 'rocznik' | 'alpha';

/** Domyślnie lista startuje od najwyższej frekwencji. */
export const DOMYSLNY_SORT_KADRY: KierunekSortowaniaKadry = 'frekwencja';

/** Kolejność kluczy = kolejność pigułek w toolbarze (Frekwencja pierwsza z lewej). */
export const ETYKIETY_SORT_KADRY: Record<KierunekSortowaniaKadry, string> = {
  frekwencja: 'Frekwencja',
  rocznik: 'Rocznik',
  alpha: 'Alfabetycznie',
};

export type ZawodnikSortowany = {
  imie: string;
  nazwisko: string;
  rocznik: number | null;
  obecni: number;
  total: number;
};

function porownajPoNazwisku(
  a: Pick<ZawodnikSortowany, 'imie' | 'nazwisko'>,
  b: Pick<ZawodnikSortowany, 'imie' | 'nazwisko'>,
): number {
  return a.nazwisko.localeCompare(b.nazwisko, 'pl') || a.imie.localeCompare(b.imie, 'pl');
}

/**
 * Malejąco od najwyższej frekwencji procentowej. Zawodnik bez odbytych zajęć
 * ma 0% (`0 / 1`), tak jak dotąd; remisy rozstrzyga nazwisko, potem imię.
 */
export function porownajFrekwencje(
  a: Pick<ZawodnikSortowany, 'imie' | 'nazwisko' | 'obecni' | 'total'>,
  b: Pick<ZawodnikSortowany, 'imie' | 'nazwisko' | 'obecni' | 'total'>,
): number {
  const pa = a.obecni / Math.max(1, a.total);
  const pb = b.obecni / Math.max(1, b.total);
  return pb - pa || porownajPoNazwisku(a, b);
}

/** Malejąco po roczniku, z deterministycznym rozstrzygnięciem po nazwisku i imieniu. */
export function porownajRocznik(
  a: Pick<ZawodnikSortowany, 'imie' | 'nazwisko' | 'rocznik'>,
  b: Pick<ZawodnikSortowany, 'imie' | 'nazwisko' | 'rocznik'>,
): number {
  return (b.rocznik ?? 0) - (a.rocznik ?? 0) || porownajPoNazwisku(a, b);
}

/** Alfabetycznie: nazwisko, potem imię. */
export function porownajAlpha(
  a: Pick<ZawodnikSortowany, 'imie' | 'nazwisko'>,
  b: Pick<ZawodnikSortowany, 'imie' | 'nazwisko'>,
): number {
  return porownajPoNazwisku(a, b);
}

export function porownajZawodnikow(
  a: ZawodnikSortowany,
  b: ZawodnikSortowany,
  kierunek: KierunekSortowaniaKadry = DOMYSLNY_SORT_KADRY,
): number {
  if (kierunek === 'alpha') return porownajAlpha(a, b);
  if (kierunek === 'rocznik') return porownajRocznik(a, b);
  return porownajFrekwencje(a, b);
}

export function sortujKadre<T extends ZawodnikSortowany>(
  zawodnicy: readonly T[],
  kierunek: KierunekSortowaniaKadry = DOMYSLNY_SORT_KADRY,
): T[] {
  return [...zawodnicy].sort((a, b) => porownajZawodnikow(a, b, kierunek));
}