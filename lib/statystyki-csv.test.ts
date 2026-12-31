import { describe, expect, it } from 'vitest';

import {
  csvRankinguDruzyny,
  csvRankinguKlubu,
  nazwaPlikuCsv,
} from './statystyki-csv';
import type { WierszDruzyny, WierszRankingu, WpisTop3 } from './statystyki-obliczenia';

const ranking: WierszRankingu[] = [
  {
    id: 1,
    imie: 'Jan',
    nazwisko: 'Kowalski',
    druzynaId: 't1',
    druzynaNazwa: 'Orliki',
    wpisy: 4,
    obecnosci: 3,
    procent: 75,
    brakuje: 0,
    miesiace: [100, 0, 100],
  },
  {
    id: 2,
    imie: 'Anna',
    nazwisko: 'Nowak',
    druzynaId: 't1',
    druzynaNazwa: 'Orliki',
    wpisy: 3,
    obecnosci: 2,
    procent: 67,
    brakuje: 1,
    miesiace: [100, 0, 100],
  },
];

const top3: WpisTop3[] = [
  { ...ranking[0], miejsce: 1, medal: '🥇' },
  { ...ranking[1], miejsce: 2, medal: '🥈' },
];

describe('CSV statystyk — format Excela PL', () => {
  it('zaczyna się BOM UTF-8 i używa średnika jako separatora', () => {
    const csv = csvRankinguDruzyny({ ranking, top3 });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')[0]).toBe(
      '\uFEFFLp.;Zawodnik;Obecny;Nieobecny;Razem;Frekwencja %;Wyroznienie',
    );
    expect(csv.split('\r\n')[1]).toBe('1;Jan Kowalski;3;1;4;75;TOP 1');
    expect(csv.split('\r\n')[2]).toBe('2;Anna Nowak;2;1;3;67;TOP 2');
  });

  it('w trybie Kwartał ma 3 miesiące i kolumnę Wyroznienie (TOP 1–3)', () => {
    const csv = csvRankinguDruzyny({
      ranking,
      top3,
      miesiaceKwartalu: [
        { iso: '2026-10', nazwa: 'Październik' },
        { iso: '2026-11', nazwa: 'Listopad' },
        { iso: '2026-12', nazwa: 'Grudzień' },
      ],
    });
    const linie = csv.split('\r\n');
    expect(linie[0]).toBe(
      '\uFEFFLp.;Zawodnik;Październik;Listopad;Grudzień;Razem;Frekwencja %;Wyroznienie',
    );
    expect(linie[1]).toBe('1;Jan Kowalski;100;0;100;4;75;TOP 1');
    expect(linie[2]).toBe('2;Anna Nowak;100;0;100;3;67;TOP 2');
  });

  it('escapuje cudzysłowy, średniki i chroni przed CSV injection', () => {
    const ryzykowny: WierszRankingu[] = [
      { ...ranking[0], id: 9, imie: '=HYPERLINK("x")', nazwisko: 'Kowalski; Jan' },
    ];
    const csv = csvRankinguDruzyny({ ranking: ryzykowny, top3: [] });
    const wiersz = csv.split('\r\n')[1];
    // Prefiks `'` przed formułą i cudzysłowy wokół komórki ze średnikiem.
    expect(wiersz.startsWith('1;"\'=HYPERLINK')).toBe(true);
    expect(wiersz).toContain('"\'=HYPERLINK(""x"") Kowalski; Jan"');
    expect(wiersz.endsWith(';')).toBe(true); // puste Wyroznienie
  });

  it('widok zbiorczy klubu ma wiersz na drużynę i kolumnę Lider_frekwencji', () => {
    const wiersze: WierszDruzyny[] = [
      {
        id: 't1',
        nazwa: 'Orliki 2014',
        rocznik: 2014,
        kolor: 'green',
        logoUrl: null,
        trener: 'Adam Trener',
        liczebnosc: 12,
        zajecia: 8,
        listyUzupelnione: 7,
        listyZalegle: 1,
        kompletność: 88,
        wpisy: 96,
        obecni: 80,
        procent: 83,
        lider: { id: 1, imie: 'Jan', nazwisko: 'Kowalski', procent: 100, obecnosci: 8 },
      },
      {
        id: 't2',
        nazwa: 'Młodziki 2012',
        rocznik: 2012,
        kolor: 'blue',
        logoUrl: null,
        trener: null,
        liczebnosc: 10,
        zajecia: 0,
        listyUzupelnione: 0,
        listyZalegle: 0,
        kompletność: null,
        wpisy: 0,
        obecni: 0,
        procent: null,
        lider: null,
      },
    ];
    const csv = csvRankinguKlubu(wiersze);
    const linie = csv.split('\r\n');
    expect(linie[0]).toBe(
      '\uFEFFDruzyna;Rocznik;Trener;Liczebnosc;Zajecia;Listy uzupełnione;Listy zaległe;Frekwencja %;Lider_frekwencji',
    );
    expect(linie[1]).toBe(
      'Orliki 2014;2014;Adam Trener;12;8;7;1;83;Jan Kowalski (100%)',
    );
    expect(linie[2]).toBe('Młodziki 2012;2012;;10;0;0;0;;');
  });

  it('nazwa pliku nie zawiera polskich znaków ani spacji', () => {
    expect(
      nazwaPlikuCsv({ zakres: 'druzyna', etykieta: 'III kwartał 2026', dzis: '2026-12-15' }),
    ).toBe('statystyki-druzyna-iii-kwartal-2026-2026-12-15.csv');
    expect(nazwaPlikuCsv({ zakres: 'klub', etykieta: 'Rok 2026', dzis: '2026-01-02' })).toBe(
      'statystyki-klub-rok-2026-2026-01-02.csv',
    );
  });
});
