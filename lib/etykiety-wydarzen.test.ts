import { describe, expect, it } from 'vitest';

import {
  komunikatDodania,
  komunikatZapisania,
  NAZWA_TYPU_WYDARZENIA,
  SKROT_TYPU_WYDARZENIA,
} from './etykiety-wydarzen';

describe('etykiety wydarzeń', () => {
  it('po zapisie mówi o typie, a nie zawsze o treningu', () => {
    expect(komunikatZapisania('trening')).toBe('Trening zapisany');
    expect(komunikatZapisania('trening_motoryczny')).toBe('Trening motoryczny zapisany');
    expect(komunikatZapisania('mecz')).toBe('Mecz zapisany');
    expect(komunikatZapisania('sparing')).toBe('Sparing zapisany');
    expect(komunikatZapisania('turniej')).toBe('Turniej zapisany');
  });

  it('po dodaniu mówi o typie', () => {
    expect(komunikatDodania('trening')).toBe('Trening dodany');
    expect(komunikatDodania('trening_motoryczny')).toBe('Trening motoryczny dodany');
    expect(komunikatDodania('mecz')).toBe('Mecz dodany');
    expect(komunikatDodania('sparing')).toBe('Sparing dodany');
    expect(komunikatDodania('turniej')).toBe('Turniej dodany');
  });

  it('nieznany typ dostaje komunikat ogólny w poprawnej formie', () => {
    expect(komunikatZapisania('')).toBe('Wydarzenie zapisane');
    expect(komunikatZapisania('trening_halowy')).toBe('Wydarzenie zapisane');
    expect(komunikatDodania('')).toBe('Wydarzenie dodane');
  });

  it('każdy typ z bazy ma polską nazwę', () => {
    expect(Object.keys(NAZWA_TYPU_WYDARZENIA).sort()).toEqual([
      'mecz',
      'sparing',
      'trening',
      'trening_motoryczny',
      'turniej',
    ]);
  });

  it('motoryczny nie wycieka jako surowy klucz i ma własny skrót', () => {
    expect(NAZWA_TYPU_WYDARZENIA.trening_motoryczny).toBe('Trening motoryczny');
    expect(NAZWA_TYPU_WYDARZENIA.trening_motoryczny).not.toContain('_');
    expect(SKROT_TYPU_WYDARZENIA.trening_motoryczny).toBe('Mot');
    expect(SKROT_TYPU_WYDARZENIA.trening).toBe('Tre');
  });
});
