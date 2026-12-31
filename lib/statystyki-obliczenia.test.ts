import { describe, expect, it } from 'vitest';

import {
  obliczSlupki,
  obliczStatystykiZakresu,
  obliczWierszeDruzyn,
  porownajKwartaly,
  wybierzTop3,
  zbudujMacierzObecnosci,
  type DruzynaStat,
  type WydarzenieStat,
  type WierszRankingu,
  type WpisStat,
  type ZawodnikStat,
} from './statystyki-obliczenia';

const DZIS = '2026-12-15';
const Q4 = { od: '2026-10-01', do: '2026-12-31' };

const DRUZYNY: DruzynaStat[] = [
  { id: 't1', nazwa: 'Orliki 2014', rocznik: 2014, trener: 'Adam Trener' },
  { id: 't2', nazwa: 'Młodziki 2012', rocznik: 2012, trener: 'Ewa Trener' },
];

const ZAWODNICY: ZawodnikStat[] = [
  { id: 1, imie: 'Jan', nazwisko: 'Kowalski', druzyna_id: 't1' },
  { id: 2, imie: 'Anna', nazwisko: 'Nowak', druzyna_id: 't1' },
  { id: 3, imie: 'Piotr', nazwisko: 'Zieliński', druzyna_id: 't1' },
  { id: 4, imie: 'Ewa', nazwisko: 'Adamczyk', druzyna_id: 't2' },
  { id: 5, imie: 'Tomasz', nazwisko: 'Brzoza', druzyna_id: 't2' },
];

const WYDARZENIA: WydarzenieStat[] = [
  { id: 100, druzyna_id: 't1', data: '2026-10-05', godzina: '17:00', typ: 'trening' },
  { id: 101, druzyna_id: 't1', data: '2026-11-09', godzina: '18:00', typ: 'mecz' },
  { id: 102, druzyna_id: 't1', data: '2026-12-07', godzina: '17:00', typ: 'trening' },
  { id: 103, druzyna_id: 't1', data: '2026-12-20', godzina: '17:00', typ: 'trening' },
  { id: 104, druzyna_id: 't1', data: '2026-12-02', godzina: '17:00', typ: 'sparing' },
  { id: 105, druzyna_id: 't1', data: '2026-10-10', godzina: '17:00', typ: 'trening_motoryczny' },
  { id: 106, druzyna_id: 't2', data: '2026-11-03', godzina: '16:00', typ: 'trening' },
  { id: 107, druzyna_id: 't2', data: '2026-11-04', godzina: '16:00', typ: 'turniej' },
];

const OBECNOSCI: WpisStat[] = [
  { trening_id: 100, zawodnik_id: 1, status: 'obecny' },
  { trening_id: 100, zawodnik_id: 2, status: 'spozniony' },
  { trening_id: 100, zawodnik_id: 3, status: 'nieobecny' },
  { trening_id: 101, zawodnik_id: 1, status: 'usprawiedliwiony' },
  { trening_id: 101, zawodnik_id: 2, status: 'nieobecny' },
  { trening_id: 104, zawodnik_id: 1, status: 'obecny' },
  { trening_id: 104, zawodnik_id: 2, status: 'obecny' },
  { trening_id: 104, zawodnik_id: 3, status: 'obecny' },
  { trening_id: 105, zawodnik_id: 1, status: 'obecny' },
  { trening_id: 106, zawodnik_id: 4, status: 'obecny' },
  { trening_id: 107, zawodnik_id: 4, status: 'nieobecny' },
];

const MIESIACE_Q4 = ['2026-10', '2026-11', '2026-12'];

function statystykiDruzyny(druzyny: DruzynaStat[] = [DRUZYNY[0]]) {
  return obliczStatystykiZakresu({
    druzyny,
    zawodnicy: ZAWODNICY,
    wydarzenia: WYDARZENIA,
    obecnosci: OBECNOSCI,
    zawodnicyZKontem: [1, 4],
    od: Q4.od,
    doDnia: Q4.do,
    dzis: DZIS,
    filtrTypu: 'wszystkie',
    miesiaceKwartalu: MIESIACE_Q4,
  });
}

