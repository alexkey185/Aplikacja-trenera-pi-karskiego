import { describe, expect, it } from 'vitest';
import { etykietaStatusu, statusyDnia } from './rodzic-kalendarz';

/**
 * Modal dnia w kalendarzu rodzica — reguły widocznego statusu.
 *
 * Te same reguły co na liście obecności (`ostatniZapis`), ale modal pokazuje je
 * w skrócie: „Ola · zgłoszona nieobecność”. Test pilnuje, żeby skrót nie zaczął
 * mówić czegoś innego niż pełna lista — rodzic nie może zobaczyć w modalu
 * „obecny”, gdy trener zapisał nieobecność.
 */

const DZIECI = [
  { id: 1, imie: 'Ola' },
  { id: 2, imie: 'Kuba' },
];

describe('statusyDnia', () => {
  it('zwraca każde dziecko, nawet bez żadnego wpisu', () => {
    const wynik = statusyDnia({ dzieci: DZIECI });

    expect(wynik).toEqual([
      { zawodnikId: 1, imie: 'Ola', widoczny: null },
      { zawodnikId: 2, imie: 'Kuba', widoczny: null },
    ]);
  });

  it('bierze wpis trenera, gdy rodzic nie odpowiedział', () => {
    const wynik = statusyDnia({
      dzieci: DZIECI,
      statusy: [{ zawodnikId: 1, status: 'obecny', zapisano: '2026-12-12T18:00:00Z' }],
    });

    expect(wynik[0].widoczny).toEqual({
      status: 'obecny',
      zrodlo: 'trener',
      zapisano: '2026-12-12T18:00:00Z',
    });
    expect(wynik[1].widoczny).toBeNull();
  });

  it('bierze deklarację rodzica, gdy trener jeszcze nic nie zapisał', () => {
    const wynik = statusyDnia({
      dzieci: DZIECI,
      deklaracje: [{ zawodnikId: 2, status: 'nieobecny', zapisano: '2026-12-12T08:00:00Z' }],
    });

    expect(wynik[1].widoczny).toMatchObject({ status: 'nieobecny', zrodlo: 'rodzic' });
  });

  it('wygrywa nowszy zapis — także wtedy, gdy nowszy jest rodzica', () => {
    const wynik = statusyDnia({
      dzieci: DZIECI,
      statusy: [{ zawodnikId: 1, status: 'nieobecny', zapisano: '2026-12-12T17:00:00Z' }],
      deklaracje: [{ zawodnikId: 1, status: 'obecny', zapisano: '2026-12-12T19:00:00Z' }],
    });

    expect(wynik[0].widoczny).toMatchObject({ status: 'obecny', zrodlo: 'rodzic' });
  });

  it('gdy trener zapisał później, widoczny jest jego wpis', () => {
    const wynik = statusyDnia({
      dzieci: DZIECI,
      statusy: [{ zawodnikId: 1, status: 'obecny', zapisano: '2026-12-12T19:00:00Z' }],
      deklaracje: [{ zawodnikId: 1, status: 'nieobecny', zapisano: '2026-12-12T17:00:00Z' }],
    });

    expect(wynik[0].widoczny).toMatchObject({ status: 'obecny', zrodlo: 'trener' });
  });

  it('sprowadza historyczne statusy trenera do dwóch stanów', () => {
    const wynik = statusyDnia({
      dzieci: DZIECI,
      statusy: [
        { zawodnikId: 1, status: 'spozniony', zapisano: '2026-12-12T18:00:00Z' },
        { zawodnikId: 2, status: 'usprawiedliwiony', zapisano: '2026-12-12T18:00:00Z' },
      ],
    });

    expect(wynik.map((wpis) => wpis.widoczny?.status)).toEqual(['obecny', 'nieobecny']);
  });

  it('pomija wpisy innych dzieci z tej samej listy', () => {
    const wynik = statusyDnia({
      dzieci: [{ id: 7, imie: 'Ala' }],
      statusy: [{ zawodnikId: 1, status: 'obecny', zapisano: '2026-12-12T18:00:00Z' }],
      deklaracje: [{ zawodnikId: 2, status: 'nieobecny', zapisano: '2026-12-12T18:00:00Z' }],
    });

    expect(wynik).toHaveLength(1);
    expect(wynik[0].widoczny).toBeNull();
  });
});

describe('etykietaStatusu', () => {
  it('odróżnia fakt od deklaracji', () => {
    expect(etykietaStatusu({ status: 'obecny', zrodlo: 'trener', zapisano: null })).toBe('obecny');
    expect(etykietaStatusu({ status: 'nieobecny', zrodlo: 'trener', zapisano: null })).toBe(
      'nieobecny',
    );
    expect(etykietaStatusu({ status: 'obecny', zrodlo: 'rodzic', zapisano: null })).toBe(
      'zgłoszona obecność',
    );
    expect(etykietaStatusu({ status: 'nieobecny', zrodlo: 'rodzic', zapisano: null })).toBe(
      'zgłoszona nieobecność',
    );
  });

  it('brak wpisu nie udaje obecności', () => {
    expect(etykietaStatusu(null)).toBe('brak wpisu');
  });
});
