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

/**
 * Mecz bez wpisanego przeciwnika nadal musi mieć drugą stronę.
 *
 * Wcześniej stało tu „Nieznany przeciwnik”, ale na karcie telefonu ucinało się
 * do „Nieznany…”. Teraz to pełne, wyciszone zaproszenie do uzupełnienia danych
 * — czyta się je w `aria-label` karty i w wierszu przeciwnika.
 */
export const PRZECIWNIK_ZAPASOWY = 'Rywal do uzupełnienia';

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

/** Rezultat meczu czytany z perspektywy naszej drużyny, a nie gospodarza. */
export type RezultatMeczu = 'wygrana' | 'remis' | 'porazka';

/** Wynik rozłożony na „nasze” i „stracili” gole + rezultat. */
export type WynikDlaNas = {
  /** Gole strzelone przez naszą drużynę. */
  nasze: number;
  /** Gole stracone (czyli dorobek przeciwnika). */
  stracili: number;
  rezultat: RezultatMeczu;
};

/**
 * Przelicza `wynik_gospodarzy : wynik_gosci` na wynik naszej drużyny.
 *
 * Baza trzyma wynik w kolejności gospodarz–gość, więc na wyjeździe nasze gole
 * siedzą w drugiej kolumnie. Wcześniej lista sezonu porównywała wprost
 * gospodarzy z gośćmi i wygrany wyjazd 1:3 (Legia — KS Wielopole) kolorowała
 * na czerwono, bo „1 < 3”. Kolor ma mówić o naszej drużynie, nie o gospodarzu.
 *
 * Zwraca `null`, gdy którykolwiek wynik nie został wpisany — wtedy nie ma
 * czego kolorować (przycisk zostaje neutralny: „Wpisz wynik”).
 */
export function wynikDlaNas({
  isHome,
  wynikGospodarzy,
  wynikGosci,
}: {
  isHome: boolean | null | undefined;
  wynikGospodarzy: number | null | undefined;
  wynikGosci: number | null | undefined;
}): WynikDlaNas | null {
  if (wynikGospodarzy === null || wynikGospodarzy === undefined) return null;
  if (wynikGosci === null || wynikGosci === undefined) return null;

  const uSiebie = isHome ?? true;
  const nasze = uSiebie ? wynikGospodarzy : wynikGosci;
  const stracili = uSiebie ? wynikGosci : wynikGospodarzy;

  let rezultat: RezultatMeczu;
  if (nasze > stracili) rezultat = 'wygrana';
  else if (nasze < stracili) rezultat = 'porazka';
  else rezultat = 'remis';

  return { nasze, stracili, rezultat };
}

/** „zwycięstwo” / „remis” / „porażka” — do `aria-label` przycisku z wynikiem. */
export function opisRezultatu(rezultat: RezultatMeczu): string {
  if (rezultat === 'wygrana') return 'zwycięstwo';
  if (rezultat === 'porazka') return 'porażka';
  return 'remis';
}

/** W polu wyniku mieszczą się maksymalnie dwie cyfry (0–99). */
export const MAX_CYFR_W_WYNIKU = 2;

/**
 * Czyści wpis w polu wyniku: tylko cyfry, bez wiodących zer, maks. 2 znaki.
 *
 * `maxLength` nie działa na `input[type=number]`, dlatego pole jest tekstowe
 * z `inputMode="numeric"`, a wartość przechodzi przez tę funkcję. Dzięki temu
 * wpisanie „123” daje „12”, a „07” — „7”.
 */
export function normalizujWynik(wartosc: string): string {
  const cyfry = wartosc.replace(/\D/g, '');
  const bezWiodacychZer = cyfry.replace(/^0+(?=\d)/, '');
  return bezWiodacychZer.slice(0, MAX_CYFR_W_WYNIKU);
}
