import { describe, expect, it } from 'vitest';
import { znacznikDnia } from './rodzic-czas';

// 6 grudnia 2026, 10:00 czasu warszawskiego (CET, UTC+1).
const TERAZ = new Date('2026-12-06T10:00:00+01:00');

describe('znacznikDnia', () => {
  it('oznacza dzisiejsze zajęcia jako pilne', () => {
    expect(znacznikDnia('2026-12-06', '18:00', TERAZ)).toEqual({
      etykieta: 'dziś',
      pilny: true,
    });
  });

  it('mówi „trwa”, gdy zajęcia już się zaczęły i jeszcze nie skończyły', () => {
    expect(znacznikDnia('2026-12-06', '09:30', TERAZ)).toEqual({
      etykieta: 'trwa',
      pilny: true,
    });
    // 120 minut po starcie etykieta „trwa” znika.
    expect(znacznikDnia('2026-12-06', '08:00', TERAZ)).toEqual({
      etykieta: 'dziś',
      pilny: true,
    });
  });

  it('rozpoznaje jutro', () => {
    expect(znacznikDnia('2026-12-07', '07:30', TERAZ)).toEqual({
      etykieta: 'jutro',
      pilny: false,
    });
  });

  it('liczy dni do tygodnia i milczy dalej', () => {
    expect(znacznikDnia('2026-12-09', '18:00', TERAZ)?.etykieta).toBe('za 3 dni');
    expect(znacznikDnia('2026-12-13', '18:00', TERAZ)?.etykieta).toBe('za 7 dni');
    expect(znacznikDnia('2026-12-20', '18:00', TERAZ)).toBeNull();
    expect(znacznikDnia('2026-11-30', '18:00', TERAZ)).toBeNull();
  });

  it('przechodzi przez granicę miesiąca i roku', () => {
    const sylwester = new Date('2026-12-31T09:00:00+01:00');
    expect(znacznikDnia('2027-01-01', '10:00', sylwester)?.etykieta).toBe('jutro');
    expect(znacznikDnia('2027-01-03', '10:00', sylwester)?.etykieta).toBe('za 3 dni');
  });

  it('liczy „dziś” w strefie Warszawy, a nie serwera (UTC)', () => {
    // 23:30 UTC 6 grudnia to już 00:30 7 grudnia w Warszawie.
    const poPolnocy = new Date('2026-12-06T23:30:00Z');
    expect(znacznikDnia('2026-12-07', '08:00', poPolnocy)).toEqual({
      etykieta: 'dziś',
      pilny: true,
    });
    expect(znacznikDnia('2026-12-06', '08:00', poPolnocy)).toBeNull();
  });

  it('zwraca null dla nieprawidłowej daty lub godziny', () => {
    expect(znacznikDnia('2026-12-06', '', TERAZ)).toBeNull();
    expect(znacznikDnia('06.12.2026', '18:00', TERAZ)).toBeNull();
  });
});
