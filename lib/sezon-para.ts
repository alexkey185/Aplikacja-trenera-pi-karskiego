/**
 * Kto z kim gra — kolejność stron na liście sezonu.
 *
 * Trener czyta wynik tak, jak stoi w kalendarzu: gospodarz zawsze pierwszy.
 * Wcześniej lista pokazywała wyłącznie nazwę przeciwnika z plakietką „D/W”,
 * więc z wiersza nie dało się odczytać pełnej pary, a po samym „Raków
 * Częstochowa” nie było wiadomo, czy to mecz u siebie, czy wyjazd.
 *
 * Funkcja jest czysta (bez Supabase i bez Reacta), więc ma testy jednostkowe.
 */

/** Dwie strony meczu w kolejności wyświetlania: gospodarz, potem gość. */
export type ParaMeczu = {
  gospodarz: string;
  gosc: string;
};

/** Gdy drużyna nie ma jeszcze nazwy (świeże konto) — nie chcemy pustego wiersza. */
export const NASZA_DRUZYNA_ZAPASOWA = 'Nasza drużyna';

/** Mecz bez wpisanego przeciwnika nadal musi mieć drugą stronę. */
export const PRZECIWNIK_ZAPASOWY = 'Nieznany przeciwnik';

/**
 * Ustala kolejność stron meczu.
 *
 * `is_home` jest `NULL` dla wydarzeń zapisanych przed wprowadzeniem pola —
 * traktujemy je jak mecz u siebie, tak samo jak reszta aplikacji
 * (`mecz.is_home ?? true`).
 */
export function paraMeczu({
  naszaNazwa,
  przeciwnik,
  isHome,
}: {
  naszaNazwa: string | null | undefined;
  przeciwnik: string | null | undefined;
  isHome: boolean | null | undefined;
}): ParaMeczu {
  const nasza = naszaNazwa?.trim() || NASZA_DRUZYNA_ZAPASOWA;
  const rywal = przeciwnik?.trim() || PRZECIWNIK_ZAPASOWY;
  const uSiebie = isHome ?? true;

  return uSiebie
    ? { gospodarz: nasza, gosc: rywal }
    : { gospodarz: rywal, gosc: nasza };
}

/** „KS Wielopole 2014 vs Piast Gliwice” — jeden napis do `aria-label`/testów. */
export function opisPary(para: ParaMeczu): string {
  return `${para.gospodarz} vs ${para.gosc}`;
}
