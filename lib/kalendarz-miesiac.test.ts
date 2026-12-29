import { describe, expect, it } from 'vitest';
import {
  dniMiesiaca,
  domyslnyDzienWMiesiacu,
  filtrujMapeDruzyny,
  kropkiWydarzen,
  liczbaWydarzenWMiesiacu,
  liczbaWydarzenWRoku,
  licznikiTypow,
  miesiacKlucz,
  przesunMiesiac,
  wydarzeniaDruzyny,
} from './kalendarz-miesiac';

describe('dniMiesiaca', () => {
  it('zaczyna tydzień w poniedziałek i dopełnia do 7 kolumn', () => {
    // Grudzień 2026 zaczyna się we wtorek → jedno puste pole na starcie.
    const grudzien = dniMiesiaca(2026, 11);
    expect(grudzien[0]).toBeNull();
    expect(grudzien[1]).toBe('2026-12-01');
    expect(grudzien.length % 7).toBe(0);
    expect(grudzien.filter(Boolean)).toHaveLength(31);
    expect(grudzien.filter(Boolean).at(-1)).toBe('2026-12-31');
  });

  it('listopad 2026 zaczyna się w niedzielę — sześć pustych pól', () => {
    const listopad = dniMiesiaca(2026, 10);
    expect(listopad.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(listopad[6]).toBe('2026-11-01');
  });

  it('luty roku przestępnego ma 29 dni', () => {
    expect(dniMiesiaca(2028, 1).filter(Boolean)).toHaveLength(29);
  });
});

describe('przesunMiesiac', () => {
  it('przechodzi przez granice roku w obie strony', () => {
    expect(przesunMiesiac(2026, 11, 1)).toEqual({ rok: 2027, miesiacIdx: 0 });
    expect(przesunMiesiac(2026, 0, -1)).toEqual({ rok: 2025, miesiacIdx: 11 });
    expect(przesunMiesiac(2026, 5, -14)).toEqual({ rok: 2025, miesiacIdx: 3 });
  });
});

describe('liczbaWydarzenWMiesiacu', () => {
  const mapa = {
    '2026-12-02': [{ id: 1 }, { id: 2 }],
    '2026-12-09': [{ id: 3 }],
    '2026-11-30': [{ id: 4 }],
    '2027-01-01': [{ id: 5 }],
  };

  it('liczy tylko wydarzenia z podanego miesiąca', () => {
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 11)).toBe(3);
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 10)).toBe(1);
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 0)).toBe(0);
  });

  it('zwraca 12 liczb dla roku', () => {
    const rok = liczbaWydarzenWRoku(mapa, 2026);
    expect(rok).toHaveLength(12);
    expect(rok[10]).toBe(1);
    expect(rok[11]).toBe(3);
  });
});

describe('miesiacKlucz', () => {
  it('formatuje klucz z zerem wiodącym', () => {
    expect(miesiacKlucz(2026, 0)).toBe('2026-01');
    expect(miesiacKlucz(2026, 11)).toBe('2026-12');
  });
});

describe('domyslnyDzienWMiesiacu', () => {
  const mapa = {
    '2026-12-02': [{ id: 1 }],
    '2026-12-09': [{ id: 2 }],
  };

  it('wybiera dzisiaj, gdy oglądany miesiąc jest bieżący', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 11, '2026-12-15')).toBe('2026-12-15');
  });

  it('wybiera pierwszy dzień z wydarzeniami w innym miesiącu', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 11, '2027-02-03')).toBe('2026-12-02');
  });

  it('spada na pierwszy dzień miesiąca, gdy nic nie zaplanowano', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 0, '2027-02-03')).toBe('2026-01-01');
  });
});

describe('wydarzeniaDruzyny', () => {
  const wydarzenia = [
    { id: 1, druzyna_id: 'a' },
    { id: 2, druzyna_id: 'b' },
    { id: 3, druzyna_id: 'a' },
  ];

  it('domyślny stan `null` = wszystkie drużyny (ta sama tablica, bez kopiowania)', () => {
    const wynik = wydarzeniaDruzyny(wydarzenia, null);
    expect(wynik).toBe(wydarzenia);
    expect(wynik.map((w) => w.id)).toEqual([1, 2, 3]);
  });

  it('filtr drużyny zawęża do jednej drużyny i zostawia kolejność', () => {
    expect(wydarzeniaDruzyny(wydarzenia, 'a').map((w) => w.id)).toEqual([1, 3]);
    expect(wydarzeniaDruzyny(wydarzenia, 'b').map((w) => w.id)).toEqual([2]);
  });

  it('nieznana drużyna daje pustą listę (a nie wszystkie wydarzenia)', () => {
    expect(wydarzeniaDruzyny(wydarzenia, 'c')).toEqual([]);
  });
});

