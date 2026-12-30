import { describe, expect, it } from 'vitest';

import {
  FILTRY_TYPU,
  OPCJE_FILTRU_TYPU,
  normalizujFiltrTypu,
  parametrRpcTypu,
} from './statystyki-filtr';

describe('filtr rodzaju zajęć na /statystyki', () => {
  it('zna trzy wartości filtra', () => {
    expect([...FILTRY_TYPU]).toEqual(['all', 'trening', 'trening_motoryczny']);
    expect(OPCJE_FILTRU_TYPU.map((o) => o.label)).toEqual([
      'Wszystkie',
      'Trening',
      'Motoryczny',
    ]);
  });

  it('czyści parametr z adresu', () => {
    expect(normalizujFiltrTypu('all')).toBe('all');
    expect(normalizujFiltrTypu('trening')).toBe('trening');
    expect(normalizujFiltrTypu('trening_motoryczny')).toBe('trening_motoryczny');
  });

  it('nieznany albo pusty parametr wraca do „all”', () => {
    expect(normalizujFiltrTypu(null)).toBe('all');
    expect(normalizujFiltrTypu(undefined)).toBe('all');
    expect(normalizujFiltrTypu('')).toBe('all');
    expect(normalizujFiltrTypu('kardio')).toBe('all');
    expect(normalizujFiltrTypu('mecz')).toBe('all');
  });

  it('toleruje spacje i wielkość liter', () => {
    expect(normalizujFiltrTypu('  TRENING  ')).toBe('trening');
    expect(normalizujFiltrTypu('Trening_Motoryczny')).toBe('trening_motoryczny');
  });

  it('mapuje filtr na parametr RPC (all → null)', () => {
    expect(parametrRpcTypu('all')).toBeNull();
    expect(parametrRpcTypu('trening')).toBe('trening');
    expect(parametrRpcTypu('trening_motoryczny')).toBe('trening_motoryczny');
  });
});
