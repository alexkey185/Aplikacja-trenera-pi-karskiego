import { describe, expect, it } from 'vitest';
import { bilansSezonu, procentWygranych, PUSTY_BILANS, type WierszBilansu } from './sezon-bilans';

/** Wiersz sezonu: domyślnie mecz u siebie, z podanym wynikiem gospodarzy i gości. */
const mecz = (
  wynikGospodarzy: number | null,
  wynikGosci: number | null,
  is_home: boolean | null = true,
  typ = 'mecz',
): WierszBilansu => ({
  typ,
  is_home,
  wynik_gospodarzy: wynikGospodarzy,
  wynik_gosci: wynikGosci,
});

describe('bilansSezonu', () => {
  it('liczy zwycięstwa, remisy, porażki i bramki z perspektywy naszej drużyny', () => {
    // Zestaw jak w demo: 2:1, 1:1, 3:2, 0:2, 2:0 — wszystko u siebie.
    const bilans = bilansSezonu([mecz(2, 1), mecz(1, 1), mecz(3, 2), mecz(0, 2), mecz(2, 0)], 'mecz');

    expect(bilans).toEqual({
      mecze: 5,
      wygrane: 3,
      remisy: 1,
      porazki: 1,
      bramkiZdobyte: 8,
      bramkiStracone: 6,
    });
    expect(procentWygranych(bilans)).toBe(60);
  });

  it('wyjazd czyta z drugiej kolumny (1:3 na wyjeździe to zwycięstwo 3:1)', () => {
    const bilans = bilansSezonu([mecz(1, 3, false)], 'mecz');

    expect(bilans).toEqual({
      mecze: 1,
      wygrane: 1,
      remisy: 0,
      porazki: 0,
      bramkiZdobyte: 3,
      bramkiStracone: 1,
    });
  });

  it('pomija wiersze bez kompletu wyniku i inne typy wydarzeń', () => {
    const bilans = bilansSezonu(
      [
        mecz(2, 1),
        mecz(null, null),
        mecz(2, null),
        mecz(null, 1),
        mecz(4, 0, true, 'sparing'),
        mecz(4, 0, true, 'turniej'),
      ],
      'mecz',
    );

    expect(bilans).toEqual({
      mecze: 1,
      wygrane: 1,
      remisy: 0,
      porazki: 0,
      bramkiZdobyte: 2,
      bramkiStracone: 1,
    });
  });

  it('sparingi liczy osobno od meczów', () => {
    const wiersze = [mecz(2, 1), mecz(5, 0, true, 'sparing'), mecz(0, 3, true, 'sparing')];

    expect(bilansSezonu(wiersze, 'mecz').mecze).toBe(1);
    expect(bilansSezonu(wiersze, 'sparing')).toEqual({
      mecze: 2,
      wygrane: 1,
      remisy: 0,
      porazki: 1,
      bramkiZdobyte: 5,
      bramkiStracone: 3,
    });
  });

  it('bez wyników zwraca pusty bilans i 0%', () => {
    expect(bilansSezonu([], 'mecz')).toEqual(PUSTY_BILANS);
    expect(bilansSezonu([mecz(null, null)], 'mecz')).toEqual(PUSTY_BILANS);
    expect(procentWygranych(PUSTY_BILANS)).toBe(0);
  });

  it('zaokrągla procent wygranych do całości', () => {
    expect(procentWygranych(bilansSezonu([mecz(1, 0), mecz(0, 1), mecz(0, 1)], 'mecz'))).toBe(33);
    expect(procentWygranych(bilansSezonu([mecz(1, 0), mecz(1, 0), mecz(0, 1)], 'mecz'))).toBe(67);
  });
});
