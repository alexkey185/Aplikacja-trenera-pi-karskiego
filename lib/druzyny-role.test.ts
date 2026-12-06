import { describe, expect, it } from 'vitest';
import { resolveDruzynaRola } from './druzyny-role';

describe('resolveDruzynaRola', () => {
  it('właściciel drużyny jest zawsze adminem', () => {
    expect(resolveDruzynaRola(true, null)).toBe('admin');
    expect(resolveDruzynaRola(true, 'rodzic')).toBe('admin');
    expect(resolveDruzynaRola(true, 'trener')).toBe('admin');
  });

  it('rodzic pozostaje rodzicem (nie jest renderowany jako trener)', () => {
    expect(resolveDruzynaRola(false, 'rodzic')).toBe('rodzic');
  });

  it('role kadry przechodzą bez zmian', () => {
    expect(resolveDruzynaRola(false, 'admin')).toBe('admin');
    expect(resolveDruzynaRola(false, 'trener')).toBe('trener');
  });

  it('brak lub nieznana rola to fallback trenera (drużyna widoczna bez wpisu)', () => {
    expect(resolveDruzynaRola(false, null)).toBe('trener');
    expect(resolveDruzynaRola(false, undefined)).toBe('trener');
    expect(resolveDruzynaRola(false, '')).toBe('trener');
    expect(resolveDruzynaRola(false, 'wspolpracownik')).toBe('trener');
  });
});
