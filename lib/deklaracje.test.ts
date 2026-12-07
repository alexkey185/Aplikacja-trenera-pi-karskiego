import { describe, expect, it } from 'vitest';
import {
  POWODY_NIEOBECNOSCI,
  POWODY_VALUES,
  POWOD_LABEL,
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  etykietaLicznika,
  jestStatusemDeklaracji,
  podsumujDeklaracje,
} from './deklaracje';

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

describe('jestStatusemDeklaracji', () => {
  it('akceptuje wyłącznie wartości z CHECK', () => {
    expect(jestStatusemDeklaracji('obecny')).toBe(true);
    expect(jestStatusemDeklaracji('nieobecny')).toBe(true);
  });

  it('odrzuca wszystko inne (null, undefined, stare statusy zgłoszeń)', () => {
    expect(jestStatusemDeklaracji('zgloszone')).toBe(false);
    expect(jestStatusemDeklaracji('zaakceptowane')).toBe(false);
    expect(jestStatusemDeklaracji('OBECNY')).toBe(false);
    expect(jestStatusemDeklaracji(null)).toBe(false);
    expect(jestStatusemDeklaracji(undefined)).toBe(false);
    expect(jestStatusemDeklaracji(1)).toBe(false);
  });

  it('zawęża typ — po sprawdzeniu można indeksować mapy statusów', () => {
    const status: unknown = 'nieobecny';
    if (jestStatusemDeklaracji(status)) {
      expect(STATUS_DEKLARACJI_LABEL[status]).toBe('Nieobecny');
      expect(STATUS_DEKLARACJI_KLASA[status]).toContain('text-danger-soft');
    }
  });
});

describe('podsumujDeklaracje', () => {
  it('liczy oba statusy osobno', () => {
    expect(podsumujDeklaracje(['obecny', 'obecny', 'nieobecny'])).toEqual({
      obecni: 2,
      nieobecni: 1,
    });
  });

  it('pomija nieznane statusy i puste listy', () => {
    expect(podsumujDeklaracje(['zaakceptowane', 'obecny'])).toEqual({ obecni: 1, nieobecni: 0 });
    expect(podsumujDeklaracje([])).toEqual({ obecni: 0, nieobecni: 0 });
  });
});

describe('etykietaLicznika', () => {
  it('odmienia rzeczownik po liczbie', () => {
    expect(etykietaLicznika('obecny', 1)).toBe('1 obecny');
    expect(etykietaLicznika('obecny', 3)).toBe('3 obecnych');
    expect(etykietaLicznika('nieobecny', 1)).toBe('1 nieobecny');
    expect(etykietaLicznika('nieobecny', 5)).toBe('5 nieobecnych');
  });
});
