import { describe, expect, it } from 'vitest';
import {
  POWODY_NIEOBECNOSCI,
  POWODY_VALUES,
  POWOD_LABEL,
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  etykietaLicznika,
  etykietaPowoduNieobecnosci,
  jestStatusemDeklaracji,
  maFrekwencje,
  ostatniZapis,
  powodNieobecnosci,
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

describe('powodNieobecnosci', () => {
  it('przepuszcza powody z CHECK w bazie', () => {
    for (const powod of POWODY_VALUES) {
      expect(powodNieobecnosci(powod)).toBe(powod);
    }
  });

  it('brak powodu nie blokuje zgłoszenia — to nie błąd', () => {
    // Rodzic przełącza „Obecny” → „Nieobecny” jednym kliknięciem; powód
    // uzupełnia później (albo nigdy), więc puste pole musi być dozwolone.
    expect(powodNieobecnosci(null)).toBeNull();
    expect(powodNieobecnosci(undefined)).toBeNull();
    expect(powodNieobecnosci('')).toBeNull();
  });

  it('śmieci z formularza sprowadza do braku powodu', () => {
    // Nie przepuszczamy wartości spoza listy — CHECK w bazie i tak by je odbił,
    // a użytkownik dostałby techniczny błąd zamiast zapisanej nieobecności.
    expect(powodNieobecnosci('grypa')).toBeNull();
    expect(powodNieobecnosci('choroba; drop table')).toBeNull();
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

  it('ostatni zapis wygrywa w drugą stronę — rodzic poprawił po trenerze', () => {
    // Trener odhaczył nieobecność przed zajęciami, rodzic zmienił zdanie na
    // „będzie” później → pigułka ma pokazać zielone, bo to nowszy zapis.
    expect(
      scalFrekwencje({
        deklaracje: [
          { zawodnik_id: 7, status: 'obecny', zapisano: '2026-12-10T10:05:00.000Z' },
        ],
        obecnosci: [
          { zawodnik_id: 7, status: 'nieobecny', zapisano: '2026-12-10T10:00:00.000Z' },
        ],
      }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('trener po rodzicu wygrywa swoim nowszym zapisem', () => {
    expect(
      scalFrekwencje({
        deklaracje: [
          { zawodnik_id: 7, status: 'nieobecny', zapisano: '2026-12-10T10:00:00.000Z' },
        ],
        obecnosci: [
          { zawodnik_id: 7, status: 'obecny', zapisano: '2026-12-10T10:05:00.000Z' },
        ],
      }),
    ).toEqual({ obecni: 1, nieobecni: 0 });
  });

  it('puste wejście daje zera — pigułka wtedy nie renderuje się wcale', () => {
    expect(scalFrekwencje()).toEqual({ obecni: 0, nieobecni: 0 });
  });
});

describe('ostatniZapis', () => {
  const trener = (status: string, zapisano?: string | null) => ({ status, zapisano });
  const rodzic = (status: string, zapisano?: string | null) => ({ status, zapisano });

  it('z jednym źródłem zwraca jego status i autora', () => {
    expect(ostatniZapis({ trenera: trener('obecny') })).toEqual({
      status: 'obecny',
      zrodlo: 'trener',
      zapisano: null,
    });
    expect(ostatniZapis({ rodzica: rodzic('nieobecny') })).toEqual({
      status: 'nieobecny',
      zrodlo: 'rodzic',
      zapisano: null,
    });
    expect(ostatniZapis()).toBeNull();
    expect(ostatniZapis({ trenera: null, rodzica: null })).toBeNull();
  });

  it('nowszy zapis rodzica wygrywa z wpisem trenera', () => {
    expect(
      ostatniZapis({
        trenera: trener('nieobecny', '2026-12-10T09:00:00.000Z'),
        rodzica: rodzic('obecny', '2026-12-10T09:30:00.000Z'),
      }),
    ).toEqual({ status: 'obecny', zrodlo: 'rodzic', zapisano: '2026-12-10T09:30:00.000Z' });
  });

  it('nowszy wpis trenera wygrywa z deklaracją rodzica', () => {
    expect(
      ostatniZapis({
        trenera: trener('obecny', '2026-12-10T09:30:00.000Z'),
        rodzica: rodzic('nieobecny', '2026-12-10T09:00:00.000Z'),
      }),
    ).toEqual({ status: 'obecny', zrodlo: 'trener', zapisano: '2026-12-10T09:30:00.000Z' });
  });

  it('bez znaczników czasu zostaje dawna reguła — wygrywa trener', () => {
    // Baza sprzed migracji `obecnosc.updated_at` (albo ręczny wpis bez czasu)
    // nie pozwala ustalić kolejności, więc nie zmieniamy zachowania.
    expect(
      ostatniZapis({ trenera: trener('obecny'), rodzica: rodzic('nieobecny') }),
    ).toEqual({ status: 'obecny', zrodlo: 'trener', zapisano: null });
  });

  it('brak czasu po jednej stronie nie przewraca reguły', () => {
    // Data zapisu rodzica bez znacznika trenera: nie da się porównać → trener.
    expect(
      ostatniZapis({
        trenera: trener('nieobecny', null),
        rodzica: rodzic('obecny', '2026-12-10T09:30:00.000Z'),
      }),
    ).toEqual({ status: 'nieobecny', zrodlo: 'trener', zapisano: null });

    // Śmieć zamiast ISO (stary cache) też nie może wywrócić listy.
    expect(
      ostatniZapis({
        trenera: trener('obecny', '2026-12-10T09:00:00.000Z'),
        rodzica: rodzic('nieobecny', 'nie-wiem-kiedy'),
      }),
    ).toEqual({ status: 'obecny', zrodlo: 'trener', zapisano: '2026-12-10T09:00:00.000Z' });
  });

  it('identyczny czas rozstrzyga na rzecz trenera', () => {
    expect(
      ostatniZapis({
        trenera: trener('obecny', '2026-12-10T09:00:00.000Z'),
        rodzica: rodzic('nieobecny', '2026-12-10T09:00:00.000Z'),
      }),
    ).toEqual({ status: 'obecny', zrodlo: 'trener', zapisano: '2026-12-10T09:00:00.000Z' });
  });

  it('nieznany status jednego źródła nie blokuje drugiego', () => {
    expect(
      ostatniZapis({
        trenera: trener('spozniony', '2026-12-10T09:00:00.000Z'),
        rodzica: rodzic('zaakceptowane', '2026-12-10T09:30:00.000Z'),
      }),
    ).toEqual({ status: 'obecny', zrodlo: 'trener', zapisano: '2026-12-10T09:00:00.000Z' });
    expect(
      ostatniZapis({
        trenera: trener('bzdura'),
        rodzica: rodzic('zaakceptowane'),
      }),
    ).toBeNull();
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

/**
 * Zgłoszenie trenera (grudzień 2026): „w przypadku gdy rodzic zgłosi
 * nieobecność z wybranym powodem, u trenera ma się powód wyświetlić”.
 * Wiersz listy mówił samo „Nieobecny”, więc trener nie wiedział, czy dziecko
 * jest chore, czy wyjechało — powód był widoczny tylko u rodzica.
 */
describe('etykietaPowoduNieobecnosci', () => {
  it('pokazuje powód przy widocznej nieobecności', () => {
    expect(etykietaPowoduNieobecnosci('nieobecny', 'choroba')).toBe('Choroba');
    expect(etykietaPowoduNieobecnosci('nieobecny', 'wyjazd')).toBe('Wyjazd');
    expect(etykietaPowoduNieobecnosci('nieobecny', 'sprawy_rodzinne')).toBe(
      'Sprawy rodzinne',
    );
    expect(etykietaPowoduNieobecnosci('nieobecny', 'inne')).toBe('Inne');
  });

  it('milczy przy obecności — powód po korekcie trenera już nie obowiązuje', () => {
    expect(etykietaPowoduNieobecnosci('obecny', 'choroba')).toBeNull();
  });

  it('milczy bez powodu i bez statusu', () => {
    // Nieobecność bez powodu jest dozwolona — nie może renderować „Inne”.
    expect(etykietaPowoduNieobecnosci('nieobecny', null)).toBeNull();
    expect(etykietaPowoduNieobecnosci('nieobecny', undefined)).toBeNull();
    expect(etykietaPowoduNieobecnosci('nieobecny', '')).toBeNull();
    expect(etykietaPowoduNieobecnosci('nieodnotowano', 'choroba')).toBeNull();
    expect(etykietaPowoduNieobecnosci(null, 'choroba')).toBeNull();
  });

  it('nie przepuszcza wartości spoza listy powodów', () => {
    // Stary cache albo ręczny wpis w bazie nie może wyświetlić śmiecia.
    expect(etykietaPowoduNieobecnosci('nieobecny', 'grypa')).toBeNull();
  });
});
