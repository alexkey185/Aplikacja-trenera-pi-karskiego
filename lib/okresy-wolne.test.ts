import { describe, expect, it } from 'vitest';
import {
  czyZakresPoprawny,
  okresDlaDnia,
  opisZakresu,
  sortujOkresy,
  type OkresWolny,
} from './okresy-wolne';

const wakacje: OkresWolny = {
  id: '1',
  druzyna_id: 'd1',
  nazwa: 'Wakacje',
  od: '2026-07-01',
  do_dnia: '2026-08-31',
};

const przerwa: OkresWolny = {
  id: '2',
  druzyna_id: 'd1',
  nazwa: 'Przerwa świąteczna',
  od: '2026-12-23',
  do_dnia: '2026-12-31',
};

describe('okresDlaDnia', () => {
  const okresy = [wakacje, przerwa];

  it('łapie pierwszy i ostatni dzień okresu (granice włącznie)', () => {
    expect(okresDlaDnia('2026-07-01', okresy)?.nazwa).toBe('Wakacje');
    expect(okresDlaDnia('2026-08-31', okresy)?.nazwa).toBe('Wakacje');
  });

  it('nie łapie dni poza zakresem', () => {
    expect(okresDlaDnia('2026-06-30', okresy)).toBeNull();
    expect(okresDlaDnia('2026-09-01', okresy)).toBeNull();
    expect(okresDlaDnia('2026-12-22', okresy)).toBeNull();
  });

  it('działa też dla jednego, jednodniowego okresu', () => {
    const jeden: OkresWolny = { ...przerwa, od: '2026-12-24', do_dnia: '2026-12-24' };
    expect(okresDlaDnia('2026-12-24', [jeden])?.id).toBe('2');
    expect(okresDlaDnia('2026-12-25', [jeden])).toBeNull();
  });
});

describe('czyZakresPoprawny', () => {
  it('przyjmuje poprawny zakres', () => {
    expect(czyZakresPoprawny('2026-07-01', '2026-08-31')).toBe(true);
    expect(czyZakresPoprawny('2026-07-01', '2026-07-01')).toBe(true);
  });

  it('odrzuca odwrócony zakres i błędne daty', () => {
    expect(czyZakresPoprawny('2026-08-31', '2026-07-01')).toBe(false);
    expect(czyZakresPoprawny('2026-02-30', '2026-03-01')).toBe(false);
    expect(czyZakresPoprawny('', '2026-03-01')).toBe(false);
  });
});

describe('sortujOkresy', () => {
  it('sortuje po dacie startu i nie zmienia wejścia', () => {
    const wejscie = [przerwa, wakacje];
    expect(sortujOkresy(wejscie).map((o) => o.id)).toEqual(['1', '2']);
    expect(wejscie.map((o) => o.id)).toEqual(['2', '1']);
  });
});

describe('opisZakresu', () => {
  it('skraca jednodniowy okres do jednej daty', () => {
    expect(opisZakresu('2026-07-01', '2026-08-31')).toBe('01.07.2026 – 31.08.2026');
    expect(opisZakresu('2026-12-24', '2026-12-24')).toBe('24.12.2026');
  });
});
