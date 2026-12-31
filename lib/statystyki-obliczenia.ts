/**
 * Silnik statystyk obecności (czysta logika, bez Reacta i Supabase).
 *
 * Jedno źródło prawdy dla ekranu `/statystyki`, podglądu/wydruku A4 i CSV:
 *  • frekwencja liczy się WYŁĄCZNIE z tabeli `obecnosc` połączonej z odbytymi
 *    wydarzeniami z `treningi` (`data <= dzisiaj`), nigdy z `deklaracje_obecnosci`,
 *  • statusy przechodzą przez `naStatusObecnosci` (spozniony → obecny,
 *    usprawiedliwiony → nieobecny),
 *  • brak wpisu nie jest nieobecnością — nieodhaczone zajęcia nie zaniżają
 *    procentu, tylko trafiają na listę „Nieuzupełnione listy obecności”,
 *  • kolejność rankingu jest deterministyczna (procent malejąco, potem liczba
 *    obecności, potem nazwisko i imię po polsku), więc TOP 3 nie „pływa”
 *    między odświeżeniami.
 */

import { formatShort } from './dates';
import { naStatusObecnosci } from './statusy-obecnosci';
import { TYPY_MECZOWE, czyTypZajecPasuje, type FiltrTypu } from './statystyki-filtr';
import { KWARTALY, graniceKwartalu, type Kwartal, type SlupekOkresu } from './statystyki-okres';

export type DruzynaStat = {
  id: string;
  nazwa: string;
  rocznik?: number | null;
  kolor?: string | null;
  logoUrl?: string | null;
  trener?: string | null;
};

export type ZawodnikStat = {
  id: number;
  imie: string;
  nazwisko: string;
  druzyna_id: string;
};

export type WydarzenieStat = {
  id: number;
  druzyna_id: string;
  data: string;
  godzina?: string | null;
  typ: string;
};

export type WpisStat = {
  trening_id: number;
  zawodnik_id: number;
  status: string;
};

export type BrakListy = {
  id: number;
  druzynaId: string;
  druzynaNazwa: string;
  trener: string | null;
  data: string;
  godzina: string;
  typ: string;
};

export type WierszRankingu = {
  id: number;
  imie: string;
  nazwisko: string;
  druzynaId: string | null;
  druzynaNazwa: string | null;
  /** Liczba wpisów w `obecnosc` w okresie (mianownik frekwencji). */
  wpisy: number;
  obecnosci: number;
  /** Procent z zaokrągleniem do liczby całkowitej (0–100). */
  procent: number;
  /** Ile zajęć z uzupełnioną listą nie ma wpisu tego zawodnika. */
  brakuje: number;
  /** Procent w kolejnych miesiącach kwartału (albo `null` przy braku wpisów). */
  miesiace: (number | null)[] | null;
};

export type MiejsceTop3 = 1 | 2 | 3;

export type WpisTop3 = WierszRankingu & { miejsce: MiejsceTop3; medal: string };

export const MEDALE_TOP3: Record<MiejsceTop3, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

export type StatystykiZakresu = {
  druzynaIds: string[];
  odbytych: number;
  treningi: number;
  motoryczne: number;
  mecze: number;
  wpisy: number;
  obecni: number;
  nieobecni: number;
  procent: number | null;
  listyUzupelnione: number;
  listyZalegle: BrakListy[];
  ranking: WierszRankingu[];
  top3: WpisTop3[];
  ponizej70: number;
  kontaRodzicow: { zawodnikow: number; zKontem: number; procent: number };
};

/** Procent frekwencji zaokrąglony do liczby całkowitej (bez dzielenia przez 0). */
export function procentFrekwencji(obecni: number, wpisy: number): number | null {
  if (wpisy <= 0) return null;
  return Math.round((100 * obecni) / wpisy);
}

function procentZK(obecni: number, wpisy: number): number {
  return Math.round((100 * obecni) / wpisy);
}

/**
 * Deterministiczna kolejność rankingu i TOP 3:
 *  1. procent malejąco,
 *  2. liczba obecności malejąco,
 *  3. alfabetycznie po nazwisku, potem imieniu (`localeCompare('pl')`),
 *  4. na końcu `id` — ostatnia deska ratunku, gdy wszystko inne jest równe.
 */
export function porownajDoRankingu(a: WierszRankingu, b: WierszRankingu): number {
  return (
    b.procent - a.procent ||
    b.obecnosci - a.obecnosci ||
    a.nazwisko.localeCompare(b.nazwisko, 'pl') ||
    a.imie.localeCompare(b.imie, 'pl') ||
    a.id - b.id
  );
}

