import { describe, expect, it } from 'vitest';
import {
  GODZINA_MECZU_DEMO,
  GODZINA_TRENINGU_DEMO,
  LICZBA_ZAWODNIKOW_DEMO,
  PRZECIWNICY_DEMO,
  graniceMiesiacaDemo,
  statusObecnosciDemo,
  zbudujHarmonogramDemo,
} from './demo-harmonogram';

function dzienTygodnia(iso: string): number {
  return new Date(`${iso}T00:00:00`).getDay();
}

describe('graniceMiesiacaDemo', () => {
  it('zwraca pierwszy i ostatni dzień miesiąca, także dla lutego przestępnego', () => {
    expect(graniceMiesiacaDemo('2026-12-14')).toEqual({
      rok: 2026,
      miesiacIdx: 11,
      pierwszyDzien: '2026-12-01',
      ostatniDzien: '2026-12-31',
    });
    expect(graniceMiesiacaDemo('2024-02-10')).toMatchObject({
      pierwszyDzien: '2024-02-01',
      ostatniDzien: '2024-02-29',
    });
  });

  it('odrzuca nieprawidłową datę', () => {
    expect(() => graniceMiesiacaDemo('2026-02-30')).toThrow('Nieprawidłowa data demo.');
  });
});

describe('zbudujHarmonogramDemo — miesiąc z 4 niedzielami (grudzień 2026)', () => {
  const dzis = '2026-12-14';
  const wydarzenia = zbudujHarmonogramDemo(dzis);
  const treningi = wydarzenia.filter((e) => e.typ === 'trening');
  const mecze = wydarzenia.filter((e) => e.typ === 'mecz');

  it('generuje tylko bieżący miesiąc: 13 treningów i 4 mecze', () => {
    expect(wydarzenia).toHaveLength(17);
    expect(treningi).toHaveLength(13);
    expect(mecze).toHaveLength(4);
    expect(wydarzenia.every((e) => e.data.startsWith('2026-12-'))).toBe(true);
  });

  it('treningi wypadają w poniedziałki, środy i piątki o 17:00', () => {
    for (const trening of treningi) {
      expect([1, 3, 5]).toContain(dzienTygodnia(trening.data));
      expect(trening.godzina).toBe(GODZINA_TRENINGU_DEMO);
      expect(trening.przeciwnik).toBeNull();
    }
  });

  it('mecze wypadają w niedziele o 11:00, a rywale się rotują', () => {
    expect(mecze.map((m) => m.data)).toEqual([
      '2026-12-06',
      '2026-12-13',
      '2026-12-20',
      '2026-12-27',
    ]);
    for (const mecz of mecze) {
      expect(dzienTygodnia(mecz.data)).toBe(0);
      expect(mecz.godzina).toBe(GODZINA_MECZU_DEMO);
    }
    expect(mecze.map((m) => m.przeciwnik)).toEqual(PRZECIWNICY_DEMO.slice(0, 4));
  });

  it('wyniki i obecności dostają tylko wydarzenia z przeszłości (data < dziś)', () => {
    for (const wydarzenie of wydarzenia) {
      const przeszle = wydarzenie.data < dzis;
      if (wydarzenie.typ === 'mecz') {
        expect(wydarzenie.wynikGospodarzy === null).toBe(!przeszle);
        expect(wydarzenie.wynikGosci === null).toBe(!przeszle);
      } else {
        expect(wydarzenie.wynikGospodarzy).toBeNull();
        expect(wydarzenie.wynikGosci).toBeNull();
      }
      expect(wydarzenie.obecnosci === null).toBe(!przeszle);
    }

    const pierwszyMecz = mecze[0];
    expect(pierwszyMecz.isHome).toBe(true);
    expect(pierwszyMecz.wynikGospodarzy).toBe(2);
    expect(pierwszyMecz.wynikGosci).toBe(1);
    const drugiMecz = mecze[1];
    expect(drugiMecz.isHome).toBe(false);
    expect(drugiMecz.wynikGospodarzy).toBe(1);
    expect(drugiMecz.wynikGosci).toBe(1);
  });

  it('obecności są deterministyczne, tylko obecny/nieobecny i 80% obecnych', () => {
    const zObecnosciami = wydarzenia.filter((e) => e.obecnosci !== null);
    expect(zObecnosciami.length).toBeGreaterThan(0);

    for (const wydarzenie of zObecnosciami) {
      const statusy = wydarzenie.obecnosci!;
      expect(statusy).toHaveLength(LICZBA_ZAWODNIKOW_DEMO);
      expect(statusy.every((s) => s === 'obecny' || s === 'nieobecny')).toBe(true);
      expect(statusy.filter((s) => s === 'obecny')).toHaveLength(8);
      expect(statusy.filter((s) => s === 'nieobecny')).toHaveLength(2);
    }

    expect(statusObecnosciDemo(1, 2)).toBe('nieobecny');
    expect(statusObecnosciDemo(1, 7)).toBe('nieobecny');
    expect(statusObecnosciDemo(1, 1)).toBe('obecny');
    expect(zbudujHarmonogramDemo(dzis)).toEqual(wydarzenia);
  });

  it('dzisiejszy mecz nie ma jeszcze wyniku ani obecności', () => {
    const zDzisiaj = zbudujHarmonogramDemo('2026-12-13');
    const meczDzisiaj = zDzisiaj.find((e) => e.data === '2026-12-13')!;
    const meczWczoraj = zDzisiaj.find((e) => e.data === '2026-12-06')!;
    expect(meczDzisiaj.typ).toBe('mecz');
    expect(meczDzisiaj.wynikGospodarzy).toBeNull();
    expect(meczDzisiaj.wynikGosci).toBeNull();
    expect(meczDzisiaj.obecnosci).toBeNull();
    expect(meczWczoraj.wynikGospodarzy).not.toBeNull();
    expect(meczWczoraj.obecnosci).not.toBeNull();
  });
});

describe('zbudujHarmonogramDemo — miesiąc z 5 niedzielami (marzec 2026)', () => {
  const wydarzenia = zbudujHarmonogramDemo('2026-03-31');
  const treningi = wydarzenia.filter((e) => e.typ === 'trening');
  const mecze = wydarzenia.filter((e) => e.typ === 'mecz');

  it('generuje 13 treningów i 5 meczów (wszystkie 5 niedziel)', () => {
    expect(mecze.map((m) => m.data)).toEqual([
      '2026-03-01',
      '2026-03-08',
      '2026-03-15',
      '2026-03-22',
      '2026-03-29',
    ]);
    expect(treningi).toHaveLength(13);
    expect(wydarzenia).toHaveLength(18);
  });

  it('w pięć niedziel obraca wszystkich pięciu rywali i zapisuje wyniki dom/wyjazd', () => {
    expect(mecze.map((m) => m.przeciwnik)).toEqual([...PRZECIWNICY_DEMO]);
    expect(mecze.map((m) => m.isHome)).toEqual([true, false, true, false, true]);
    expect(
      mecze.map((m) => [m.wynikGospodarzy, m.wynikGosci]),
    ).toEqual([
      [2, 1],
      [1, 1],
      [3, 2],
      [2, 0],
      [2, 0],
    ]);
    expect(mecze.every((m) => m.obecnosci?.length === LICZBA_ZAWODNIKOW_DEMO)).toBe(true);
  });
});