describe('obliczanie frekwencji (tabela obecnosc, bez deklaracji)', () => {
  const s = statystykiDruzyny();

  it('liczy tylko odbyte zajęcia (data <= dzisiaj) i rozbija typy', () => {
    expect(s.odbytych).toBe(5); // 103 jest w przyszłości i nie wchodzi
    expect(s.treningi).toBe(2);
    expect(s.motoryczne).toBe(1);
    expect(s.mecze).toBe(2); // mecz + sparing
  });

  it('normalizuje statusy: spozniony → obecny, usprawiedliwiony → nieobecny', () => {
    expect(s.wpisy).toBe(9);
    expect(s.obecni).toBe(6);
    expect(s.nieobecni).toBe(3);
    expect(s.procent).toBe(67);
  });

  it('brak wpisu nie jest nieobecnością — trafia na listę zaległych list', () => {
    expect(s.listyUzupelnione).toBe(4);
    expect(s.listyZalegle.map((b) => b.id)).toEqual([102]);
    expect(s.listyZalegle[0]).toMatchObject({
      druzynaId: 't1',
      druzynaNazwa: 'Orliki 2014',
      trener: 'Adam Trener',
      data: '2026-12-07',
    });
    // Zawodnik bez wpisów nie ma 0% i nie zaniża średniej.
    expect(s.ranking.find((r) => r.nazwisko === 'Brzoza')).toBeUndefined();
  });

  it('ranking ma deterministyczną kolejność i rozbicie na 3 miesiące kwartału', () => {
    expect(s.ranking.map((r) => `${r.nazwisko} ${r.procent}%`)).toEqual([
      'Kowalski 75%',
      'Nowak 67%',
      'Zieliński 50%',
    ]);
    expect(s.ranking[0]).toMatchObject({
      wpisy: 4,
      obecnosci: 3,
      procent: 75,
      brakuje: 0,
      miesiace: [100, 0, 100],
    });
    expect(s.ranking[1]).toMatchObject({ wpisy: 3, obecnosci: 2, procent: 67, brakuje: 1 });
    expect(s.ranking[2]).toMatchObject({
      wpisy: 2,
      obecnosci: 1,
      procent: 50,
      brakuje: 2,
      miesiace: [0, null, 100],
    });
  });

  it('TOP 3 bierze tylko zawodników z wpisami i nadaje medale', () => {
    expect(s.top3.map((t) => [t.miejsce, t.nazwisko, t.medal])).toEqual([
      [1, 'Kowalski', '🥇'],
      [2, 'Nowak', '🥈'],
      [3, 'Zieliński', '🥉'],
    ]);
    expect(s.ponizej70).toBe(2);
  });

  it('konta rodziców liczy tylko w zakresie drużyn', () => {
    expect(s.kontaRodzicow).toEqual({ zawodnikow: 3, zKontem: 1, procent: 33 });
  });

  it('filtr „Treningi” i „Mecze” zawęża zajęcia i przelicza procent', () => {
    const treningi = obliczStatystykiZakresu({
      druzyny: [DRUZYNY[0]],
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      od: Q4.od,
      doDnia: Q4.do,
      dzis: DZIS,
      filtrTypu: 'treningi',
    });
    expect(treningi.odbytych).toBe(2); // zwykłe treningi: 100 i 102 (motoryczny 105 poza filtrem)
    expect(treningi.wpisy).toBe(3);
    expect(treningi.obecni).toBe(2);
    expect(treningi.procent).toBe(67);

    const mecze = obliczStatystykiZakresu({
      druzyny: [DRUZYNY[0]],
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      od: Q4.od,
      doDnia: Q4.do,
      dzis: DZIS,
      filtrTypu: 'mecze',
    });
    expect(mecze.odbytych).toBe(2); // mecz 101 + sparing 104
    expect(mecze.wpisy).toBe(5);
    expect(mecze.obecni).toBe(3);
    expect(mecze.procent).toBe(60);
  });

  it('brak wpisów w całym okresie daje procent null, a nie 0%', () => {
    const pusto = obliczStatystykiZakresu({
      druzyny: [DRUZYNY[1]],
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: [],
      od: Q4.od,
      doDnia: Q4.do,
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });
    expect(pusto.wpisy).toBe(0);
    expect(pusto.procent).toBeNull();
    expect(pusto.ranking).toEqual([]);
    expect(pusto.top3).toEqual([]);
  });
});

