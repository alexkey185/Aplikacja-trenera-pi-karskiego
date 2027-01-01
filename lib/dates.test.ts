import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildISO,
  daysInMonth,
  firstWeekdayMon,
  formatDataKrotka,
  formatDisplay,
  formatDzienGodzinaPL,
  formatDzienMiesiacPL,
  formatMiesiac,
  formatShort,
  getDzisISO,
  getMonday,
  isEventStartPassed,
  isValidISO,
  oknoSiedmiuDni,
  pad2,
  parseISO,
  toISO,
} from '@/lib/dates';

// Uwaga: funkcje w lib/dates.ts operują na lokalnej strefie (poza
// isEventStartPassed, który celowo liczy w Europe/Warsaw), więc testy
// nie zakładają konkretnego TZ maszyny.
describe('formatowanie dat', () => {
  it('pad2 dopełnia do dwóch cyfr', () => {
    expect(pad2(3)).toBe('03');
    expect(pad2(11)).toBe('11');
  });

  it('toISO zwraca lokalną datę w formacie YYYY-MM-DD', () => {
    expect(toISO(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toISO(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('parseISO czyta datę jako północ lokalną', () => {
    const d = parseISO('2026-03-10');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(2);
    expect(d.getDate()).toBe(10);
    expect(d.getHours()).toBe(0);
  });

  it('formatDisplay daje DD.MM.YYYY, a formatShort DD.MM', () => {
    expect(formatDisplay('2026-03-10')).toBe('10.03.2026');
    expect(formatShort('2026-03-10')).toBe('10.03');
  });

  it('formatDisplay zwraca pusty string dla pustego wejścia', () => {
    expect(formatDisplay('')).toBe('');
  });

  it('formatMiesiac zwraca polską nazwę z wielkiej litery', () => {
    expect(formatMiesiac('2026-03-10')).toBe('Marzec 2026');
  });

  it('formatDataKrotka zwraca dzień i miesiąc słownie', () => {
    expect(formatDataKrotka('2026-03-10')).toContain('marca');
    expect(formatDataKrotka('2026-03-10')).toContain('10');
  });

  it('formatDzienGodzinaPL łączy datę i godzinę w jednym napisie', () => {
    expect(formatDzienGodzinaPL('2026-12-12', '18:00:00')).toBe('12 grudnia, 18:00');
    expect(formatDzienGodzinaPL('2026-01-05', '09:30')).toBe('5 stycznia, 09:30');
  });

  it('formatDzienGodzinaPL nie wywraca się na nieczytelnej dacie', () => {
    expect(formatDzienGodzinaPL('jutro', '18:00')).toBe('jutro, 18:00');
    expect(formatDzienGodzinaPL('', '18:00')).toBe('18:00');
  });

  it('formatDzienGodzinaPL pokazuje przedział, gdy wydarzenie ma czas trwania', () => {
    expect(formatDzienGodzinaPL('2026-12-12', '17:00:00', 90)).toBe(
      '12 grudnia, 17:00\u201318:30',
    );
    // Bez czasu trwania (i z `null`) wynik zostaje jak dotąd.
    expect(formatDzienGodzinaPL('2026-12-12', '17:00:00', null)).toBe('12 grudnia, 17:00');
  });

  it('formatDataKrotka pisze miesiąc z małej litery', () => {
    // Klasa CSS `capitalize` robiła z tego „12 Grudnia” — po polsku miesiąc
    // w dacie jest dopełniaczem z małej litery, więc wynik funkcji ma zostać
    // małą literą, a ozdabianie go w komponencie to błąd.
    expect(formatDataKrotka('2026-12-12')).toBe('12 grudnia');
    expect(formatDataKrotka('2026-12-31')).toBe('31 grudnia');
  });

  it('formatDzienMiesiacPL pisze dzień tygodnia z wielkiej, a miesiąc z małej litery', () => {
    // Po polsku miesiąc w dacie to dopełniacz z małej litery — „8 Grudnia”
    // wyglądało jak nagłówek, nie jak data.
    expect(formatDzienMiesiacPL('2026-12-08')).toBe('Wtorek, 8 grudnia');
    expect(formatDzienMiesiacPL('2026-01-01')).toBe('Czwartek, 1 stycznia');
    expect(formatDzienMiesiacPL('2026-03-05')).toBe('Czwartek, 5 marca');
  });

  it('formatDzienMiesiacPL nie dopełnia dnia zerem', () => {
    expect(formatDzienMiesiacPL('2026-12-09')).toBe('Środa, 9 grudnia');
  });

  it('getDzisISO zwraca dzisiejszą datę w formacie ISO', () => {
    expect(getDzisISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('arytmetyka kalendarza', () => {
  it('buildISO składa datę z roku, indeksu miesiąca i dnia', () => {
    expect(buildISO(2026, 0, 5)).toBe('2026-01-05');
    expect(buildISO(2026, 9, 1)).toBe('2026-10-01');
  });

  it('daysInMonth zna lata przestępne', () => {
    expect(daysInMonth(2024, 1)).toBe(29);
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2026, 0)).toBe(31);
  });

  it('firstWeekdayMon zwraca 0 dla poniedziałku i 6 dla niedzieli', () => {
    // 1 stycznia 2026 to czwartek → 3
    expect(firstWeekdayMon(2026, 0)).toBe(3);
    // 1 lutego 2026 to niedziela → 6
    expect(firstWeekdayMon(2026, 1)).toBe(6);
  });

  it('getMonday cofa niedzielę o sześć dni, a środę o dwa', () => {
    expect(toISO(getMonday(new Date(2026, 0, 4)))).toBe('2025-12-29'); // niedziela
    expect(toISO(getMonday(new Date(2026, 0, 7)))).toBe('2026-01-05'); // środa
    expect(toISO(getMonday(new Date(2026, 0, 5)))).toBe('2026-01-05'); // poniedziałek
  });

  it('getMonday zeruje godzinę', () => {
    const d = getMonday(new Date(2026, 0, 7, 18, 45, 30));
    expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([0, 0, 0]);
  });

  it('addDays przechodzi przez granicę miesiąca i roku', () => {
    expect(toISO(addDays(new Date(2026, 0, 31), 1))).toBe('2026-02-01');
    expect(toISO(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
    expect(toISO(addDays(new Date(2026, 0, 1), -1))).toBe('2025-12-31');
  });
});

describe('oknoSiedmiuDni', () => {
  it('trzyma środek okna na podanej dacie i zwraca 7 kolejnych dni', () => {
    // 10 grudnia 2026 to czwartek — w każdym dniu tygodnia środek ma wypaść
    // na „dziś”, więc kafelek DZIŚ stoi zawsze czwarty od lewej.
    expect(oknoSiedmiuDni('2026-12-10')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('przechodzi przez granicę miesiąca w obie strony', () => {
    expect(oknoSiedmiuDni('2026-03-01')).toEqual([
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
    ]);
    expect(oknoSiedmiuDni('2026-01-02')[0]).toBe('2025-12-30');
  });

  it('zna luty w roku przestępnym i koniec roku', () => {
    expect(oknoSiedmiuDni('2028-02-29')).toContain('2028-02-28');
    expect(oknoSiedmiuDni('2028-03-01')[0]).toBe('2028-02-27');
    expect(oknoSiedmiuDni('2026-12-31')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('nie gubi dnia przy zmianie czasu (marzec i październik)', () => {
    // W Polsce czas letni zaczyna się 29.03.2026 i kończy 25.10.2026.
    // Gdyby okno liczyło milisekundy, jeden z dni wypadłby podwójnie.
    for (const srodek of ['2026-03-29', '2026-10-25']) {
      const okno = oknoSiedmiuDni(srodek);
      expect(okno).toHaveLength(7);
      expect(new Set(okno).size).toBe(7);
      expect(okno[3]).toBe(srodek);
      expect(okno[0] < okno[3]).toBe(true);
      expect(okno[6] > okno[3]).toBe(true);
    }
  });

  it('każde przesunięcie o 7 dni daje rozłączne okna', () => {
    // Strzałki ‹ › przeskakują o pełne okno — sąsiednie zakresy nie mogą
    // nachodzić na siebie, inaczej „następny tydzień” pokazywałby 4 znane dni.
    const biezace = oknoSiedmiuDni('2026-12-10');
    const nastepne = oknoSiedmiuDni('2026-12-17');
    expect(nastepne[0]).toBe('2026-12-14');
    expect(nastepne.filter((dzien) => biezace.includes(dzien))).toEqual([]);
  });
});

describe('isValidISO', () => {
  it('przyjmuje poprawne daty', () => {
    expect(isValidISO('2026-02-28')).toBe(true);
    expect(isValidISO('2024-02-29')).toBe(true);
  });

  it('odrzuca daty nieistniejące i zły format', () => {
    expect(isValidISO('2026-02-30')).toBe(false);
    expect(isValidISO('2026-13-01')).toBe(false);
    expect(isValidISO('2026-00-10')).toBe(false);
    expect(isValidISO('26-01-01')).toBe(false);
    expect(isValidISO('2026-1-1')).toBe(false);
    expect(isValidISO('')).toBe(false);
  });

  it('odrzuca lata poza zakresem 1900-2100', () => {
    expect(isValidISO('1899-12-31')).toBe(false);
    expect(isValidISO('2101-01-01')).toBe(false);
  });
});

describe('isEventStartPassed', () => {
  it('porównuje czas w strefie Europe/Warsaw, nie w UTC', () => {
    // 1 czerwca: Warszawa = UTC+2. 08:30 UTC → 10:30 lokalnie → rozpoczęte.
    expect(
      isEventStartPassed('2026-06-01', '10:00', new Date('2026-06-01T08:30:00Z'))
    ).toBe(true);
    // 07:30 UTC → 09:30 lokalnie → jeszcze nie.
    expect(
      isEventStartPassed('2026-06-01', '10:00', new Date('2026-06-01T07:30:00Z'))
    ).toBe(false);
  });

  it('traktuje dokładną godzinę startu jako już rozpoczętą', () => {
    expect(
      isEventStartPassed('2026-06-01', '10:00', new Date('2026-06-01T08:00:00Z'))
    ).toBe(true);
  });

  it('obsługuje zimę (UTC+1) i godziny po północy', () => {
    // 1 lutego: Warszawa = UTC+1. 23:30 UTC 1.02 → 00:30 lokalnie 2.02 → 00:15 minęło.
    expect(
      isEventStartPassed('2026-02-02', '00:15', new Date('2026-02-01T23:30:00Z'))
    ).toBe(true);
  });

  it('ignoruje sekundy w godzinie startu', () => {
    expect(
      isEventStartPassed('2026-06-01', '10:00:00', new Date('2026-06-01T08:00:00Z'))
    ).toBe(true);
  });

  it('rzuca błąd dla niepoprawnej daty lub godziny', () => {
    expect(() => isEventStartPassed('01.06.2026', '10:00')).toThrow(
      'Nieprawidłowa data lub godzina wydarzenia.'
    );
    expect(() => isEventStartPassed('2026-06-01', '10:0')).toThrow();
    expect(() => isEventStartPassed('', '')).toThrow();
  });
});
