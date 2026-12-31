/**
 * Treść raportów PDF (A4) dla `/statystyki/druk` — czyste dane, bez JSX.
 *
 * Dzięki temu układ tabel (tryb Kwartał / Miesiąc / 30 dni / Cały rok),
 * blok wyróżnionych TOP 3 i podpisy są testowalne w Vitest, a strona wydruku
 * tylko renderuje gotową strukturę. Nagłówki raportów są neutralne:
 * „Raport obecności drużyny” / „Zbiorczy raport obecności klubu”.
 */

import { etykietaFiltruTypu, type FiltrTypu } from './statystyki-filtr';
import type {
  MacierzObecnosci,
  StatystykiZakresu,
  WierszDruzyny,
  WpisTop3,
} from './statystyki-obliczenia';
import type { Okres } from './statystyki-okres';

export type TabelaPdf = {
  naglowki: string[];
  wiersze: (string | number | null)[][];
  kolumnyNumeryczne: number[];
};

export type RaportDruzynyPdf = {
  rodzaj: 'druzyna';
  tytul: 'Raport obecności drużyny';
  nazwa: string;
  trener: string | null;
  okres: string;
  stanNa: string | null;
  filtrTypu: string;
  tabela: TabelaPdf;
  uwagaTabeli: string | null;
  wyroznieni: WpisTop3[];
  podsumowanie: {
    odbytych: number;
    brakiWpisow: number;
    procent: number | null;
    wpisy: number;
  };
  podpisy: [string, string];
};

export type LiderRocznika = {
  druzynaId: string;
  druzynaNazwa: string;
  id: number;
  imie: string;
  nazwisko: string;
  procent: number;
  obecnosci: number;
};

export type RaportKlubuPdf = {
  rodzaj: 'klub';
  tytul: 'Zbiorczy raport obecności klubu';
  nazwa: string;
  opisZakresu: string;
  kierownik: string | null;
  okres: string;
  stanNa: string | null;
  filtrTypu: string;
  kpi: {
    odbytych: number;
    procent: number | null;
    zalegleListy: number;
    kontaRodzicow: { zawodnikow: number; zKontem: number; procent: number };
  };
  tabelaDruzyn: TabelaPdf;
  tabelaTrenerow: TabelaPdf;
  wyroznieniKlub: WpisTop3[];
  liderzyRocznikow: LiderRocznika[];
  podpisy: [string, string];
};

function nazwaZawodnika(wiersz: { imie: string; nazwisko: string }): string {
  return `${wiersz.imie} ${wiersz.nazwisko}`.trim();
}

function procentTekst(wartosc: number | null): string {
  return wartosc === null ? '—' : `${wartosc}%`;
}

/**
 * Raport jednej drużyny (trener albo kierownik na 1 drużynie):
 *  • Kwartał — pionowa tabela z trzema miesiącami kwartału,
 *  • Miesiąc / 30 dni — macierz dat (do 14 zajęć) albo tabela podsumowująca,
 *  • Cały rok — tabela Obecny / Nieobecny / Razem / Frekwencja %.
 */
export function zbudujRaportDruzynyPdf({
  nazwaDruzyny,
  trener,
  okres,
  filtrTypu,
  statystyki,
  miesiaceKwartalu = null,
  macierz = null,
}: {
  nazwaDruzyny: string;
  trener: string | null;
  okres: Okres;
  filtrTypu: FiltrTypu;
  statystyki: StatystykiZakresu;
  miesiaceKwartalu?: readonly { iso: string; nazwa: string }[] | null;
  macierz?: MacierzObecnosci | null;
}): RaportDruzynyPdf {
  let tabela: TabelaPdf;
  let uwagaTabeli: string | null = null;

  if (okres.tryb === 'kwartal' && miesiaceKwartalu && miesiaceKwartalu.length > 0) {
    const liczbaMiesiecy = miesiaceKwartalu.length;
    tabela = {
      naglowki: [
        'Lp.',
        'Zawodnik',
        ...miesiaceKwartalu.map((m) => m.nazwa),
        'Razem',
        'Frekwencja %',
      ],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        ...(r.miesiace ?? miesiaceKwartalu.map(() => null)).map(procentTekst),
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2 + liczbaMiesiecy],
    };
  } else if (okres.tryb === 'rok') {
    tabela = {
      naglowki: ['Lp.', 'Zawodnik', 'Obecny', 'Nieobecny', 'Razem', 'Frekwencja %'],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        r.obecnosci,
        r.wpisy - r.obecnosci,
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2, 3, 4],
    };
  } else if (macierz) {
    tabela = {
      naglowki: macierz.naglowki,
      wiersze: macierz.wiersze,
      kolumnyNumeryczne: macierz.kolumnyNumeryczne,
    };
    if (macierz.tryb === 'podsumowanie' && macierz.liczbaZajec > 14) {
      uwagaTabeli = `Zajęć w okresie jest ${macierz.liczbaZajec} — zamiast macierzy dat tabela podsumowująca.`;
    }
  } else {
    tabela = {
      naglowki: ['Lp.', 'Zawodnik', 'Obecny', 'Nieobecny', 'Razem', 'Frekwencja %'],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        r.obecnosci,
        r.wpisy - r.obecnosci,
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2, 3, 4],
    };
  }

  return {
    rodzaj: 'druzyna',
    tytul: 'Raport obecności drużyny',
    nazwa: nazwaDruzyny,
    trener,
    okres: okres.pelnaEtykieta,
    stanNa: okres.stanNa,
    filtrTypu: etykietaFiltruTypu(filtrTypu),
    tabela,
    uwagaTabeli,
    wyroznieni: statystyki.top3,
    podsumowanie: {
      odbytych: statystyki.odbytych,
      brakiWpisow: statystyki.listyZalegle.length,
      procent: statystyki.procent,
      wpisy: statystyki.wpisy,
    },
    podpisy: ['Podpis Trenera', 'Podpis Kierownika Klubu'],
  };
}

