import { describe, expect, it } from 'vitest';

import {
  obliczStatystykiZakresu,
  obliczWierszeDruzyn,
  zbudujMacierzObecnosci,
  type DruzynaStat,
  type WydarzenieStat,
  type WpisStat,
  type ZawodnikStat,
} from './statystyki-obliczenia';
import { miesiaceKwartalu, okresDlaWyboru, type WyborOkresu } from './statystyki-okres';
import {
  wspolnaNazwaKlubu,
  zbudujRaportDruzynyPdf,
  zbudujRaportKlubuPdf,
} from './statystyki-pdf';

const DZIS = '2026-12-15';

const DRUZYNA: DruzynaStat = {
  id: 't1',
  nazwa: 'Orliki 2014',
  rocznik: 2014,
  trener: 'Adam Trener',
  logoUrl: null,
};
const DRUZYNY: DruzynaStat[] = [
  DRUZYNA,
  { id: 't2', nazwa: 'Młodziki 2012', rocznik: 2012, trener: 'Ewa Trener' },
];

const ZAWODNICY: ZawodnikStat[] = [
  { id: 1, imie: 'Jan', nazwisko: 'Kowalski', druzyna_id: 't1' },
  { id: 2, imie: 'Anna', nazwisko: 'Nowak', druzyna_id: 't1' },
  { id: 3, imie: 'Piotr', nazwisko: 'Zieliński', druzyna_id: 't2' },
];

const WYDARZENIA: WydarzenieStat[] = [
  { id: 10, druzyna_id: 't1', data: '2026-10-05', godzina: '17:00', typ: 'trening' },
  { id: 11, druzyna_id: 't1', data: '2026-11-02', godzina: '17:00', typ: 'trening' },
  { id: 12, druzyna_id: 't2', data: '2026-12-01', godzina: '17:00', typ: 'mecz' },
];

const OBECNOSCI: WpisStat[] = [
  { trening_id: 10, zawodnik_id: 1, status: 'obecny' },
  { trening_id: 10, zawodnik_id: 2, status: 'nieobecny' },
  { trening_id: 12, zawodnik_id: 3, status: 'obecny' },
];

const WYBOR: WyborOkresu = { tryb: 'kwartal', rok: 2026, kwartal: 4, miesiac: '2026-12' };

function statystykiDruzyny() {
  return obliczStatystykiZakresu({
    druzyny: [DRUZYNA],
    zawodnicy: ZAWODNICY,
    wydarzenia: WYDARZENIA,
    obecnosci: OBECNOSCI,
    od: '2026-10-01',
    doDnia: '2026-12-31',
    dzis: DZIS,
    filtrTypu: 'wszystkie',
    miesiaceKwartalu: ['2026-10', '2026-11', '2026-12'],
  });
}

describe('raport PDF drużyny', () => {
  it('w trybie Kwartał ma kolumny 3 miesięcy, TOP 3 i podpisy', () => {
    const okres = okresDlaWyboru(WYBOR, DZIS);
    const raport = zbudujRaportDruzynyPdf({
      nazwaDruzyny: DRUZYNA.nazwa,
      trener: DRUZYNA.trener ?? null,
      okres,
      filtrTypu: 'wszystkie',
      statystyki: statystykiDruzyny(),
      miesiaceKwartalu: miesiaceKwartalu(2026, 4),
    });

    expect(raport.tytul).toBe('Raport obecności drużyny');
    expect(raport.nazwa).toBe('Orliki 2014');
    expect(raport.trener).toBe('Adam Trener');
    expect(raport.okres).toBe('IV kwartał 2026 (01.10.2026–15.12.2026)');
    expect(raport.stanNa).toBe(DZIS);
    expect(raport.filtrTypu).toBe('Wszystkie zajęcia');
    expect(raport.tabela.naglowki).toEqual([
      'Lp.',
      'Zawodnik',
      'Październik',
      'Listopad',
      'Grudzień',
      'Razem',
      'Frekwencja',
    ]);
    expect(raport.tabela.wiersze[0]).toEqual([
      1,
      'Jan Kowalski',
      '100%',
      '—',
      '—',
      1,
      '100%',
    ]);
    expect(raport.tabela.wiersze[1]).toEqual([2, 'Anna Nowak', '0%', '—', '—', 1, '0%']);
    expect(raport.wyroznieni.map((w) => `${w.miejsce}. ${w.nazwisko} ${w.procent}%`)).toEqual([
      '1. Kowalski 100%',
      '2. Nowak 0%',
    ]);
    expect(raport.podsumowanie).toEqual({
      odbytych: 2,
      brakiWpisow: 1,
      procent: 50,
      ponizej70: 1,
      wpisy: 2,
    });
    expect(raport.podpisy).toEqual(['Kierownik klubu / Trener', 'Data / podpis']);
  });

  it('w trybie Cały rok ma kolumny Obecny / Nieobecny / Razem / Frekwencja %', () => {
    const okres = okresDlaWyboru({ ...WYBOR, tryb: 'rok' }, DZIS);
    const raport = zbudujRaportDruzynyPdf({
      nazwaDruzyny: DRUZYNA.nazwa,
      trener: null,
      okres,
      filtrTypu: 'treningi',
      statystyki: statystykiDruzyny(),
    });
    expect(raport.tabela.naglowki).toEqual([
      'Lp.',
      'Zawodnik',
      'Obecny',
      'Nieobecny',
      'Razem',
      'Frekwencja',
    ]);
    expect(raport.tabela.wiersze[0]).toEqual([1, 'Jan Kowalski', 1, 0, 1, '100%']);
    expect(raport.filtrTypu).toBe('Treningi');
  });

  it('w trybie Miesiąc nad >14 zajęć przechodzi na tabelę podsumowującą z uwagą', () => {
    const okres = okresDlaWyboru({ ...WYBOR, tryb: 'miesiac', miesiac: '2026-12' }, DZIS);
    const statystyki = statystykiDruzyny();
    const macierz = zbudujMacierzObecnosci({
      wydarzenia: Array.from({ length: 15 }, (_, i) => ({
        id: 200 + i,
        druzyna_id: 't1',
        data: `2026-12-${String((i % 14) + 1).padStart(2, '0')}`,
        typ: 'trening',
      })),
      obecnosci: [],
      ranking: statystyki.ranking,
    });
    const raport = zbudujRaportDruzynyPdf({
      nazwaDruzyny: DRUZYNA.nazwa,
      trener: null,
      okres,
      filtrTypu: 'wszystkie',
      statystyki,
      macierz,
    });
    expect(raport.tabela.naglowki).toEqual([
      'Lp.',
      'Zawodnik',
      'Obecny',
      'Nieobecny',
      'Razem',
      'Frekwencja',
    ]);
    expect(raport.uwagaTabeli).toContain('15');
    expect(raport.uwagaTabeli).toContain('tabela podsumowująca');
  });
});

