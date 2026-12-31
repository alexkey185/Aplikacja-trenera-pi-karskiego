import { describe, expect, it } from 'vitest';
import { formaLiczby, odmianaZawodnikow, odmien } from './odmiana';

/**
 * Pigułka „18 zawodników” w nagłówku kadry musi odmieniać się poprawnie dla
 * każdej wielkości drużyny — także 22, 12 i 0. Test trzyma przypadki, które
 * najczęściej się myli (12–14 to wyjątek od reguły 2–4).
 */

describe('odmianaZawodnikow', () => {
  it.each([
    [0, 'zawodników'],
    [1, 'zawodnik'],
    [2, 'zawodnicy'],
    [3, 'zawodnicy'],
    [4, 'zawodnicy'],
    [5, 'zawodników'],
    [11, 'zawodników'],
    [12, 'zawodników'],
    [13, 'zawodników'],
    [14, 'zawodników'],
    [15, 'zawodników'],
    [21, 'zawodników'],
    [22, 'zawodnicy'],
    [23, 'zawodnicy'],
    [25, 'zawodników'],
    [101, 'zawodników'],
    [102, 'zawodnicy'],
    [112, 'zawodników'],
    [122, 'zawodnicy'],
  ])('%i → %s', (liczba, forma) => {
    expect(odmianaZawodnikow(liczba)).toBe(forma);
  });

  it('ułamek i liczba ujemna nie wywracają formy', () => {
    expect(odmianaZawodnikow(2.7)).toBe('zawodnicy');
    expect(odmianaZawodnikow(-1)).toBe('zawodnik');
    expect(odmianaZawodnikow(-22)).toBe('zawodnicy');
  });
});

describe('formaLiczby i odmien (drużyny, zajęcia, wpisy)', () => {
  it('„drużyna” odmienia się 1 drużyna / 2–4 drużyny / 5+ drużyn', () => {
    expect(odmien(1, 'drużyna', 'drużyny', 'drużyn')).toBe('1 drużyna');
    expect(odmien(2, 'drużyna', 'drużyny', 'drużyn')).toBe('2 drużyny');
    expect(odmien(4, 'drużyna', 'drużyny', 'drużyn')).toBe('4 drużyny');
    expect(odmien(5, 'drużyna', 'drużyny', 'drużyn')).toBe('5 drużyn');
    expect(odmien(12, 'drużyna', 'drużyny', 'drużyn')).toBe('12 drużyn');
    expect(odmien(22, 'drużyna', 'drużyny', 'drużyn')).toBe('22 drużyny');
  });

  it('forma bez liczby nadaje się do nawiasu w nagłówku raportu', () => {
    expect(formaLiczby(3, 'drużyna', 'drużyny', 'drużyn')).toBe('drużyny');
    expect(formaLiczby(7, 'drużyna', 'drużyny', 'drużyn')).toBe('drużyn');
  });

  it('zajęcia (pluralia tantum) i wpisy odmieniają się poprawnie', () => {
    expect(odmien(3, 'zajęcia', 'zajęcia', 'zajęć')).toBe('3 zajęcia');
    expect(odmien(5, 'zajęcia', 'zajęcia', 'zajęć')).toBe('5 zajęć');
    expect(odmien(1, 'wpis', 'wpisy', 'wpisów')).toBe('1 wpis');
    expect(odmien(9, 'wpis', 'wpisy', 'wpisów')).toBe('9 wpisów');
  });
});
