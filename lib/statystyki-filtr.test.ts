import { describe, expect, it } from 'vitest';

import {
  FILTRY_TYPU,
  OPCJE_FILTRU_TYPU,
  TYPY_MECZOWE,
  czyTypZajecPasuje,
  etykietaFiltruTypu,
  normalizujFiltrTypu,
} from './statystyki-filtr';

describe('filtr typu zajęć na /statystyki', () => {
  it('zna trzy wartości filtra', () => {
    expect([...FILTRY_TYPU]).toEqual(['wszystkie', 'treningi', 'mecze']);
    expect(OPCJE_FILTRU_TYPU.map((o) => o.label)).toEqual(['Wszystkie', 'Treningi', 'Mecze']);
    expect([...TYPY_MECZOWE]).toEqual(['mecz', 'sparing', 'turniej']);
  });

  it('czyści parametr z adresu', () => {
    expect(normalizujFiltrTypu('wszystkie')).toBe('wszystkie');
    expect(normalizujFiltrTypu('treningi')).toBe('treningi');
    expect(normalizujFiltrTypu('mecze')).toBe('mecze');
  });

  it('nieznany albo pusty parametr wraca do „wszystkie”', () => {
    expect(normalizujFiltrTypu(null)).toBe('wszystkie');
    expect(normalizujFiltrTypu(undefined)).toBe('wszystkie');
    expect(normalizujFiltrTypu('')).toBe('wszystkie');
    expect(normalizujFiltrTypu('kardio')).toBe('wszystkie');
    // Stare wartości z poprzedniego MVP nie mogą wywalić ekranu.
    expect(normalizujFiltrTypu('all')).toBe('wszystkie');
    expect(normalizujFiltrTypu('trening_motoryczny')).toBe('wszystkie');
  });

  it('toleruje spacje i wielkość liter', () => {
    expect(normalizujFiltrTypu('  TRENINGI  ')).toBe('treningi');
    expect(normalizujFiltrTypu('Mecze')).toBe('mecze');
  });

  it('„Treningi” to wyłącznie typ trening, „Mecze” to mecz, sparing i turniej', () => {
    expect(czyTypZajecPasuje('trening', 'treningi')).toBe(true);
    expect(czyTypZajecPasuje('mecz', 'treningi')).toBe(false);
    expect(czyTypZajecPasuje('trening_motoryczny', 'treningi')).toBe(false);

    for (const typ of ['mecz', 'sparing', 'turniej']) {
      expect(czyTypZajecPasuje(typ, 'mecze')).toBe(true);
    }
    expect(czyTypZajecPasuje('trening', 'mecze')).toBe(false);
    expect(czyTypZajecPasuje('trening_motoryczny', 'mecze')).toBe(false);

    // „Wszystkie” nie zawęża niczego — w tym zajęć motorycznych.
    for (const typ of ['trening', 'trening_motoryczny', 'mecz', 'sparing', 'turniej', 'inne']) {
      expect(czyTypZajecPasuje(typ, 'wszystkie')).toBe(true);
    }
  });

  it('etykiety filtra do raportów PDF/CSV', () => {
    expect(etykietaFiltruTypu('wszystkie')).toBe('Wszystkie zajęcia');
    expect(etykietaFiltruTypu('treningi')).toBe('Treningi');
    expect(etykietaFiltruTypu('mecze')).toBe('Mecze');
  });
});
