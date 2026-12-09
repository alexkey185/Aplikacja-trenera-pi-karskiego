import { describe, expect, it } from 'vitest';
import {
  POWODY_NIEOBECNOSCI,
  POWODY_VALUES,
  POWOD_LABEL,
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  etykietaLicznika,
  jestStatusemDeklaracji,
  maDeklaracje,
  podsumujDeklaracje,
  policzBezOdpowiedzi,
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

describe('policzBezOdpowiedzi', () => {
  it('liczy kadrę minus zgłoszenia', () => {
    expect(policzBezOdpowiedzi({ obecni: 7, nieobecni: 1 }, 18)).toBe(10);
  });

  it('bez żadnej deklaracji cała kadra jest bez odpowiedzi', () => {
    expect(policzBezOdpowiedzi({ obecni: 0, nieobecni: 0 }, 18)).toBe(18);
    expect(policzBezOdpowiedzi(undefined, 5)).toBe(5);
  });

  it('nie schodzi poniżej zera, gdy zgłoszeń jest więcej niż kadra', () => {
    // Deklarację może złożyć ktoś, kto wypadł z kadry już po zgłoszeniu —
    // ujemna liczba w pigułce wyglądałaby jak błąd.
    expect(policzBezOdpowiedzi({ obecni: 9, nieobecni: 4 }, 10)).toBe(0);
  });

  it('nieznana kadra to zero, a nie „wszyscy bez odpowiedzi”', () => {
    // Zapytanie o kadrę może paść — brak danych nie może udawać alarmu.
    expect(policzBezOdpowiedzi({ obecni: 0, nieobecni: 0 }, 0)).toBe(0);
    expect(policzBezOdpowiedzi({ obecni: 0, nieobecni: 0 }, null)).toBe(0);
    expect(policzBezOdpowiedzi({ obecni: 0, nieobecni: 0 }, undefined)).toBe(0);
    expect(policzBezOdpowiedzi({ obecni: 0, nieobecni: 0 }, Number.NaN)).toBe(0);
  });
});

describe('maDeklaracje', () => {
  it('pigułka pokazuje się także przy samym szarym stanie', () => {
    // „Nikt jeszcze nie odpowiedział” to informacja przed meczem, więc sam
    // `bezOdpowiedzi` wystarcza do wyrenderowania pigułki.
    expect(maDeklaracje({ obecni: 0, nieobecni: 0, bezOdpowiedzi: 18 })).toBe(true);
    expect(maDeklaracje({ obecni: 1, nieobecni: 0 })).toBe(true);
    expect(maDeklaracje({ obecni: 0, nieobecni: 2 })).toBe(true);
  });

  it('puste podsumowanie nie renderuje niczego', () => {
    expect(maDeklaracje(undefined)).toBe(false);
    expect(maDeklaracje({ obecni: 0, nieobecni: 0 })).toBe(false);
    expect(maDeklaracje({ obecni: 0, nieobecni: 0, bezOdpowiedzi: 0 })).toBe(false);
  });
});