/**
 * Zbiorczy raport klubu (kierownik, zakres „Cały klub”):
 * podsumowanie liczbowe, ranking drużyn, praca trenerów i kompletność list,
 * wyróżnieni zawodnicy (TOP 3 w klubie + liderzy roczników), podpisy.
 */
export function zbudujRaportKlubuPdf({
  nazwa,
  opisZakresu,
  kierownik,
  okres,
  filtrTypu,
  statystyki,
  wierszeDruzyn,
}: {
  nazwa: string;
  opisZakresu: string;
  kierownik: string | null;
  okres: Okres;
  filtrTypu: FiltrTypu;
  statystyki: StatystykiZakresu;
  wierszeDruzyn: readonly WierszDruzyny[];
}): RaportKlubuPdf {
  const tabelaDruzyn: TabelaPdf = {
    naglowki: ['Drużyna', 'Rocznik', 'Trener', 'Liczebność', 'Zajęcia', 'Frekwencja %'],
    wiersze: wierszeDruzyn.map((w) => [
      w.nazwa,
      w.rocznik ?? '—',
      w.trener ?? '—',
      w.liczebnosc,
      w.zajecia,
      procentTekst(w.procent),
    ]),
    kolumnyNumeryczne: [3, 4],
  };

  const tabelaTrenerow: TabelaPdf = {
    naglowki: [
      'Drużyna',
      'Trener',
      'Zajęcia',
      'Listy uzupełnione',
      'Listy zaległe',
      'Kompletność %',
    ],
    wiersze: wierszeDruzyn.map((w) => [
      w.nazwa,
      w.trener ?? '—',
      w.zajecia,
      w.listyUzupelnione,
      w.listyZalegle,
      procentTekst(w.kompletność),
    ]),
    kolumnyNumeryczne: [2, 3, 4],
  };

  const liderzyRocznikow: LiderRocznika[] = wierszeDruzyn
    .filter((w): w is WierszDruzyny & { lider: NonNullable<WierszDruzyny['lider']> } =>
      Boolean(w.lider),
    )
    .map((w) => ({
      druzynaId: w.id,
      druzynaNazwa: w.nazwa,
      id: w.lider.id,
      imie: w.lider.imie,
      nazwisko: w.lider.nazwisko,
      procent: w.lider.procent,
      obecnosci: w.lider.obecnosci,
    }));

  return {
    rodzaj: 'klub',
    tytul: 'Zbiorczy raport obecności klubu',
    nazwa,
    opisZakresu,
    kierownik,
    okres: okres.pelnaEtykieta,
    stanNa: okres.stanNa,
    filtrTypu: etykietaFiltruTypu(filtrTypu),
    kpi: {
      odbytych: statystyki.odbytych,
      procent: statystyki.procent,
      zalegleListy: statystyki.listyZalegle.length,
      kontaRodzicow: statystyki.kontaRodzicow,
    },
    tabelaDruzyn,
    tabelaTrenerow,
    wyroznieniKlub: statystyki.top3,
    liderzyRocznikow,
    podpisy: ['Podpis Trenera Koordynatora', 'Podpis Kierownika Klubu'],
  };
}