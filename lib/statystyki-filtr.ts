/**
 * Filtr rodzaju zajęć na ekranie `/statystyki` (Wszystkie | Trening | Motoryczny).
 *
 * Wariant MVP rozdzielenia treningów na `trening` i `trening_motoryczny`:
 * filtr żyje w adresie (`?typ=all|trening|trening_motoryczny`), tak samo jak
 * okres (`?okres=`), więc działa odświeżenie strony, linkowanie wstecz
 * i przełączanie okresu bez gubienia rodzaju zajęć.
 *
 * Mapowanie na parametr RPC jest w jednym miejscu, bo baza zna tylko dwie
 * wartości (`trening`, `trening_motoryczny`) plus `NULL` = wszystkie typy.
 * Wcześniej taka mapa siedziałaby w stronie i w teście — i rozjechałaby się
 * przy pierwszej zmianie nazwy parametru.
 */

/** Wartości `?typ=` obsługiwane przez ekran. */
export const FILTRY_TYPU = ['all', 'trening', 'trening_motoryczny'] as const;

export type FiltrTypu = (typeof FILTRY_TYPU)[number];

/** Przyciski przełącznika w kolejności na ekranie. */
export const OPCJE_FILTRU_TYPU: readonly { key: FiltrTypu; label: string }[] = [
  { key: 'all', label: 'Wszystkie' },
  { key: 'trening', label: 'Trening' },
  { key: 'trening_motoryczny', label: 'Motoryczny' },
];

/**
 * Czyści parametr z adresu do znanego klucza. Nieznana albo pusta wartość
 * (także ręcznie wpisana w URL) wraca do `all` — ekran nigdy nie może się
 * wywalić na literówce w query stringu.
 */
export function normalizujFiltrTypu(wartosc: string | null | undefined): FiltrTypu {
  const oczyszczona = wartosc?.trim().toLowerCase();
  if (oczyszczona && (FILTRY_TYPU as readonly string[]).includes(oczyszczona)) {
    return oczyszczona as FiltrTypu;
  }
  return 'all';
}

/**
 * Wartość `p_typ` dla RPC `get_statystyki_druzyny`:
 * `all` → `null` (bez zawężania), pozostałe przechodzą wprost.
 */
export function parametrRpcTypu(
  filtr: FiltrTypu,
): 'trening' | 'trening_motoryczny' | null {
  return filtr === 'all' ? null : filtr;
}