/**
 * TOP 3 zawodników z najlepszą frekwencją. Bierzemy wyłącznie zawodników,
 * którzy mają co najmniej 1 wpis obecności w okresie (`wpisy > 0`) — ktoś bez
 * wpisów nie może „wygrać” rankingu z zerem w mianowniku.
 */
export function wybierzTop3(ranking: readonly WierszRankingu[], limit = 3): WpisTop3[] {
  return [...ranking]
    .filter((r) => r.wpisy > 0)
    .sort(porownajDoRankingu)
    .slice(0, limit)
    .map((r, indeks) => {
      const miejsce = (indeks + 1) as MiejsceTop3;
      return { ...r, miejsce, medal: MEDALE_TOP3[miejsce] };
    });
}

/** Wydarzenia odbyte w zakresie (drużyna, data, typ) — wspólny filtr dla całego modułu. */
export function wydarzeniaZakresu({
  wydarzenia,
  druzynaIds,
  od,
  doDnia,
  dzis,
  filtrTypu,
}: {
  wydarzenia: readonly WydarzenieStat[];
  druzynaIds: readonly string[];
  od: string;
  doDnia: string;
  dzis: string;
  filtrTypu: FiltrTypu;
}): WydarzenieStat[] {
  const scope = new Set(druzynaIds);
  const gorna = doDnia < dzis ? doDnia : dzis;
  return wydarzenia.filter(
    (w) =>
      scope.has(w.druzyna_id) &&
      w.data >= od &&
      w.data <= gorna &&
      czyTypZajecPasuje(w.typ, filtrTypu),
  );
}

/**
 * Wszystkie liczby dla jednego zakresu drużyn (1 drużyna = widok trenera,
 * wiele drużyn = „Cały klub” kierownika). Funkcja jest czysta i nie zna
 * Supabase — dane wchodzą w argumentach, co pozwala przetestować każdą regułę
 * (normalizacja statusów, brak wpisów, remisy TOP 3) bez bazy.
 */
