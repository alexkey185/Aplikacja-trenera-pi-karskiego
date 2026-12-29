import { describe, expect, it } from 'vitest';
import {
  czyZakresPoprawny,
  etykietaDruzyn,
  grupujOkresy,
  okresDlaDnia,
  okresyDruzyny,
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

describe('okresyDruzyny', () => {
  const wakacjeA: OkresWolny = { ...wakacje, id: '1', druzyna_id: 'd1' };
  const wakacjeB: OkresWolny = { ...wakacje, id: '2', druzyna_id: 'd2' };
  const przerwaA: OkresWolny = { ...przerwa, id: '3', druzyna_id: 'd1' };
  const wszystkie = [wakacjeA, wakacjeB, przerwaA];

  it('`null` (Wszystkie) zwraca tę samą listę bez kopiowania', () => {
    expect(okresyDruzyny(wszystkie, null)).toBe(wszystkie);
  });

  it('filtr drużyny zostawia wyłącznie jej okresy (także w liczniku przy palmie)', () => {
    expect(okresyDruzyny(wszystkie, 'd1').map((o) => o.id)).toEqual(['1', '3']);
    expect(okresyDruzyny(wszystkie, 'd2').map((o) => o.id)).toEqual(['2']);
  });

  it('licznik grup po filtrze liczy przerwy tylko jednej drużyny', () => {
    // Przerwa „dla wszystkich drużyn” to w bazie po wierszu na drużynę —
    // po filtrze zostaje jeden wiersz, więc nadal jedna grupa.
    expect(grupujOkresy(wszystkie).length).toBe(2);
    expect(grupujOkresy(okresyDruzyny(wszystkie, 'd1')).length).toBe(2);
    expect(grupujOkresy(okresyDruzyny(wszystkie, 'd2')).length).toBe(1);
  });

  it('drużyna bez okresów daje pustą listę (zero przy palmie, nie „wszystkie”)', () => {
    expect(okresyDruzyny(wszystkie, 'd3')).toEqual([]);
    expect(grupujOkresy(okresyDruzyny(wszystkie, 'd3')).length).toBe(0);
  });

  it('filtr okresów wpływa też na baner dnia (`okresDlaDnia`)', () => {
    const dzienWakacji = '2026-07-15';
    expect(okresyDruzyny(wszystkie, 'd2').some((o) => okresDlaDnia(dzienWakacji, [o]))).toBe(true);
    expect(okresDlaDnia(dzienWakacji, okresyDruzyny(wszystkie, 'd3'))).toBeNull();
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

const druzyny = [
  { id: 'd1', nazwa: 'Trampkarze' },
  { id: 'd2', nazwa: 'Młodzicy' },
  { id: 'd3', nazwa: 'Żaki' },
];

const wiersz = (id: string, druzyna_id: string, nazwa = 'Wakacje'): OkresWolny => ({
  id,
  druzyna_id,
  nazwa,
  od: '2026-07-01',
  do_dnia: '2026-08-31',
});

describe('grupujOkresy', () => {
  it('skleja wiersze tej samej przerwy w jedną pozycję listy', () => {
    // „Wszystkie drużyny” to w bazie kilka wierszy — trener ma zobaczyć jedno
    // „Wakacje 01.07–31.08”, a nie trzy identyczne pozycje.
    const grupy = grupujOkresy([wiersz('1', 'd1'), wiersz('2', 'd2'), wiersz('3', 'd3')]);

    expect(grupy).toHaveLength(1);
    expect(grupy[0].ids).toEqual(['1', '2', '3']);
    expect(grupy[0].druzynyIds).toEqual(['d1', 'd2', 'd3']);
  });

  it('nie skleja przerw o innej nazwie lub innym zakresie', () => {
    const inneDaty: OkresWolny = { ...wiersz('3', 'd1'), od: '2026-12-24', do_dnia: '2027-01-01' };
    const grupy = grupujOkresy([wiersz('1', 'd1'), wiersz('2', 'd1', 'Ferie'), inneDaty]);

    expect(grupy).toHaveLength(3);
  });

  it('sortuje grupy po dacie startu', () => {
    const ferie: OkresWolny = {
      ...wiersz('2', 'd2', 'Ferie'),
      od: '2026-01-12',
      do_dnia: '2026-01-25',
    };
    const grupy = grupujOkresy([wiersz('1', 'd1'), ferie]);

    expect(grupy.map((grupa) => grupa.nazwa)).toEqual(['Ferie', 'Wakacje']);
  });
});

describe('etykietaDruzyn', () => {
  it('mówi wprost, gdy przerwa dotyczy wszystkich drużyn', () => {
    expect(etykietaDruzyn(['d1', 'd2', 'd3'], druzyny)).toBe('Wszystkie drużyny');
  });

  it('wypisuje nazwy, gdy wybrano część drużyn', () => {
    expect(etykietaDruzyn(['d1'], druzyny)).toBe('Trampkarze');
    expect(etykietaDruzyn(['d1', 'd2'], druzyny)).toBe('Trampkarze, Młodzicy');
  });

  it('skraca długą listę, żeby nie rozepchnąć wiersza', () => {
    // 4 drużyny w klubie, przerwa dla 3 → dwie nazwy + „+1”.
    expect(etykietaDruzyn(['d1', 'd2', 'd3'], [...druzyny, { id: 'd4', nazwa: 'Skrzaty' }])).toBe(
      'Trampkarze, Młodzicy +1',
    );
  });

  it('nie wywraca się na pustych danych', () => {
    expect(etykietaDruzyn(['d1'], [])).toBe('');
    expect(etykietaDruzyn([], druzyny)).toBe('Drużyna');
  });
});
