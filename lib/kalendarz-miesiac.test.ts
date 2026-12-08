import { describe, expect, it } from 'vitest';
import {
  dniMiesiaca,
  domyslnyDzienWMiesiacu,
  liczbaWydarzenWMiesiacu,
  liczbaWydarzenWRoku,
  miesiacKlucz,
  przesunMiesiac,
} from './kalendarz-miesiac';

describe('dniMiesiaca', () => {
  it('zaczyna tydzień w poniedziałek i dopełnia do 7 kolumn', () => {
    // Grudzień 2026 zaczyna się we wtorek → jedno puste pole na starcie.
    const grudzien = dniMiesiaca(2026, 11);
    expect(grudzien[0]).toBeNull();
    expect(grudzien[1]).toBe('2026-12-01');
    expect(grudzien.length % 7).toBe(0);
    expect(grudzien.filter(Boolean)).toHaveLength(31);
    expect(grudzien.filter(Boolean).at(-1)).toBe('2026-12-31');
  });

  it('listopad 2026 zaczyna się w niedzielę — sześć pustych pól', () => {
    const listopad = dniMiesiaca(2026, 10);
    expect(listopad.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(listopad[6]).toBe('2026-11-01');
  });

  it('luty roku przestępnego ma 29 dni', () => {
    expect(dniMiesiaca(2028, 1).filter(Boolean)).toHaveLength(29);
  });
});

describe('przesunMiesiac', () => {
  it('przechodzi przez granice roku w obie strony', () => {
    expect(przesunMiesiac(2026, 11, 1)).toEqual({ rok: 2027, miesiacIdx: 0 });
    expect(przesunMiesiac(2026, 0, -1)).toEqual({ rok: 2025, miesiacIdx: 11 });
    expect(przesunMiesiac(2026, 5, -14)).toEqual({ rok: 2025, miesiacIdx: 3 });
  });
});

describe('liczbaWydarzenWMiesiacu', () => {
  const mapa = {
    '2026-12-02': [{ id: 1 }, { id: 2 }],
    '2026-12-09': [{ id: 3 }],
    '2026-11-30': [{ id: 4 }],
    '2027-01-01': [{ id: 5 }],
  };

  it('liczy tylko wydarzenia z podanego miesiąca', () => {
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 11)).toBe(3);
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 10)).toBe(1);
    expect(liczbaWydarzenWMiesiacu(mapa, 2026, 0)).toBe(0);
  });

  it('zwraca 12 liczb dla roku', () => {
    const rok = liczbaWydarzenWRoku(mapa, 2026);
    expect(rok).toHaveLength(12);
    expect(rok[10]).toBe(1);
    expect(rok[11]).toBe(3);
  });
});

describe('miesiacKlucz', () => {
  it('formatuje klucz z zerem wiodącym', () => {
    expect(miesiacKlucz(2026, 0)).toBe('2026-01');
    expect(miesiacKlucz(2026, 11)).toBe('2026-12');
  });

describe('domyslnyDzienWMiesiacu', () => {
  const mapa = {
    '2026-12-02': [{ id: 1 }],
    '2026-12-09': [{ id: 2 }],
  };

  it('wybiera dzisiaj, gdy oglądany miesiąc jest bieżący', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 11, '2026-12-15')).toBe('2026-12-15');
  });

  it('wybiera pierwszy dzień z wydarzeniami w innym miesiącu', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 11, '2027-02-03')).toBe('2026-12-02');
  });

  it('spada na pierwszy dzień miesiąca, gdy nic nie zaplanowano', () => {
    expect(domyslnyDzienWMiesiacu(mapa, 2026, 0, '2027-02-03')).toBe('2026-01-01');
  });
});

});
