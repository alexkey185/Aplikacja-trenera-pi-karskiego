import { describe, expect, it } from 'vitest';
import {
  czyBrzegZakresu,
  czyWZakresie,
  czyZakresGotowy,
  dniZakresu,
  domknijZakres,
  klikDnia,
  opisDni,
} from './zakres-dat';

const DZIS = '2026-12-11';
const PUSTY = { od: '', doDnia: '' };

describe('klikDnia', () => {
  it('pierwsze dotkniecie zaczyna nowy zakres', () => {
    expect(klikDnia(PUSTY, '2026-12-16')).toEqual({ od: '2026-12-16', doDnia: '' });
  });

  it('drugie dotkniecie domyka zakres', () => {
    const poPierwszym = klikDnia(PUSTY, '2026-12-16');
    expect(klikDnia(poPierwszym, '2027-01-03')).toEqual({
      od: '2026-12-16',
      doDnia: '2027-01-03',
    });
  });

  it('ten sam dzien dwa razy daje przerwe jednodniowa', () => {
    const poPierwszym = klikDnia(PUSTY, '2026-12-16');
    expect(klikDnia(poPierwszym, '2026-12-16')).toEqual({
      od: '2026-12-16',
      doDnia: '2026-12-16',
    });
  });

  it('dzien przed poczatkiem zaczyna nowy zakres, nie odwraca go', () => {
    const poPierwszym = klikDnia(PUSTY, '2026-12-16');
    expect(klikDnia(poPierwszym, '2026-12-10')).toEqual({ od: '2026-12-10', doDnia: '' });
  });

  it('dotkniecie gotowego zakresu zaczyna nowy', () => {
    const gotowy = { od: '2026-12-16', doDnia: '2027-01-03' };
    expect(klikDnia(gotowy, '2027-02-01')).toEqual({ od: '2027-02-01', doDnia: '' });
    // Nawet gdy nowy dzien wpada w stary zakres — wybor zaczyna sie od nowa.
    expect(klikDnia(gotowy, '2026-12-20')).toEqual({ od: '2026-12-20', doDnia: '' });
  });

  it('zakres przechodzi przez przelom roku', () => {
    const poPierwszym = klikDnia(PUSTY, '2026-12-16');
    expect(klikDnia(poPierwszym, '2027-01-03')).toEqual({
      od: '2026-12-16',
      doDnia: '2027-01-03',
    });
  });
});

describe('domknijZakres', () => {
  it('brak konca to przerwa jednodniowa', () => {
    expect(domknijZakres({ od: '2026-12-16', doDnia: '' }, DZIS)).toEqual({
      od: '2026-12-16',
      doDnia: '2026-12-16',
    });
  });

  it('brak obu dat to dzisiaj', () => {
    expect(domknijZakres(PUSTY, DZIS)).toEqual({ od: DZIS, doDnia: DZIS });
  });

  it('gotowy zakres zostaje bez zmian', () => {
    const gotowy = { od: '2026-12-16', doDnia: '2027-01-03' };
    expect(domknijZakres(gotowy, DZIS)).toBe(gotowy);
  });
});

describe('czyZakresGotowy i czyWZakresie', () => {
  const gotowy = { od: '2026-12-16', doDnia: '2027-01-03' };

  it('zakres jest gotowy tylko z oboma datami', () => {
    expect(czyZakresGotowy(gotowy)).toBe(true);
    expect(czyZakresGotowy({ od: '2026-12-16', doDnia: '' })).toBe(false);
    expect(czyZakresGotowy(PUSTY)).toBe(false);
  });

  it('oba krance naleza do zakresu', () => {
    expect(czyWZakresie(gotowy, '2026-12-16')).toBe(true);
    expect(czyWZakresie(gotowy, '2027-01-03')).toBe(true);
    expect(czyWZakresie(gotowy, '2026-12-25')).toBe(true);
    expect(czyWZakresie(gotowy, '2026-12-15')).toBe(false);
    expect(czyWZakresie(gotowy, '2027-01-04')).toBe(false);
  });

  it('zakres w trakcie wyboru nie podswietla dni', () => {
    expect(czyWZakresie({ od: '2026-12-16', doDnia: '' }, '2026-12-16')).toBe(false);
  });

  it('brzegi to poczatek i koniec', () => {
    expect(czyBrzegZakresu(gotowy, '2026-12-16')).toBe(true);
    expect(czyBrzegZakresu(gotowy, '2027-01-03')).toBe(true);
    expect(czyBrzegZakresu(gotowy, '2026-12-25')).toBe(false);
  });

  it('wybrany poczatek juz jest brzegiem, zanim padnie koniec', () => {
    const wTrakcie = { od: '2026-12-16', doDnia: '' };
    expect(czyBrzegZakresu(wTrakcie, '2026-12-16')).toBe(true);
    expect(czyBrzegZakresu(wTrakcie, '2026-12-17')).toBe(false);
  });
});

describe('dniZakresu', () => {
  it('liczy oba krance', () => {
    expect(dniZakresu({ od: '2026-12-16', doDnia: '2026-12-16' })).toBe(1);
    expect(dniZakresu({ od: '2026-12-16', doDnia: '2027-01-03' })).toBe(19);
  });

  it('zakres przez przelom czasu letniego nie gubi dnia', () => {
    // 25.10.2026 w Polsce zegar cofa sie o godzine (doba ma 25 h).
    expect(dniZakresu({ od: '2026-10-24', doDnia: '2026-10-26' })).toBe(3);
  });

  it('niekompletny zakres liczy jeden dzien', () => {
    expect(dniZakresu({ od: '2026-12-16', doDnia: '' })).toBe(1);
    expect(dniZakresu(PUSTY)).toBe(1);
  });

  it('smieciowa data nie wywraca licznika', () => {
    expect(dniZakresu({ od: '2026-12-16', doDnia: 'koniec' })).toBe(1);
  });
});

describe('opisDni', () => {
  it('odmienia slowo dzien', () => {
    expect(opisDni(1)).toBe('1 dzień');
    expect(opisDni(2)).toBe('2 dni');
    expect(opisDni(19)).toBe('19 dni');
  });
});