export function obliczStatystykiZakresu({
  druzyny,
  zawodnicy,
  wydarzenia,
  obecnosci,
  zawodnicyZKontem = [],
  od,
  doDnia,
  dzis,
  filtrTypu,
  miesiaceKwartalu = null,
}: {
  druzyny: readonly DruzynaStat[];
  zawodnicy: readonly ZawodnikStat[];
  wydarzenia: readonly WydarzenieStat[];
  obecnosci: readonly WpisStat[];
  zawodnicyZKontem?: readonly number[];
  od: string;
  doDnia: string;
  dzis: string;
  filtrTypu: FiltrTypu;
  /** Trzy miesiące kwartału (`YYYY-MM`) — kolumny rozbicia rankingu. */
  miesiaceKwartalu?: readonly string[] | null;
}): StatystykiZakresu {
  const druzynyIds = druzyny.map((d) => d.id);
  const druzynyMap = new Map(druzyny.map((d) => [d.id, d]));
  const scope = new Set(druzynyIds);

  const wydarzeniaZ = wydarzeniaZakresu({
    wydarzenia,
    druzynaIds: druzynyIds,
    od,
    doDnia,
    dzis,
    filtrTypu,
  });
  const wydarzeniaMap = new Map(wydarzeniaZ.map((w) => [w.id, w]));

  type Akumulator = {
    wpisy: number;
    obecni: number;
    miesiace: Map<string, { wpisy: number; obecni: number }>;
  };
  const perZawodnik = new Map<number, Akumulator>();
  const wydarzeniaZWpisami = new Set<number>();
  let wpisy = 0;
  let obecni = 0;
  let nieobecni = 0;

  for (const wpis of obecnosci) {
    const wydarzenie = wydarzeniaMap.get(wpis.trening_id);
    if (!wydarzenie) continue;

    wydarzeniaZWpisami.add(wydarzenie.id);
    wpisy += 1;
    const status = naStatusObecnosci(wpis.status);
    if (status === 'obecny') obecni += 1;
    else if (status === 'nieobecny') nieobecni += 1;

    const akumulator = perZawodnik.get(wpis.zawodnik_id) ?? {
      wpisy: 0,
      obecni: 0,
      miesiace: new Map(),
    };
    akumulator.wpisy += 1;
    if (status === 'obecny') akumulator.obecni += 1;

    const kluczMiesiaca = wydarzenie.data.slice(0, 7);
    const wMiesiacu = akumulator.miesiace.get(kluczMiesiaca) ?? { wpisy: 0, obecni: 0 };
    wMiesiacu.wpisy += 1;
    if (status === 'obecny') wMiesiacu.obecni += 1;
    akumulator.miesiace.set(kluczMiesiaca, wMiesiacu);

    perZawodnik.set(wpis.zawodnik_id, akumulator);
  }

  const listyZalegle: BrakListy[] = wydarzeniaZ
    .filter((w) => w.data < dzis && !wydarzeniaZWpisami.has(w.id))
    .map((w) => {
      const druzyna = druzynyMap.get(w.druzyna_id);
      return {
        id: w.id,
        druzynaId: w.druzyna_id,
        druzynaNazwa: druzyna?.nazwa ?? '',
        trener: druzyna?.trener ?? null,
        data: w.data,
        godzina: w.godzina ?? '',
        typ: w.typ,
      };
    })
    .sort(
      (a, b) =>
        a.data.localeCompare(b.data) ||
        a.godzina.localeCompare(b.godzina) ||
        a.druzynaNazwa.localeCompare(b.druzynaNazwa, 'pl'),
    );

  const ranking: WierszRankingu[] = [];
  for (const zawodnik of zawodnicy) {
    if (!scope.has(zawodnik.druzyna_id)) continue;
    const akumulator = perZawodnik.get(zawodnik.id);
    if (!akumulator || akumulator.wpisy === 0) continue;

    const druzyna = druzynyMap.get(zawodnik.druzyna_id);
    ranking.push({
      id: zawodnik.id,
      imie: zawodnik.imie,
      nazwisko: zawodnik.nazwisko,
      druzynaId: zawodnik.druzyna_id,
      druzynaNazwa: druzyna?.nazwa ?? null,
      wpisy: akumulator.wpisy,
      obecnosci: akumulator.obecni,
      procent: procentZK(akumulator.obecni, akumulator.wpisy),
      brakuje: Math.max(0, wydarzeniaZWpisami.size - akumulator.wpisy),
      miesiace: miesiaceKwartalu
        ? miesiaceKwartalu.map((iso) => {
            const wMiesiacu = akumulator.miesiace.get(iso);
            return wMiesiacu && wMiesiacu.wpisy > 0
              ? procentZK(wMiesiacu.obecni, wMiesiacu.wpisy)
              : null;
          })
        : null,
    });
  }
  ranking.sort(porownajDoRankingu);

  const zawodnicyZakresu = zawodnicy.filter((z) => scope.has(z.druzyna_id));
  const kontaSet = new Set(zawodnicyZKontem);
  const zKontem = zawodnicyZakresu.filter((z) => kontaSet.has(z.id)).length;

  return {
    druzynaIds: druzynyIds,
    odbytych: wydarzeniaZ.length,
    treningi: wydarzeniaZ.filter((w) => w.typ === 'trening').length,
    motoryczne: wydarzeniaZ.filter((w) => w.typ === 'trening_motoryczny').length,
    mecze: wydarzeniaZ.filter((w) => (TYPY_MECZOWE as readonly string[]).includes(w.typ)).length,
    wpisy,
    obecni,
    nieobecni,
    procent: procentFrekwencji(obecni, wpisy),
    listyUzupelnione: wydarzeniaZWpisami.size,
    listyZalegle,
    ranking,
    top3: wybierzTop3(ranking),
    ponizej70: ranking.filter((r) => r.procent < 70).length,
    kontaRodzicow: {
      zawodnikow: zawodnicyZakresu.length,
      zKontem,
      procent:
        zawodnicyZakresu.length > 0 ? Math.round((100 * zKontem) / zawodnicyZakresu.length) : 0,
    },
  };
}

export type PozycjaPorownaniaKwartalow = {
  kwartal: Kwartal;
  rzymski: string;
  od: string;
  do: string;
  liczbaZajec: number;
  wpisy: number;
  obecni: number;
  procent: number | null;
  lider: { id: number; imie: string; nazwisko: string; procent: number; obecnosci: number } | null;
  /** Najlepszy kwartał roku (najwyższa średnia frekwencja). */
  najlepszy: boolean;
  /** Czy kwartał jeszcze trwa (górna granica przycięta do dzisiaj). */
  trwa: boolean;
};

/**
 * Tabela porównawcza kwartałów I–IV wybranego roku (modal „Porównaj kwartały”):
 * liczba odbytych zajęć, średnia frekwencja z oznaczeniem najlepszego kwartału
 * oraz lider frekwencji w kwartale.
 */
