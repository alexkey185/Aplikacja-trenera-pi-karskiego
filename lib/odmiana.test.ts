import { describe, expect, it } from 'vitest';
import { odmianaZawodnikow } from './odmiana';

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