describe('nazwa klubu w nagłówku raportu', () => {
  it('skleja wspólny początek nazw drużyn bez rocznika', () => {
    expect(wspolnaNazwaKlubu(['KS Wielopole 2014', 'KS Wielopole 2018'])).toBe('KS Wielopole');
    expect(wspolnaNazwaKlubu(['UKS Orzeł 2012'])).toBe('UKS Orzeł');
  });

  it('bez wspólnego członu zostaje neutralne „Klub”', () => {
    expect(wspolnaNazwaKlubu(['KS Wielopole 2014', 'Orliki Gdów 2016'])).toBe('Klub');
    expect(wspolnaNazwaKlubu([])).toBe('Klub');
  });
});

describe('zbiorczy raport PDF klubu', () => {
  it('ma neutralny tytuł, 3 sekcje, liderów roczników i podpisy', () => {
    const okres = okresDlaWyboru(WYBOR, DZIS);
    const statystyki = obliczStatystykiZakresu({
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      zawodnicyZKontem: [1],
      od: '2026-10-01',
      doDnia: '2026-12-31',
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });
    const wierszeDruzyn = obliczWierszeDruzyn({
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      od: '2026-10-01',
      doDnia: '2026-12-31',
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });

    const raport = zbudujRaportKlubuPdf({
      nazwa: 'Klub',
      opisZakresu: 'Cały klub (2 drużyny)',
      kierownik: 'Jan Kierownik',
      okres,
      filtrTypu: 'wszystkie',
      statystyki,
      wierszeDruzyn,
    });

    expect(raport.tytul).toBe('Zbiorczy raport obecności klubu');
    expect(raport.opisZakresu).toBe('Cały klub (2 drużyny)');
    expect(raport.tabelaDruzyn.naglowki).toEqual([
      'Drużyna',
      'Rocznik',
      'Trener',
      'Kadra',
      'Zajęcia',
      'Frekwencja',
    ]);
    expect(raport.tabelaDruzyn.wiersze[0]).toEqual([
      'Młodziki 2012',
      2012,
      'Ewa Trener',
      1,
      1,
      '100%',
    ]);
    expect(raport.tabelaDruzyn.wiersze[1]).toEqual([
      'Orliki 2014',
      2014,
      'Adam Trener',
      2,
      2,
      '50%',
    ]);
    expect(raport.tabelaTrenerow.naglowki).toContain('Kompletność');
    expect(raport.tabelaTrenerow.wiersze[1]).toContain('50%');
    expect(raport.liderzyRocznikow.map((l) => l.druzynaNazwa)).toEqual([
      'Młodziki 2012',
      'Orliki 2014',
    ]);
    expect(raport.podpisy).toEqual(['Kierownik klubu / Trener', 'Data / podpis']);
    expect(raport.kpi).toEqual({
      odbytych: 3,
      procent: 67,
      zalegleListy: 1,
      kontaRodzicow: { zawodnikow: 3, zKontem: 1, procent: 33 },
    });
    // Neutralny język raportu — bez wzmianek o dotacji.
    const zapis = JSON.stringify(raport).toLowerCase();
    expect(zapis).not.toContain('dotacj');
    expect(zapis).not.toContain('gminn');
  });
});
