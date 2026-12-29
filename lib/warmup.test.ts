import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  NAGLOWEK_KLUCZA_WARMUP,
  NAGLOWEK_WARMUP_WEWNETRZNY,
  TRASY_WARMUP,
  czyTrasaWarmup,
  czyWarmup,
  czyWartoscWarmup,
  czyZadanieWarmup,
} from './warmup';

/**
 * Strażnik bezpieczeństwa warmupu z crona.
 *
 * Warmup omija weryfikację sesji, więc jego bramka (`x-warmup-key` ==
 * `WARMUP_SECRET`) musi być fail-closed: brak sekretu, brak klucza, inny klucz
 * albo inna długość → `false`. Te testy pilnują każdej z tych gałęzi.
 */

const SEKRET = 'sekret-crona-1234567890';

describe('czyWarmup (bramka klucza)', () => {
  const zapamietany = process.env.WARMUP_SECRET;

  beforeEach(() => {
    process.env.WARMUP_SECRET = SEKRET;
  });

  afterEach(() => {
    if (zapamietany === undefined) delete process.env.WARMUP_SECRET;
    else process.env.WARMUP_SECRET = zapamietany;
  });

  it('bez WARMUP_SECRET w env zawsze zwraca false (fail-closed)', () => {
    delete process.env.WARMUP_SECRET;
    expect(czyWarmup(SEKRET)).toBe(false);
    expect(czyWarmup('')).toBe(false);
    expect(czyWarmup(null)).toBe(false);
  });

  it('pusty WARMUP_SECRET też wyłącza warmup', () => {
    process.env.WARMUP_SECRET = '';
    expect(czyWarmup('')).toBe(false);
    expect(czyWarmup(SEKRET)).toBe(false);
  });

  it('brak nagłówka albo zły klucz → false', () => {
    expect(czyWarmup(null)).toBe(false);
    expect(czyWarmup(undefined)).toBe(false);
    expect(czyWarmup('')).toBe(false);
    expect(czyWarmup('nie-ten-sekret')).toBe(false);
  });

  it('klucz o innej długości → false (bez wyjątku z timingSafeEqual)', () => {
    expect(() => czyWarmup(SEKRET.slice(0, -1))).not.toThrow();
    expect(czyWarmup(SEKRET.slice(0, -1))).toBe(false);
    expect(czyWarmup(`${SEKRET}-dłuższy`)).toBe(false);
  });

  it('poprawny klucz → true', () => {
    expect(czyWarmup(SEKRET)).toBe(true);
  });
});

describe('zakres tras warmupu', () => {
  it('obejmuje wyłącznie /dashboard i /rodzic', () => {
    expect(TRASY_WARMUP).toEqual(['/dashboard', '/rodzic']);
    expect(czyTrasaWarmup('/dashboard')).toBe(true);
    expect(czyTrasaWarmup('/rodzic')).toBe(true);
    expect(czyTrasaWarmup('/rodzic/kalendarz')).toBe(false);
    expect(czyTrasaWarmup('/dashboard/xyz')).toBe(false);
    expect(czyTrasaWarmup('/kadra')).toBe(false);
    expect(czyTrasaWarmup('/')).toBe(false);
  });

  it('przepuszcza tylko GET i HEAD (POST nigdy nie omija auth)', () => {
    expect(czyZadanieWarmup('GET', '/dashboard')).toBe(true);
    expect(czyZadanieWarmup('HEAD', '/rodzic')).toBe(true);
    expect(czyZadanieWarmup('get', '/rodzic')).toBe(true);
    expect(czyZadanieWarmup('POST', '/dashboard')).toBe(false);
    expect(czyZadanieWarmup('PUT', '/rodzic')).toBe(false);
    expect(czyZadanieWarmup('DELETE', '/dashboard')).toBe(false);
    expect(czyZadanieWarmup('GET', '/ustawienia')).toBe(false);
  });
});

describe('nazwy nagłówków i wewnętrzny znacznik', () => {
  it('nazwy są stałe i małymi literami (jak w Headers)', () => {
    expect(NAGLOWEK_KLUCZA_WARMUP).toBe('x-warmup-key');
    expect(NAGLOWEK_WARMUP_WEWNETRZNY).toBe('x-talent-warmup');
  });

  it('wewnętrzny nagłówek uznajemy tylko przy dokładnej wartości "1"', () => {
    expect(czyWartoscWarmup('1')).toBe(true);
    expect(czyWartoscWarmup('true')).toBe(false);
    expect(czyWartoscWarmup('0')).toBe(false);
    expect(czyWartoscWarmup('')).toBe(false);
    expect(czyWartoscWarmup(null)).toBe(false);
    expect(czyWartoscWarmup(undefined)).toBe(false);
  });
});
