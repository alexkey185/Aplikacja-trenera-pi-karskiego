import { describe, expect, it } from 'vitest';
import {
  POWODY_NIEOBECNOSCI,
  POWODY_VALUES,
  POWOD_LABEL,
  STATUS_NIEOBECNOSCI_KLASA,
  STATUS_NIEOBECNOSCI_LABEL,
  jestStatusemNieobecnosci,
} from './nieobecnosci';

describe('POWODY_NIEOBECNOSCI', () => {
  it('wartości pasują do CHECK w bazie', () => {
    expect(POWODY_VALUES).toEqual(['choroba', 'wyjazd', 'sprawy_rodzinne', 'inne']);
  });

  it('każdy powód ma niepustą etykietę', () => {
    for (const powod of POWODY_NIEOBECNOSCI) {
      expect(powod.label.length).toBeGreaterThan(0);
      expect(POWOD_LABEL[powod.value]).toBe(powod.label);
    }
  });
});

describe('jestStatusemNieobecnosci', () => {
  it('akceptuje wyłącznie wartości z CHECK', () => {
    expect(jestStatusemNieobecnosci('zgloszone')).toBe(true);
    expect(jestStatusemNieobecnosci('zaakceptowane')).toBe(true);
    expect(jestStatusemNieobecnosci('odrzucone')).toBe(true);
  });

  it('odrzuca wszystko inne (null, undefined, inne napisy)', () => {
    expect(jestStatusemNieobecnosci('oczekujace')).toBe(false);
    expect(jestStatusemNieobecnosci('ZGLOSZONE')).toBe(false);
    expect(jestStatusemNieobecnosci(null)).toBe(false);
    expect(jestStatusemNieobecnosci(undefined)).toBe(false);
    expect(jestStatusemNieobecnosci(1)).toBe(false);
  });

  it('zawęża typ — po sprawdzeniu można indeksować mapy statusów', () => {
    const status: unknown = 'zaakceptowane';
    if (jestStatusemNieobecnosci(status)) {
      expect(STATUS_NIEOBECNOSCI_LABEL[status]).toBe('Zaakceptowane');
      expect(STATUS_NIEOBECNOSCI_KLASA[status]).toContain('text-ok-soft');
    }
  });
});

describe('etykiety statusów', () => {
  it('każdy status ma etykietę i klasę plakietki', () => {
    expect(Object.keys(STATUS_NIEOBECNOSCI_LABEL).sort()).toEqual([
      'odrzucone',
      'zaakceptowane',
      'zgloszone',
    ]);
    for (const klasa of Object.values(STATUS_NIEOBECNOSCI_KLASA)) {
      expect(klasa.length).toBeGreaterThan(0);
    }
  });
});
