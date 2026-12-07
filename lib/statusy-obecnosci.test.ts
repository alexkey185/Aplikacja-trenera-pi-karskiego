import { describe, expect, it } from 'vitest';
import { ETYKIETA_OBECNOSCI, naStatusObecnosci } from './statusy-obecnosci';

describe('naStatusObecnosci', () => {
  it('zostawia dwa biezace statusy bez zmian', () => {
    expect(naStatusObecnosci('obecny')).toBe('obecny');
    expect(naStatusObecnosci('nieobecny')).toBe('nieobecny');
  });

  it('scala historyczny „spozniony” z obecnoscia', () => {
    expect(naStatusObecnosci('spozniony')).toBe('obecny');
  });

  it('scala „usprawiedliwiony” z nieobecnoscia', () => {
    expect(naStatusObecnosci('usprawiedliwiony')).toBe('nieobecny');
  });

  it('brak wpisu i nieznana wartosc daja null', () => {
    expect(naStatusObecnosci(null)).toBeNull();
    expect(naStatusObecnosci(undefined)).toBeNull();
    expect(naStatusObecnosci('brak')).toBeNull();
    expect(naStatusObecnosci('')).toBeNull();
  });
});

describe('ETYKIETA_OBECNOSCI', () => {
  it('ma etykiety dla obu stanow', () => {
    expect(ETYKIETA_OBECNOSCI).toEqual({ obecny: 'Obecny', nieobecny: 'Nieobecny' });
  });
});
