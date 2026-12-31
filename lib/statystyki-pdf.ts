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
  /**
   * Szerokości kolumn (`%`) — trafiają do `<colgroup>` raportu A4. Bez nich
   * przeglądarka dzieliła arkusz po równo i „Trener Paweł, Adam Pilny” łamał
   * się na trzy wiersze, a kolumna „Rocznik” zajmowała tyle samo miejsca co
   * „Drużyna”.
   */
  szerokosci?: string[];
};

/**
 * Nazwa klubu z nazw drużyn — najdłuższy wspólny początek wyrazów.
 *
 * Wszystkie drużyny jednego klubu nazywają się zwykle „KS Wielopole 2014”,
 * „KS Wielopole 2016”…, więc nagłówek raportu może mówić „KS Wielopole —
 * Raport obecności” zamiast bezosobowego „Klub — Raport obecności”. Gdy
 * wspólnego członu nie ma (drużyny z różnych klubów), zostaje samo „Klub”.
 */
export function wspolnaNazwaKlubu(nazwy: readonly string[]): string {
  const posortowane = nazwy
    .map((nazwa) => nazwa.trim().split(/\s+/).filter(Boolean))
    .filter((slowa) => slowa.length > 0);
  if (posortowane.length === 0) return 'Klub';

  const pierwsze = posortowane[0];
  let wspolne = 0;
  // Ostatni wyraz nazwy drużyny to zwykle rocznik („2014”), więc nie może
  // wejść do nazwy klubu — dlatego bierzemy najwyżej `długość - 1` wyrazów.
  const limit = Math.min(...posortowane.map((slowa) => Math.max(0, slowa.length - 1)));

  for (let i = 0; i < Math.min(pierwsze.length, limit); i++) {
    const kandydat = pierwsze[i].toLowerCase();
    if (posortowane.every((slowa) => slowa[i]?.toLowerCase() === kandydat)) {
      wspolne = i + 1;
    } else {
      break;
    }
  }

  if (wspolne === 0) return 'Klub';
  return pierwsze.slice(0, wspolne).join(' ');
}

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
    ponizej70: number;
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

/**
 * Dwie cienkie linie podpisu na dole arkusza A4 — jednakowe dla obu raportów,
 * bo pod dokumentem podpisuje się zawsze osoba prowadząca zajęcia oraz osoba
 * odbierająca raport z datą. Wcześniej były tu osobne wersje dla trenera
 * i klubu („Podpis Trenera Koordynatora”), co przy jednej stronie A4 tylko
 * zwiększało liczbę napisów bez wartości.
 */
export const PODPISY_DOKUMENTU: [string, string] = ['Kierownik klubu / Trener', 'Data / podpis'];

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
        'Frekwencja',
      ],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        ...(r.miesiace ?? miesiaceKwartalu.map(() => null)).map(procentTekst),
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2 + liczbaMiesiecy],
      szerokosci: ['6%', '40%', ...miesiaceKwartalu.map(() => '11%'), '10%', '11%'],
    };
  } else if (okres.tryb === 'rok') {
    tabela = {
      naglowki: ['Lp.', 'Zawodnik', 'Obecny', 'Nieobecny', 'Razem', 'Frekwencja'],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        r.obecnosci,
        r.wpisy - r.obecnosci,
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2, 3, 4],
      szerokosci: ['6%', '46%', '12%', '12%', '11%', '13%'],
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
      naglowki: ['Lp.', 'Zawodnik', 'Obecny', 'Nieobecny', 'Razem', 'Frekwencja'],
      wiersze: statystyki.ranking.map((r, indeks) => [
        indeks + 1,
        nazwaZawodnika(r),
        r.obecnosci,
        r.wpisy - r.obecnosci,
        r.wpisy,
        procentTekst(r.procent),
      ]),
      kolumnyNumeryczne: [0, 2, 3, 4],
      szerokosci: ['6%', '46%', '12%', '12%', '11%', '13%'],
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
      ponizej70: statystyki.ponizej70,
      wpisy: statystyki.wpisy,
    },
    podpisy: PODPISY_DOKUMENTU,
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
    naglowki: ['Drużyna', 'Rocznik', 'Trener', 'Kadra', 'Zajęcia', 'Frekwencja'],
    wiersze: wierszeDruzyn.map((w) => [
      w.nazwa,
      w.rocznik ?? '—',
      w.trener ?? '—',
      w.liczebnosc,
      w.zajecia,
      procentTekst(w.procent),
    ]),
    kolumnyNumeryczne: [3, 4],
    // Trener dostaje najszerszą kolumnę: „Trener Paweł, Adam Pilny” musi
    // zmieścić się w jednej linii, inaczej cała tabela rośnie o dwa wiersze.
    szerokosci: ['24%', '9%', '32%', '9%', '12%', '14%'],
  };

  const tabelaTrenerow: TabelaPdf = {
    naglowki: [
      'Drużyna',
      'Trener',
      'Zajęcia',
      'Uzupełnione',
      'Zaległe',
      'Kompletność',
    ],
    wiersze: wierszeDruzyn.map((w) => [
      w.nazwa,
      w.trener ?? '—',
      w.zajecia,
      w.listyUzupelnione,
      w.listyZalegle,
      procentTekst(w.kompletność),
    ]),
    kolumnyNumeryczne: [2, 3, 4, 5],
    szerokosci: ['24%', '31%', '11%', '13%', '10%', '11%'],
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
    podpisy: PODPISY_DOKUMENTU,
  };
}