describe('TOP 3 — remisy i brak wpisów', () => {
  const wiersz = (
    id: number,
    nazwisko: string,
    procent: number,
    obecnosci: number,
    wpisy = 10,
  ): WierszRankingu => ({
    id,
    imie: 'Jan',
    nazwisko,
    druzynaId: 't1',
    druzynaNazwa: 'Orliki 2014',
    wpisy,
    obecnosci,
    procent,
    brakuje: 0,
    miesiace: null,
  });

  it('przy remisie procentów wygrywa większa liczba obecności', () => {
    const top = wybierzTop3([
      wiersz(1, 'Alfa', 100, 2, 2),
      wiersz(2, 'Beta', 100, 5, 5),
      wiersz(3, 'Gamma', 100, 3, 3),
    ]);
    expect(top.map((t) => t.nazwisko)).toEqual(['Beta', 'Gamma', 'Alfa']);
  });

  it('przy remisie procentu i obecności decyduje alfabet po polsku', () => {
    const top = wybierzTop3([
      wiersz(1, 'Zieliński', 80, 4, 5),
      wiersz(2, 'Łukaszewski', 80, 4, 5),
      wiersz(3, 'Adamczyk', 80, 4, 5),
    ]);
    expect(top.map((t) => t.nazwisko)).toEqual(['Adamczyk', 'Łukaszewski', 'Zieliński']);
    expect(top.map((t) => t.miejsce)).toEqual([1, 2, 3]);
  });

  it('zawodnik z zerem wpisów nie wchodzi do TOP 3', () => {
    const top = wybierzTop3([wiersz(1, 'BezWpisow', 0, 0, 0), wiersz(2, 'Zwpisem', 50, 1, 2)]);
    expect(top.map((t) => t.nazwisko)).toEqual(['Zwpisem']);
  });
});

describe('widok klubu (multi-team)', () => {
  const klub = statystykiDruzyny(DRUZYNY);

  it('sumuje KPI całego klubu', () => {
    expect(klub.odbytych).toBe(7);
    expect(klub.wpisy).toBe(11);
    expect(klub.obecni).toBe(7);
    expect(klub.procent).toBe(64);
  });

  it('TOP 3 klubu rozstrzyga remis alfabetycznie (Adamczyk przed Zielińskim)', () => {
    expect(klub.top3.map((t) => `${t.nazwisko} ${t.procent}%`)).toEqual([
      'Kowalski 75%',
      'Nowak 67%',
      'Adamczyk 50%',
    ]);
  });

  it('ranking drużyn zawiera trenera, kompletność list i lidera rocznika', () => {
    const wiersze = obliczWierszeDruzyn({
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      od: Q4.od,
      doDnia: Q4.do,
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });
    expect(wiersze.map((w) => w.nazwa)).toEqual(['Orliki 2014', 'Młodziki 2012']);
    expect(wiersze[0]).toMatchObject({
      trener: 'Adam Trener',
      liczebnosc: 3,
      zajecia: 5,
      listyUzupelnione: 4,
      listyZalegle: 1,
      kompletność: 80,
      procent: 67,
    });
    expect(wiersze[0].lider).toMatchObject({ nazwisko: 'Kowalski', procent: 75 });
    expect(wiersze[1]).toMatchObject({
      liczebnosc: 2,
      zajecia: 2,
      kompletność: 100,
      procent: 50,
    });
    expect(wiersze[1].lider).toMatchObject({ nazwisko: 'Adamczyk', procent: 50 });
  });

  it('porównanie kwartałów wskazuje najlepszy kwartał i lidera', () => {
    const porownanie = porownajKwartaly({
      rok: 2026,
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });
    expect(porownanie.map((p) => p.rzymski)).toEqual(['I', 'II', 'III', 'IV']);
    expect(porownanie[0]).toMatchObject({ liczbaZajec: 0, procent: null, lider: null });
    expect(porownanie[3]).toMatchObject({
      liczbaZajec: 7,
      procent: 64,
      najlepszy: true,
      trwa: true,
      do: DZIS,
    });
    expect(porownanie[3].lider).toMatchObject({ nazwisko: 'Kowalski', procent: 75 });
    expect(porownanie.filter((p) => p.najlepszy)).toHaveLength(1);
  });
});