export function porownajKwartaly({
  rok,
  druzyny,
  zawodnicy,
  wydarzenia,
  obecnosci,
  dzis,
  filtrTypu,
}: {
  rok: number;
  druzyny: readonly DruzynaStat[];
  zawodnicy: readonly ZawodnikStat[];
  wydarzenia: readonly WydarzenieStat[];
  obecnosci: readonly WpisStat[];
  dzis: string;
  filtrTypu: FiltrTypu;
}): PozycjaPorownaniaKwartalow[] {
  const pozycje = KWARTALY.map((opis) => {
    const granice = graniceKwartalu(rok, opis.nr);
    const statystyki = obliczStatystykiZakresu({
      druzyny,
      zawodnicy,
      wydarzenia,
      obecnosci,
      od: granice.od,
      doDnia: granice.do,
      dzis,
      filtrTypu,
    });
    const lider = statystyki.top3[0] ?? null;
    return {
      kwartal: opis.nr,
      rzymski: opis.rzymski,
      od: granice.od,
      do: granice.do < dzis ? granice.do : dzis,
      liczbaZajec: statystyki.odbytych,
      wpisy: statystyki.wpisy,
      obecni: statystyki.obecni,
      procent: statystyki.procent,
      lider: lider
        ? {
            id: lider.id,
            imie: lider.imie,
            nazwisko: lider.nazwisko,
            procent: lider.procent,
            obecnosci: lider.obecnosci,
          }
        : null,
      najlepszy: false,
      trwa: granice.do > dzis,
    };
  });

  let najlepszyIndeks = -1;
  let najlepszaWartosc = -1;
  pozycje.forEach((pozycja, indeks) => {
    if (pozycja.procent !== null && pozycja.procent > najlepszaWartosc) {
      najlepszaWartosc = pozycja.procent;
      najlepszyIndeks = indeks;
    }
  });
  if (najlepszyIndeks >= 0) pozycje[najlepszyIndeks].najlepszy = true;

  return pozycje;
}

export type SlupekDanych = {
  iso: string;
  label: string;
  procent: number | null;
  zajecia: number;
};

/**
 * Dane wykresu trendu: dla każdego słupka (miesiąc albo kwartał) procent
 * frekwencji z odbytych zajęć w jego granicach, przyciętych do dzisiaj.
 */
export function obliczSlupki({
  slupki,
  druzyny,
  zawodnicy,
  wydarzenia,
  obecnosci,
  dzis,
  filtrTypu,
}: {
  slupki: readonly SlupekOkresu[];
  druzyny: readonly DruzynaStat[];
  zawodnicy: readonly ZawodnikStat[];
  wydarzenia: readonly WydarzenieStat[];
  obecnosci: readonly WpisStat[];
  dzis: string;
  filtrTypu: FiltrTypu;
}): SlupekDanych[] {
  return slupki.map((slupek) => {
    const statystyki = obliczStatystykiZakresu({
      druzyny,
      zawodnicy,
      wydarzenia,
      obecnosci,
      od: slupek.od,
      doDnia: slupek.do,
      dzis,
      filtrTypu,
    });
    return {
      iso: slupek.iso,
      label: slupek.label,
      procent: statystyki.procent,
      zajecia: statystyki.odbytych,
    };
  });
}

export type MacierzObecnosci = {
  /** `macierz` = kolumny z datami zajęć, `podsumowanie` = tabela zbiorcza. */
  tryb: 'macierz' | 'podsumowanie';
  naglowki: string[];
  wiersze: (string | number | null)[][];
  kolumnyNumeryczne: number[];
  liczbaZajec: number;
};

/**
 * Tabela obecności na jedno zajęcie dla raportu PDF w trybie Miesiąc / 30 dni.
 * Do 14 zajęć rysujemy macierz ✓ / ✗ (nieodhaczone = „–”), a przy większej
 * liczbie kolumn przechodzimy na czytelną tabelę podsumowującą — inaczej
 * tabela wychodziłaby poza margines A4.
 */
