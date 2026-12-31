/**
 * Filtr typu zajęć na ekranie `/statystyki` (Wszystkie | Treningi | Mecze).
 *
 * Filtr żyje w adresie (`?typ=treningi|mecze`), tak samo jak okres
 * (`?okres=`), więc działa odświeżenie strony, linkowanie wstecz i przełączanie
 * okresu bez gubienia typu zajęć. Wartość jest czyszczona w jednym miejscu —
 * ekran nigdy nie może się wywalić na literówce w query stringu.
 *
 * Reguła mapowania na kolumnę `treningi.typ` jest jedna dla całej aplikacji:
 *  • `treningi` — wyłącznie zwykły trening (`typ === 'trening'`),
 *  • `mecze` — mecz, sparing i turniej,
 *  • `wszystkie` — bez zawężania (w tym zajęcia motoryczne, które nie należą
 *    do żadnej z dwóch powyższych grup).
 */

/** Wartości `?typ=` obsługiwane przez ekran. */
export const FILTRY_TYPU = ['wszystkie', 'treningi', 'mecze'] as const;

export type FiltrTypu = (typeof FILTRY_TYPU)[number];

/** Przyciski przełącznika w kolejności na ekranie. */
export const OPCJE_FILTRU_TYPU: readonly { key: FiltrTypu; label: string }[] = [
  { key: 'wszystkie', label: 'Wszystkie' },
  { key: 'treningi', label: 'Treningi' },
  { key: 'mecze', label: 'Mecze' },
];

/** Typy wydarzeń liczone jako „mecze” (mecz, sparing, turniej). */
export const TYPY_MECZOWE = ['mecz', 'sparing', 'turniej'] as const;

/**
 * Czyści parametr z adresu do znanego klucza. Nieznana albo pusta wartość
 * (także ręcznie wpisana w URL) wraca do `wszystkie`.
 */
export function normalizujFiltrTypu(wartosc: string | null | undefined): FiltrTypu {
  const oczyszczona = wartosc?.trim().toLowerCase();
  if (oczyszczona && (FILTRY_TYPU as readonly string[]).includes(oczyszczona)) {
    return oczyszczona as FiltrTypu;
  }
  return 'wszystkie';
}

/** Czy wydarzenie o typie `typ` wchodzi do wybranej grupy zajęć. */
export function czyTypZajecPasuje(typ: string, filtr: FiltrTypu): boolean {
  if (filtr === 'wszystkie') return true;
  if (filtr === 'treningi') return typ === 'trening';
  return (TYPY_MECZOWE as readonly string[]).includes(typ);
}

/** Etykieta filtra do nagłówków raportów PDF i CSV. */
export function etykietaFiltruTypu(filtr: FiltrTypu): string {
  if (filtr === 'treningi') return 'Treningi';
  if (filtr === 'mecze') return 'Mecze';
  return 'Wszystkie zajęcia';
}
