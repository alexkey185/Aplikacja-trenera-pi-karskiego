import { describe, expect, it } from 'vitest';
import {
  MAX_CYFR_W_WYNIKU,
  NASZA_DRUZYNA_ZAPASOWA,
  PRZECIWNIK_ZAPASOWY,
  normalizujWynik,
  opisPary,
  opisRezultatu,
  paraMeczu,
  wynikDlaNas,
} from './sezon-para';

const NASZA = 'KS Wielopole 2014';
const RYWAL = 'Piast Gliwice';

describe('paraMeczu', () => {
  it('mecz u siebie stawia naszą drużynę po lewej', () => {
    const para = paraMeczu({ naszaNazwa: NASZA, przeciwnik: RYWAL, isHome: true });

    expect(para).toEqual({ gospodarz: NASZA, gosc: RYWAL });
    expect(opisPary(para)).toBe('KS Wielopole 2014 vs Piast Gliwice');
  });

  it('mecz na wyjeździe stawia naszą drużynę po prawej', () => {
    const para = paraMeczu({ naszaNazwa: NASZA, przeciwnik: RYWAL, isHome: false });

    expect(para).toEqual({ gospodarz: RYWAL, gosc: NASZA });
    expect(opisPary(para)).toBe('Piast Gliwice vs KS Wielopole 2014');
  });

  it('brak `is_home` (stare wydarzenia) traktuje jak mecz u siebie', () => {
    expect(paraMeczu({ naszaNazwa: NASZA, przeciwnik: RYWAL, isHome: null })).toEqual({
      gospodarz: NASZA,
      gosc: RYWAL,
    });
    expect(paraMeczu({ naszaNazwa: NASZA, przeciwnik: RYWAL, isHome: undefined })).toEqual({
      gospodarz: NASZA,
      gosc: RYWAL,
    });
  });

  it('brak nazwy drużyny i przeciwnika nie zostawia pustych stron', () => {
    expect(paraMeczu({ naszaNazwa: null, przeciwnik: null, isHome: true })).toEqual({
      gospodarz: NASZA_DRUZYNA_ZAPASOWA,
      gosc: PRZECIWNIK_ZAPASOWY,
    });
    expect(paraMeczu({ naszaNazwa: '   ', przeciwnik: '', isHome: false })).toEqual({
      gospodarz: PRZECIWNIK_ZAPASOWY,
      gosc: NASZA_DRUZYNA_ZAPASOWA,
    });
  });

  it('przycina spacje wokół nazw', () => {
    expect(paraMeczu({ naszaNazwa: ` ${NASZA} `, przeciwnik: `  ${RYWAL}`, isHome: true })).toEqual({
      gospodarz: NASZA,
      gosc: RYWAL,
    });
  });
});

describe('wynikDlaNas', () => {
  it('na wyjeździe czyta wynik z drugiej kolumny (wygrana 1:3 jest zwycięstwem)', () => {
    // Przypadek z listy sezonu: „Legia Warszawa vs KS Wielopole 2014”, 1:3.
    const wynik = wynikDlaNas({ isHome: false, wynikGospodarzy: 1, wynikGosci: 3 });

    expect(wynik).toEqual({ nasze: 3, stracili: 1, rezultat: 'wygrana' });
    expect(opisRezultatu(wynik!.rezultat)).toBe('zwycięstwo');
  });

  it('u siebie czyta wynik z pierwszej kolumny', () => {
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: 2, wynikGosci: 0 })).toEqual({
      nasze: 2,
      stracili: 0,
      rezultat: 'wygrana',
    });
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: 0, wynikGosci: 2 })).toEqual({
      nasze: 0,
      stracili: 2,
      rezultat: 'porazka',
    });
  });

  it('wyjazdowa porażka i remis', () => {
    const porazka = wynikDlaNas({ isHome: false, wynikGospodarzy: 4, wynikGosci: 1 });
    expect(porazka).toEqual({ nasze: 1, stracili: 4, rezultat: 'porazka' });
    expect(opisRezultatu(porazka!.rezultat)).toBe('porażka');

    const remis = wynikDlaNas({ isHome: false, wynikGospodarzy: 1, wynikGosci: 1 });
    expect(remis).toEqual({ nasze: 1, stracili: 1, rezultat: 'remis' });
    expect(opisRezultatu(remis!.rezultat)).toBe('remis');
  });

  it('brak `is_home` (stare wydarzenia) liczy jak mecz u siebie', () => {
    expect(wynikDlaNas({ isHome: null, wynikGospodarzy: 1, wynikGosci: 3 })).toEqual({
      nasze: 1,
      stracili: 3,
      rezultat: 'porazka',
    });
  });

  it('bez kompletu wyniku nie ma czego kolorować', () => {
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: null, wynikGosci: null })).toBeNull();
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: 2, wynikGosci: null })).toBeNull();
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: null, wynikGosci: 1 })).toBeNull();
    expect(wynikDlaNas({ isHome: true, wynikGospodarzy: undefined, wynikGosci: 1 })).toBeNull();
  });
});

describe('normalizujWynik', () => {
  it('przepuszcza maksymalnie dwie cyfry', () => {
    expect(MAX_CYFR_W_WYNIKU).toBe(2);
    expect(normalizujWynik('1')).toBe('1');
    expect(normalizujWynik('12')).toBe('12');
    expect(normalizujWynik('123')).toBe('12');
    expect(normalizujWynik('9'.repeat(MAX_CYFR_W_WYNIKU + 3))).toBe('9'.repeat(MAX_CYFR_W_WYNIKU));
  });

  it('odrzuca wszystko, co nie jest cyfrą', () => {
    expect(normalizujWynik('a')).toBe('');
    expect(normalizujWynik('1a2')).toBe('12');
    expect(normalizujWynik('-1')).toBe('1');
    expect(normalizujWynik('1,5')).toBe('15');
    expect(normalizujWynik(' 3 ')).toBe('3');
  });

  it('nie zostawia wiodących zer', () => {
    expect(normalizujWynik('0')).toBe('0');
    expect(normalizujWynik('00')).toBe('0');
    expect(normalizujWynik('07')).toBe('7');
    expect(normalizujWynik('010')).toBe('10');
  });
});