export function zbudujMacierzObecnosci({
  wydarzenia,
  obecnosci,
  ranking,
  limitKolumn = 14,
}: {
  wydarzenia: readonly WydarzenieStat[];
  obecnosci: readonly WpisStat[];
  ranking: readonly WierszRankingu[];
  limitKolumn?: number;
}): MacierzObecnosci {
  const posortowane = [...wydarzenia].sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      (a.godzina ?? '').localeCompare(b.godzina ?? '') ||
      a.id - b.id,
  );

  const statusy = new Map<string, 'obecny' | 'nieobecny'>();
  const dozwolone = new Set(posortowane.map((w) => w.id));
  for (const wpis of obecnosci) {
    if (!dozwolone.has(wpis.trening_id)) continue;
    const status = naStatusObecnosci(wpis.status);
    if (!status) continue;
    statusy.set(`${wpis.trening_id}:${wpis.zawodnik_id}`, status);
  }

  if (posortowane.length > limitKolumn || posortowane.length === 0) {
    return {
      tryb: 'podsumowanie',
      naglowki: ['Lp.', 'Zawodnik', 'Obecny', 'Nieobecny', 'Razem', 'Frekwencja %'],
      wiersze: ranking.map((r, indeks) => [
        indeks + 1,
        `${r.imie} ${r.nazwisko}`,
        r.obecnosci,
        r.wpisy - r.obecnosci,
        r.wpisy,
        `${r.procent}%`,
      ]),
      kolumnyNumeryczne: [0, 2, 3, 4],
      liczbaZajec: posortowane.length,
    };
  }

  return {
    tryb: 'macierz',
    naglowki: [
      'Lp.',
      'Zawodnik',
      ...posortowane.map((w) => formatShort(w.data)),
      'Frekwencja %',
    ],
    wiersze: ranking.map((r, indeks) => [
      indeks + 1,
      `${r.imie} ${r.nazwisko}`,
      ...posortowane.map((w) => {
        const status = statusy.get(`${w.id}:${r.id}`);
        if (status === 'obecny') return '✓';
        if (status === 'nieobecny') return '✗';
        return '–';
      }),
      `${r.procent}%`,
    ]),
    kolumnyNumeryczne: [0],
    liczbaZajec: posortowane.length,
  };
}

export type WierszDruzyny = {
  id: string;
  nazwa: string;
  rocznik: number | null;
  kolor: string | null;
  logoUrl: string | null;
  trener: string | null;
  liczebnosc: number;
  zajecia: number;
  listyUzupelnione: number;
  listyZalegle: number;
  kompletność: number | null;
  wpisy: number;
  obecni: number;
  procent: number | null;
  lider: { id: number; imie: string; nazwisko: string; procent: number; obecnosci: number } | null;
};

/** Tabela „Ranking drużyn i praca trenerów” — wiersz na każdą drużynę w klubie. */
export function obliczWierszeDruzyn({
  druzyny,
  zawodnicy,
  wydarzenia,
  obecnosci,
  od,
  doDnia,
  dzis,
  filtrTypu,
}: {
  druzyny: readonly DruzynaStat[];
  zawodnicy: readonly ZawodnikStat[];
  wydarzenia: readonly WydarzenieStat[];
  obecnosci: readonly WpisStat[];
  od: string;
  doDnia: string;
  dzis: string;
  filtrTypu: FiltrTypu;
}): WierszDruzyny[] {
  const wiersze = druzyny.map((druzyna) => {
    const statystyki = obliczStatystykiZakresu({
      druzyny: [druzyna],
      zawodnicy,
      wydarzenia,
      obecnosci,
      od,
      doDnia,
      dzis,
      filtrTypu,
    });
    const lider = statystyki.top3[0] ?? null;
    const kompletność =
      statystyki.odbytych > 0
        ? Math.round((100 * statystyki.listyUzupelnione) / statystyki.odbytych)
        : null;
    return {
      id: druzyna.id,
      nazwa: druzyna.nazwa,
      rocznik: druzyna.rocznik ?? null,
      kolor: druzyna.kolor ?? null,
      logoUrl: druzyna.logoUrl ?? null,
      trener: druzyna.trener ?? null,
      liczebnosc: zawodnicy.filter((z) => z.druzyna_id === druzyna.id).length,
      zajecia: statystyki.odbytych,
      listyUzupelnione: statystyki.listyUzupelnione,
      listyZalegle: statystyki.listyZalegle.length,
      kompletność,
      wpisy: statystyki.wpisy,
      obecni: statystyki.obecni,
      procent: statystyki.procent,
      lider: lider
        ? {
            id: lider.id,
            imie: lider.imie,
            nazwisko: lider.nazwisko,
            procent: lider.procent,
            obecnosci: lider.obecnosci,
          }
        : null,
    };
  });

  return wiersze.sort(
    (a, b) =>
      (b.procent ?? -1) - (a.procent ?? -1) || a.nazwa.localeCompare(b.nazwa, 'pl'),
  );
}