describe('filtrujMapeDruzyny', () => {
  const mapa = {
    '2026-12-01': [{ id: 1, druzyna_id: 'a' }],
    '2026-12-02': [
      { id: 2, druzyna_id: 'a' },
      { id: 3, druzyna_id: 'b' },
    ],
    '2026-12-03': [{ id: 4, druzyna_id: 'b' }],
  };

  it('`null` (Wszystkie) zwraca tę samą mapę', () => {
    const wynik = filtrujMapeDruzyny(mapa, null);
    expect(wynik).toBe(mapa);
  });

  it('zostawia tylko dni z wydarzeniami wybranej drużyny', () => {
    const wynik = filtrujMapeDruzyny(mapa, 'a');
    expect(Object.keys(wynik)).toEqual(['2026-12-01', '2026-12-02']);
    expect(wynik['2026-12-02'].map((w) => w.id)).toEqual([2]);
  });

  it('dzień, w którym jest tylko druga drużyna, znika z mapy (kropki 2019 gasną)', () => {
    const wynik = filtrujMapeDruzyny(mapa, 'a');
    expect(wynik['2026-12-03']).toBeUndefined();
    expect(filtrujMapeDruzyny(mapa, 'b')['2026-12-01']).toBeUndefined();
  });

  it('filtr drużyny bez wydarzeń daje pustą mapę', () => {
    expect(Object.keys(filtrujMapeDruzyny(mapa, 'c'))).toEqual([]);
  });
});

describe('licznikiTypow', () => {
  const typy = ['trening', 'mecz', 'sparing', 'turniej'] as const;
  const wydarzenia = [
    { id: 1, typ: 'trening' },
    { id: 2, typ: 'trening' },
    { id: 3, typ: 'mecz' },
    { id: 4, typ: 'turniej' },
  ];

  it('liczy wszystkie kategorie, także z zerem (panel podsumowania się nie zwija)', () => {
    expect(licznikiTypow(wydarzenia, typy)).toEqual({
      trening: 2,
      mecz: 1,
      sparing: 0,
      turniej: 1,
    });
  });

  it('po przefiltrowaniu wydarzeń liczniki liczą tylko wybraną drużynę', () => {
    const wydarzeniaDwoch = [
      { id: 1, typ: 'trening', druzyna_id: 'a' },
      { id: 2, typ: 'mecz', druzyna_id: 'b' },
      { id: 3, typ: 'mecz', druzyna_id: 'a' },
    ];
    const tylkoA = wydarzeniaDruzyny(wydarzeniaDwoch, 'a');
    expect(licznikiTypow(tylkoA, typy)).toEqual({
      trening: 1,
      mecz: 1,
      sparing: 0,
      turniej: 0,
    });
  });

  it('pusty zbiór daje same zera', () => {
    expect(licznikiTypow([], typy)).toEqual({ trening: 0, mecz: 0, sparing: 0, turniej: 0 });
  });

  it('nieznany typ nie jest doliczany do żadnej kategorii', () => {
    expect(licznikiTypow([{ typ: 'inne' }], typy)).toEqual({
      trening: 0,
      mecz: 0,
      sparing: 0,
      turniej: 0,
    });
  });
});

describe('kropkiWydarzen', () => {
  it('sprowadza wydarzenia do klucza i koloru kropki, zachowując dni', () => {
    const mapa = {
      '2026-12-01': [
        { id: 1, druzynaKolor: 'green' },
        { id: 2, druzynaKolor: null },
      ],
      '2026-12-02': [{ id: 3, druzynaKolor: 'red' }],
    };

    const wynik = kropkiWydarzen(mapa, (wydarzenie) => wydarzenie.druzynaKolor);

    expect(Object.keys(wynik)).toEqual(['2026-12-01', '2026-12-02']);
    expect(wynik['2026-12-01']).toEqual([
      { id: 1, kolor: 'green' },
      { id: 2, kolor: null },
    ]);
    expect(wynik['2026-12-02']).toEqual([{ id: 3, kolor: 'red' }]);
  });

  it('czyta kolor przez przekazaną funkcję — mapa trenera ma inne nazwy pól', () => {
    // Ta sama funkcja obsługuje `WydarzenieKalendarza` trenera
    // (`druzyna_kolor`) i rodzica (`druzynaKolor`) — siatka dostaje już
    // jeden wspólny kształt `{ id, kolor }`.
    const trener = kropkiWydarzen(
      { '2026-12-05': [{ id: 9, druzyna_kolor: 'blue' }] },
      (wydarzenie) => wydarzenie.druzyna_kolor,
    );

    expect(trener['2026-12-05']).toEqual([{ id: 9, kolor: 'blue' }]);
  });

  it('pusta mapa daje pustą mapę', () => {
    expect(kropkiWydarzen({}, () => null)).toEqual({});
  });
});

