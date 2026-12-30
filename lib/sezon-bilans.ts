import { wynikDlaNas } from './sezon-para';

/**
 * Bilans sezonu z wpisanych wyników — zwycięstwa, remisy, porażki i bramki.
 *
 * Pierwsze pytanie po sezonie brzmi „ile wygraliśmy?”, a `/sezon` pokazywał
 * tylko listę meczów — trener musiał liczyć zwycięstwa w głowie (audyt 25.12,
 * F10 → R7). Liczymy z tych samych wierszy, które strona już pobiera, więc bez
 * migracji i bez nowego zapytania. Sparingi trzymamy osobno: bilans „6-0-0”
 * z samych sparingów wygląda jak sukces, a nie jest bilansem meczowym.
 */

/** Podsumowanie jednego typu spotkań (`mecz` albo `sparing`). */
export type BilansSezonu = {
  /** Rozegrane spotkania z wpisanym wynikiem (oba gole). */
  mecze: number;
  wygrane: number;
  remisy: number;
  porazki: number;
  /** Gole strzelone i stracone z perspektywy naszej drużyny. */
  bramkiZdobyte: number;
  bramkiStracone: number;
};

export const PUSTY_BILANS: BilansSezonu = {
  mecze: 0,
  wygrane: 0,
  remisy: 0,
  porazki: 0,
  bramkiZdobyte: 0,
  bramkiStracone: 0,
};

/** Minimalny kształt wiersza — pasuje do `MeczSezon` z `/sezon`. */
export type WierszBilansu = {
  typ: string;
  is_home: boolean | null;
  wynik_gospodarzy: number | null;
  wynik_gosci: number | null;
};

/**
 * Bilans spotkań jednego typu. Wynik czytamy z perspektywy naszej drużyny
 * (`wynikDlaNas()`), więc wyjazdowe 1:3 liczy się jako zwycięstwo 3:1.
 * Wiersze bez kompletu wyniku (i inne typy niż `typ`) są pomijane.
 */
export function bilansSezonu(
  wiersze: readonly WierszBilansu[],
  typ: 'mecz' | 'sparing'
): BilansSezonu {
  return wiersze.reduce<BilansSezonu>((bilans, wiersz) => {
    if (wiersz.typ !== typ) return bilans;
    const wynik = wynikDlaNas({
      isHome: wiersz.is_home,
      wynikGospodarzy: wiersz.wynik_gospodarzy,
      wynikGosci: wiersz.wynik_gosci,
    });
    if (!wynik) return bilans;
    return {
      mecze: bilans.mecze + 1,
      wygrane: bilans.wygrane + (wynik.rezultat === 'wygrana' ? 1 : 0),
      remisy: bilans.remisy + (wynik.rezultat === 'remis' ? 1 : 0),
      porazki: bilans.porazki + (wynik.rezultat === 'porazka' ? 1 : 0),
      bramkiZdobyte: bilans.bramkiZdobyte + wynik.nasze,
      bramkiStracone: bilans.bramkiStracone + wynik.stracili,
    };
  }, PUSTY_BILANS);
}

/**
 * Dorobek wszystkich spotkań sezonu — mecze i sparingi razem.
 *
 * Karta bilansu na `/sezon` jest zwarta (dwa wiersze): „BILANS · X meczów”
 * i jedna linia `W`/`R`/`P` + bramki. Wcześniej stały tam dwie osobne linie
 * (mecze, sparingi) z trzecim podpisem „Skuteczność XX%”, który zabierał
 * miejsce na telefonie i nic nie dodawał do liczb obok. `bilansSezonu()`
 * zostaje dla rozbicia na typy — tej funkcji używa ekran, gdy liczy całość.
 */
export function bilansLaczny(wiersze: readonly WierszBilansu[]): BilansSezonu {
  const mecze = bilansSezonu(wiersze, 'mecz');
  const sparingi = bilansSezonu(wiersze, 'sparing');

  return {
    mecze: mecze.mecze + sparingi.mecze,
    wygrane: mecze.wygrane + sparingi.wygrane,
    remisy: mecze.remisy + sparingi.remisy,
    porazki: mecze.porazki + sparingi.porazki,
    bramkiZdobyte: mecze.bramkiZdobyte + sparingi.bramkiZdobyte,
    bramkiStracone: mecze.bramkiStracone + sparingi.bramkiStracone,
  };
}