describe('wykres trendu i macierz obecności', () => {
  it('słupki liczą procent z odbytych zajęć w granicach słupka', () => {
    const slupki = obliczSlupki({
      slupki: [
        { iso: '2026-10', label: 'Paź', od: '2026-10-01', do: '2026-10-31' },
        { iso: '2026-11', label: 'Lis', od: '2026-11-01', do: '2026-11-30' },
        { iso: '2026-12', label: 'Gru', od: '2026-12-01', do: '2026-12-31' },
      ],
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      dzis: DZIS,
      filtrTypu: 'wszystkie',
    });
    expect(slupki).toEqual([
      { iso: '2026-10', label: 'Paź', procent: 75, zajecia: 2 },
      { iso: '2026-11', label: 'Lis', procent: 25, zajecia: 3 },
      { iso: '2026-12', label: 'Gru', procent: 100, zajecia: 2 },
    ]);
  });

  it('macierz ✓/✗/– dla jednej drużyny (do 14 zajęć)', () => {
    const statystyki = statystykiDruzyny();
    const wydarzenia = WYDARZENIA.filter(
      (w) => w.druzyna_id === 't1' && w.data >= Q4.od && w.data <= DZIS,
    );
    const macierz = zbudujMacierzObecnosci({
      wydarzenia,
      obecnosci: OBECNOSCI,
      ranking: statystyki.ranking,
    });
    expect(macierz.tryb).toBe('macierz');
    expect(macierz.liczbaZajec).toBe(5);
    expect(macierz.naglowki).toEqual([
      'Lp.',
      'Zawodnik',
      '05.10',
      '10.10',
      '09.11',
      '02.12',
      '07.12',
      'Frekwencja %',
    ]);
    // Kowalski: 100 ✓, 105 ✓, 101 usprawiedliwiony ✗, 104 ✓, 102 brak wpisu –
    expect(macierz.wiersze[0]).toEqual([
      1,
      'Jan Kowalski',
      '✓',
      '✓',
      '✗',
      '✓',
      '–',
      '75%',
    ]);
    // Zieliński: 100 nieobecny ✗, 105 brak wpisu –, 101 –, 104 ✓, 102 –
    expect(macierz.wiersze[2]).toEqual([
      3,
      'Piotr Zieliński',
      '✗',
      '–',
      '–',
      '✓',
      '–',
      '50%',
    ]);
  });

  it('powyżej 14 zajęć przechodzi na tabelę podsumowującą', () => {
    const statystyki = statystykiDruzyny();
    const wydarzenia = Array.from({ length: 15 }, (_, i) => ({
      id: 100 + i,
      druzyna_id: 't1',
      data: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`,
      typ: 'trening',
    }));
    const macierz = zbudujMacierzObecnosci({
      wydarzenia,
      obecnosci: [],
      ranking: statystyki.ranking,
    });
    expect(macierz.tryb).toBe('podsumowanie');
    expect(macierz.naglowki).toEqual([
      'Lp.',
      'Zawodnik',
      'Obecny',
      'Nieobecny',
      'Razem',
      'Frekwencja %',
    ]);
    expect(macierz.wiersze[0]).toEqual([1, 'Jan Kowalski', 3, 1, 4, '75%']);
  });
});
