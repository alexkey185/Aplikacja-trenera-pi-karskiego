import { describe, expect, it } from 'vitest';
import { CZASY_TRWANIA_WYDARZENIA, formatujPrzedzialGodzin } from './przedzial-godzin';

describe('formatujPrzedzialGodzin', () => {
  it('bez czasu trwania zwraca samą godzinę startu', () => {
    expect(formatujPrzedzialGodzin('17:00', null)).toBe('17:00');
    expect(formatujPrzedzialGodzin('17:00', undefined)).toBe('17:00');
    expect(formatujPrzedzialGodzin('17:00')).toBe('17:00');
  });

  it('dokłada godzinę końca z półpauzą bez spacji', () => {
    expect(formatujPrzedzialGodzin('17:00', 60)).toBe('17:00\u201318:00');
    expect(formatujPrzedzialGodzin('17:00', 75)).toBe('17:00\u201318:15');
    expect(formatujPrzedzialGodzin('17:00', 90)).toBe('17:00\u201318:30');
  });

  it('normalizuje godzinę z sekundami (HH:MM:SS)', () => {
    expect(formatujPrzedzialGodzin('17:00:00', 90)).toBe('17:00\u201318:30');
    expect(formatujPrzedzialGodzin('17:00:00', null)).toBe('17:00');
  });

  it('przechodzi przez północ, nie pokazując „24:30”', () => {
    expect(formatujPrzedzialGodzin('23:00', 90)).toBe('23:00\u201300:30');
    expect(formatujPrzedzialGodzin('23:45', 60)).toBe('23:45\u201300:45');
  });

  it('traktuje zero i wartości ujemne jak brak czasu trwania', () => {
    expect(formatujPrzedzialGodzin('18:00', 0)).toBe('18:00');
    expect(formatujPrzedzialGodzin('18:00', -30)).toBe('18:00');
  });

  it('nie wywraca się na nieczytelnej godzinie', () => {
    expect(formatujPrzedzialGodzin('', 90)).toBe('');
    expect(formatujPrzedzialGodzin('xx:yy', 90)).toBe('xx:yy');
  });

  it('lista dozwolonych wartości to 60, 75 i 90 minut', () => {
    expect([...CZASY_TRWANIA_WYDARZENIA]).toEqual([60, 75, 90]);
  });
});
