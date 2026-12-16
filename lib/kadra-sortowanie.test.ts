import { describe, expect, it } from 'vitest';
import {
  DOMYSLNY_SORT_KADRY,
  ETYKIETY_SORT_KADRY,
  porownajAlpha,
  porownajFrekwencje,
  porownajRocznik,
  sortujKadre,
  type ZawodnikSortowany,
} from './kadra-sortowanie';

function zawodnik(czesc: Partial<ZawodnikSortowany> & Pick<ZawodnikSortowany, 'imie' | 'nazwisko'>): ZawodnikSortowany {
  return {
    rocznik: 2012,
    obecni: 0,
    total: 0,
    ...czesc,
  };
}

describe('sortowanie kadry', () => {
  it('domyślnym sortowaniem jest Frekwencja, pierwsza pigułka w toolbarze', () => {
    expect(DOMYSLNY_SORT_KADRY).toBe('frekwencja');
    expect(Object.keys(ETYKIETY_SORT_KADRY)).toEqual(['frekwencja', 'rocznik', 'alpha']);
  });

  it('sortuje malejąco po frekwencji z remisem po nazwisku i imieniu', () => {
    const lista = [
      zawodnik({ imie: 'Zofia', nazwisko: 'Zawadzka', obecni: 0, total: 0 }),
      zawodnik({ imie: 'Anna', nazwisko: 'Nowak', obecni: 8, total: 10 }),
      zawodnik({ imie: 'Bartek', nazwisko: 'Nowak', obecni: 4, total: 5 }),
      zawodnik({ imie: 'Celina', nazwisko: 'Kowalska', obecni: 0, total: 2 }),
    ];

    expect(sortujKadre(lista).map((z) => `${z.imie} ${z.nazwisko}`)).toEqual([
      'Anna Nowak',
      'Bartek Nowak',
      'Celina Kowalska',
      'Zofia Zawadzka',
    ]);
  });

  it('zawodnik bez odbytych zajęć ma 0% i nie psuje sortowania (brak NaN)', () => {
    const lista = [
      zawodnik({ imie: 'B', nazwisko: 'B', obecni: 0, total: 0 }),
      zawodnik({ imie: 'A', nazwisko: 'A', obecni: 0, total: 4 }),
      zawodnik({ imie: 'C', nazwisko: 'C', obecni: 1, total: 4 }),
    ];

    expect(porownajFrekwencje(lista[0], lista[1])).toBeGreaterThan(0); // A przed B
    expect(sortujKadre(lista).map((z) => z.nazwisko)).toEqual(['C', 'A', 'B']);
  });

  it('rocznik sortuje malejąco, a remisy po nazwisku i imieniu', () => {
    const lista = [
      zawodnik({ imie: 'Zofia', nazwisko: 'Zawadzka', rocznik: 2011 }),
      zawodnik({ imie: 'Bartek', nazwisko: 'Nowak', rocznik: 2012 }),
      zawodnik({ imie: 'Anna', nazwisko: 'Nowak', rocznik: 2012 }),
      zawodnik({ imie: 'Celina', nazwisko: 'Kowalska', rocznik: 2013 }),
    ];

    expect(sortujKadre(lista, 'rocznik').map((z) => `${z.imie} ${z.nazwisko}`)).toEqual([
      'Celina Kowalska',
      'Anna Nowak',
      'Bartek Nowak',
      'Zofia Zawadzka',
    ]);
    expect(porownajRocznik(lista[1], lista[1])).toBe(0);
  });

  it('alfabetycznie porównuje nazwisko, potem imię', () => {
    const a = zawodnik({ imie: 'Anna', nazwisko: 'Nowak' });
    const b = zawodnik({ imie: 'Bartek', nazwisko: 'Nowak' });
    const c = zawodnik({ imie: 'Celina', nazwisko: 'Kowalska' });

    expect(porownajAlpha(c, a)).toBeLessThan(0);
    expect(porownajAlpha(a, b)).toBeLessThan(0);
    expect([b, c, a].sort(porownajAlpha).map((z) => z.imie)).toEqual(['Celina', 'Anna', 'Bartek']);
  });

  it('nie mutuje wejściowej tablicy', () => {
    const lista = [
      zawodnik({ imie: 'B', nazwisko: 'B', obecni: 1, total: 2 }),
      zawodnik({ imie: 'A', nazwisko: 'A', obecni: 2, total: 2 }),
    ];
    const kopia = [...lista];

    sortujKadre(lista);
    expect(lista).toEqual(kopia);
  });
});