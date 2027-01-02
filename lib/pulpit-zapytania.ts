/**
 * Scalenie zapytań Pulpitu trenera w JEDNO wywołanie RPC + lokalny podział wyniku.
 *
 * Pomiar produkcji (Vercel `Function Invocations`, `GET /dashboard`): jedno
 * wejście na Pulpit wywoływało RPC `get_treningi_z_frekwencja` CZTERY razy
 * (4 × 210–370 ms), bo każde okno dat było osobnym zapytaniem:
 *
 *  1. okno widoku (desktop: 7 dni wokół `?w=`, mobile: „dziś + 4 dni”),
 *  2. „Nadchodzące” (dzień po widoku + 120 dni),
 *  3. lista „do sprawdzenia” (30 dni wstecz do końca miesiąca),
 *  4. frekwencja miesiąca AKTYWNEJ drużyny (1. dzień miesiąca → koniec miesiąca).
 *
 * Sygnatura RPC (`p_druzyna_ids uuid[], p_od date, p_do date`) pozwala na jedno
 * wywołanie: okna są tylko różnymi wycinkami tej samej listy treningów, więc
 * bierzemy ich SUMĘ (jeden zakres `od..do`) i dzielimy wynik w TypeScript.
 * RPC nie zwraca `druzyna_id`, dlatego wycinek „miesiąc aktywnej drużyny”
 * filtrujemy po mapie `id → drużyna_id` (zapytanie `treningi` idzie tym samym,
 * scalonym zakresem — patrz `scalonyZakres`).
 *
 * Ten plik jest czystą logiką (bez Supabase i bez Reacta), żeby dała się
 * przetestować jednostkowo — `lib/pulpit-zapytania.test.ts`.
 */

/** Wszystkie zakresy dat, których potrzebuje Pulpit (ISO `YYYY-MM-DD`). */
export type ZakresyPulpitu = {
  /** Okno widoczne na ekranie (desktop: 7 dni, mobile: „dziś + 4 dni”). */
  odWidoku: string;
  doWidoku: string;
  /** Lista „do sprawdzenia”: 30 dni wstecz do końca bieżącego miesiąca. */
  odPrzypomnien: string;
  doPrzypomnien: string;
  /** Bieżący miesiąc — kafelek frekwencji aktywnej drużyny. */
  odMiesiaca: string;
  doMiesiaca: string;
  /** Ostatni dzień okna „Nadchodzące” (zaczyna się dzień po `doWidoku`). */
  doNadchodzacych: string;
};

/** Wcześniejsza z dat ISO (format `YYYY-MM-DD` sortuje się leksykograficznie). */
function minimum(daty: readonly string[]): string {
  return daty.reduce((najnizsza, data) => (data < najnizsza ? data : najnizsza));
}

/** Późniejsza z dat ISO. */
function maksimum(daty: readonly string[]): string {
  return daty.reduce((najwyzsza, data) => (data > najwyzsza ? data : najwyzsza));
}

/**
 * Jeden zakres RPC obejmujący wszystkie okna Pulpitu.
 *
 * Dzięki temu `get_treningi_z_frekwencja` idzie raz, a nie cztery razy —
 * zapytanie `treningi` (mapa `id → drużyna_id`) musi użyć DOKŁADNIE tego
 * samego zakresu, żeby wycinek miesiąca miał kompletną mapę drużyn.
 */
export function scalonyZakres(zakresy: ZakresyPulpitu): { od: string; do: string } {
  return {
    od: minimum([zakresy.odWidoku, zakresy.odPrzypomnien, zakresy.odMiesiaca]),
    do: maksimum([
      zakresy.doWidoku,
      zakresy.doPrzypomnien,
      zakresy.doMiesiaca,
      zakresy.doNadchodzacych,
    ]),
  };
}

/** Wynik podziału jednej listy treningów na cztery wycinki Pulpitu. */
export type PodzialTreningow<T> = {
  /** Wydarzenia widoczne w oknie (desktop: 7 dni, mobile: 5 dni). */
  naTydzien: T[];
  /** Wydarzenia po oknie widoku (przed `slice(0, 5)` w `page.tsx`). */
  nadchodzace: T[];
  /** Wydarzenia z okna „do sprawdzenia” (frekwencja do uzupełnienia). */
  wOkresie: T[];
  /**
   * Wydarzenia miesiąca AKTYWNEJ drużyny, które się odbyły (kafelek
   * frekwencji) — bez odwołanych.
   */
  naMiesiac: T[];
};

/**
 * Dzieli wynik scalonego RPC na wycinki, które wcześniej zwracały osobne
 * wywołania. Kolejność wierszy z RPC (`data, godzina`) zostaje nietknięta.
 *
 * „Nadchodzące” zaczynają się dzień PO ostatnim dniu widoku (tak samo jak
 * poprzednie `p_od: doWidoku + 1`), a „miesiąc” liczy wyłącznie wydarzenia
 * aktywnej drużyny, które się odbyły — bez tego kafelek frekwencji sumowałby
 * wszystkie drużyny trenera (poprzednie wywołanie szło z
 * `p_druzyna_ids: [druzynaId]`), a odwołane zajęcia zaniżałyby frekwencję.
 */
export function podzielTreningi<
  T extends { id: number; data: string; odwolany?: boolean | null },
>(
  wiersze: readonly T[],
  zakresy: ZakresyPulpitu,
  druzynaId: string,
  druzynaWydarzenia: ReadonlyMap<number, string | null>,
): PodzialTreningow<T> {
  const naTydzien: T[] = [];
  const nadchodzace: T[] = [];
  const wOkresie: T[] = [];
  const naMiesiac: T[] = [];

  for (const wiersz of wiersze) {
    const { data } = wiersz;

    if (data >= zakresy.odWidoku && data <= zakresy.doWidoku) {
      naTydzien.push(wiersz);
    }
    if (data > zakresy.doWidoku && data <= zakresy.doNadchodzacych) {
      nadchodzace.push(wiersz);
    }
    if (data >= zakresy.odPrzypomnien && data <= zakresy.doPrzypomnien) {
      wOkresie.push(wiersz);
    }
    if (
      // Odwołane zajęcia się nie odbyły — nie mogą zaniżać frekwencji miesiąca
      // (kafelek sumuje `obecni`/`nieobecni` z tych wierszy). W siatce tygodnia
      // i na liście „do sprawdzenia” wiersz zostaje, bo tam niesie plakietkę
      // ODWOŁANE i informację, że zajęcia się nie odbyły.
      !wiersz.odwolany &&
      data >= zakresy.odMiesiaca &&
      data <= zakresy.doMiesiaca &&
      druzynaWydarzenia.get(wiersz.id) === druzynaId
    ) {
      naMiesiac.push(wiersz);
    }
  }

  return { naTydzien, nadchodzace, wOkresie, naMiesiac };
}
