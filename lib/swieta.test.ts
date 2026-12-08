import { describe, expect, it } from 'vitest';
import { czySwietoUstawowe, nazwaSwieta, swietaRoku, wielkanoc } from './swieta';

const iso = (data: Date) =>
  `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;

describe('wielkanoc', () => {
  it('liczy Wielkanoc dla znanych lat', () => {
    expect(iso(wielkanoc(2024))).toBe('2024-03-31');
    expect(iso(wielkanoc(2025))).toBe('2025-04-20');
    expect(iso(wielkanoc(2026))).toBe('2026-04-05');
    expect(iso(wielkanoc(2027))).toBe('2027-03-28');
  });
});

describe('swietaRoku', () => {
  it('zwraca 14 dni wolnych i sortuje je po dacie', () => {
    const swieta = swietaRoku(2026);
    expect(swieta).toHaveLength(14);
    expect(swieta.map((s) => s.iso)).toEqual([
      '2026-01-01',
      '2026-01-06',
      '2026-04-05',
      '2026-04-06',
      '2026-05-01',
      '2026-05-03',
      '2026-05-24',
      '2026-06-04',
      '2026-08-15',
      '2026-11-01',
      '2026-11-11',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]);
  });

  it('święta ruchome zależą od roku', () => {
    expect(nazwaSwieta('2026-04-06')).toBe('Poniedziałek Wielkanocny');
    expect(nazwaSwieta('2026-05-24')).toBe('Zielone Świątki');
    expect(nazwaSwieta('2026-06-04')).toBe('Boże Ciało');
    expect(nazwaSwieta('2027-03-29')).toBe('Poniedziałek Wielkanocny');
    expect(nazwaSwieta('2027-05-16')).toBe('Zielone Świątki');
  });

  it('Wigilia jest wolna dopiero od 2025 roku', () => {
    // 24 grudnia 2024 to jeszcze zwykły dzień — kalendarz pokazuje okno ±1 rok,
    // więc bez tego warunku trener zobaczyłby tam fałszywe święto.
    expect(czySwietoUstawowe('2024-12-24')).toBe(false);
    expect(nazwaSwieta('2024-12-24')).toBeNull();

    expect(nazwaSwieta('2025-12-24')).toBe('Wigilia Bożego Narodzenia');
    expect(nazwaSwieta('2026-12-24')).toBe('Wigilia Bożego Narodzenia');
    expect(swietaRoku(2024)).toHaveLength(13);
    expect(swietaRoku(2025)).toHaveLength(14);
  });
});

describe('nazwaSwieta / czySwietoUstawowe', () => {
  it('rozpoznaje dzień wolny i zwykły dzień', () => {
    expect(czySwietoUstawowe('2026-12-25')).toBe(true);
    expect(nazwaSwieta('2026-12-25')).toBe('Boże Narodzenie');
    expect(czySwietoUstawowe('2026-12-07')).toBe(false);
    expect(nazwaSwieta('2026-12-07')).toBeNull();
  });

  it('nie wywraca się na błędnym formacie daty', () => {
    expect(nazwaSwieta('7.12.2026')).toBeNull();
    expect(nazwaSwieta('')).toBeNull();
  });
});
