import { describe, expect, it } from 'vitest';
import { inicjalyZawodnika } from './inicjaly';

describe('inicjalyZawodnika', () => {
  it('składa pierwsze litery imienia i nazwiska', () => {
    expect(inicjalyZawodnika('Jan', 'Nowak')).toBe('JN');
  });

  it('podnosi litery do wielkich, gdy dane przyszły z małej', () => {
    expect(inicjalyZawodnika('jan', 'nowak')).toBe('JN');
  });

  it('zachowuje polskie znaki diakrytyczne', () => {
    expect(inicjalyZawodnika('Łukasz', 'Żak')).toBe('ŁŻ');
  });

  it('nie wywraca się na pustym nazwisku ani na spacjach z formularza', () => {
    expect(inicjalyZawodnika('Jan', '')).toBe('J');
    expect(inicjalyZawodnika('  Jan ', ' Nowak ')).toBe('JN');
  });
});
