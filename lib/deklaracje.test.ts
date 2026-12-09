import { describe, expect, it } from 'vitest';
import {
  POWODY_NIEOBECNOSCI,
  POWODY_VALUES,
  POWOD_LABEL,
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  etykietaLicznika,
  jestStatusemDeklaracji,
  maFrekwencje,
  scalFrekwencje,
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

describe('scalFrekwencje', () => {
  it('liczy oba źródła w jednym przebiegu', () => {
    expect(
      scalFrekwencje({
        deklaracje: [
          { zawodnik_id: 1, status: 'obecny' },
          { zawodnik_id: 2, status: 'nieobecny' },
        ],
        obecnosci: [
          { zawodnik_id: 3, status: 'obecny' },
          { zawodnik_id: 4, status: 'nieobecny' },
        ],
      }),
    ).toEqual({ obecni: 2, nieobecni: 2 });
  });

  it('wpis trenera wygrywa z deklaracją rodzica', () => {
    // Sedno ustalenia z trenerem: rodzic zgłasza nieobecność (dziecko na
    // czerwono), dziecko przychodzi na trening i trener odhacza obecność →
    // w pigułce ma być jedno zielone, a nie jednocześnie czerwone i zielone.
    expect(
      scalFrekwencje({
        deklaracje: [{ zawodnik_id: 7, status: 'nieobecny' }],
        obecnosci: [{ zawodnik_id: 7, status: 'obecny' }],
      }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('trener może też odhaczyć nieobecność mimo deklaracji obecności', () => {
    expect(
      scalFrekwencje({
        deklaracje: [{ zawodnik_id: 7, status: 'obecny' }],
        obecnosci: [{ zawodnik_id: 7, status: 'nieobecny' }],
      }),
    ).toEqual({ obecni: 0, nieobecni: 1 });
  });

  it('każde dziecko trafia tylko do jednego segmentu pigułki', () => {
    const podsumowanie = scalFrekwencje({
      kadra: [1, 2],
      deklaracje: [
        { zawodnik_id: 1, status: 'obecny' },
        { zawodnik_id: 2, status: 'nieobecny' },
      ],
      obecnosci: [
        { zawodnik_id: 1, status: 'obecny' },
        { zawodnik_id: 2, status: 'nieobecny' },
      ],
    });
    expect(podsumowanie.obecni + podsumowanie.nieobecni).toBe(2);
    expect(podsumowanie.bezOdpowiedzi).toBeUndefined();
  });

  it('szary stan to kadra minus zawodnicy bez żadnego wpisu', () => {
    expect(
      scalFrekwencje({
        kadra: [1, 2, 3, 4, 5],
        deklaracje: [{ zawodnik_id: 1, status: 'obecny' }],
        obecnosci: [{ zawodnik_id: 2, status: 'obecny' }],
      }),
    ).toEqual({ obecni: 2, nieobecni: 0, bezOdpowiedzi: 3 });
  });

  it('nieznana kadra to brak szarego stanu, a nie „wszyscy bez odpowiedzi”', () => {
    // Zapytanie o kadrę może paść — brak danych nie może udawać alarmu.
    expect(
      scalFrekwencje({ deklaracje: [{ zawodnik_id: 1, status: 'obecny' }] }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('po starcie zajęć deklaracje się nie liczą, zostaje lista obecności', () => {
    // Deklaracja sprzed treningu nie jest dowodem obecności.
    expect(
      scalFrekwencje({
        kadra: [1, 2],
        deklaracje: [
          { zawodnik_id: 1, status: 'obecny' },
          { zawodnik_id: 2, status: 'obecny' },
        ],
        obecnosci: [{ zawodnik_id: 1, status: 'obecny' }],
        liczycDeklaracje: false,
      }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('historyczne statusy listy obecności sprowadza do dwóch stanów', () => {
    expect(
      scalFrekwencje({
        obecnosci: [
          { zawodnik_id: 1, status: 'spozniony' },
          { zawodnik_id: 2, status: 'usprawiedliwiony' },
          { zawodnik_id: 3, status: 'nieobecny' },
        ],
      }),
    ).toEqual({ obecni: 1, nieobecni: 2 });
  });

  it('nieznany status deklaracji jest pomijany, nie liczony jako nieobecność', () => {
    expect(
      scalFrekwencje({
        deklaracje: [
          { zawodnik_id: 1, status: 'zaakceptowane' },
          { zawodnik_id: 2, status: 'obecny' },
        ],
      }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('puste wejście daje zera — pigułka wtedy nie renderuje się wcale', () => {
    expect(scalFrekwencje()).toEqual({ obecni: 0, nieobecni: 0 });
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

describe('maFrekwencje', () => {
  it('pigułka pokazuje się także przy samym szarym stanie', () => {
    // „Nikt jeszcze nie odpowiedział” to informacja przed meczem, więc sam
    // `bezOdpowiedzi` wystarcza do wyrenderowania pigułki.
    expect(maFrekwencje({ obecni: 0, nieobecni: 0, bezOdpowiedzi: 18 })).toBe(true);
    expect(maFrekwencje({ obecni: 1, nieobecni: 0 })).toBe(true);
    expect(maFrekwencje({ obecni: 0, nieobecni: 2 })).toBe(true);
  });

  it('puste podsumowanie nie renderuje niczego', () => {
    expect(maFrekwencje(undefined)).toBe(false);
    expect(maFrekwencje({ obecni: 0, nieobecni: 0 })).toBe(false);
    expect(maFrekwencje({ obecni: 0, nieobecni: 0, bezOdpowiedzi: 0 })).toBe(false);
  });

  it('liczniki ujemne (po usunięciu zawodnika z kadry) nie tworzą pigułki', () => {
    expect(maFrekwencje({ obecni: -1, nieobecni: 0 })).toBe(false);
  });
});
