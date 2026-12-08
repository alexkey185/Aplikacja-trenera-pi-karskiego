import { describe, expect, it } from 'vitest';
import {
  NASZA_DRUZYNA_ZAPASOWA,
  PRZECIWNIK_ZAPASOWY,
  opisPary,
  paraMeczu,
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
