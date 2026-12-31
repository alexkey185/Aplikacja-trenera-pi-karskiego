import { describe, expect, it } from 'vitest';

import {
  DOMYSLNY_TRYB_OKRESU,
  KWARTALY,
  graniceKwartalu,
  graniceMiesiaca,
  graniceNawigacjiLat,
  graniceNawigacjiMiesiecy,
  kwartalZMiesiaca,
  linkStatystyk,
  miesiaceKwartalu,
  normalizujWyborOkresu,
  okresDlaWyboru,
  poprzedniOkres,
  slupkiWykresu,
  type WyborOkresu,
} from './statystyki-okres';

const DZIS = '2026-12-28';

const wybor = (nadpisz: Partial<WyborOkresu> = {}): WyborOkresu => ({
  tryb: 'kwartal',
  rok: 2026,
  kwartal: 4,
  miesiac: '2026-12',
  ...nadpisz,
});

describe('kwartały kalendarzowe I–IV', () => {
  it('granice Q1–Q4 są kalendarzowe, z poprawną długością miesięcy', () => {
    expect(graniceKwartalu(2026, 1)).toEqual({
      od: '2026-01-01',
      do: '2026-03-31',
      miesiace: ['2026-01', '2026-02', '2026-03'],
    });
    expect(graniceKwartalu(2026, 2)).toEqual({
      od: '2026-04-01',
      do: '2026-06-30',
      miesiace: ['2026-04', '2026-05', '2026-06'],
    });
    expect(graniceKwartalu(2026, 3)).toEqual({
      od: '2026-07-01',
      do: '2026-09-30',
      miesiace: ['2026-07', '2026-08', '2026-09'],
    });
    expect(graniceKwartalu(2026, 4)).toEqual({
      od: '2026-10-01',
      do: '2026-12-31',
      miesiace: ['2026-10', '2026-11', '2026-12'],
    });
  });

  it('luty w roku przestępnym kończy się 29.02', () => {
    expect(graniceKwartalu(2024, 1).do).toBe('2024-03-31');
    expect(graniceMiesiaca('2024-02')).toEqual({ od: '2024-02-01', do: '2024-02-29' });
    expect(graniceMiesiaca('2026-02')).toEqual({ od: '2026-02-01', do: '2026-02-28' });
  });

  it('KWARTALY opisują rzymskie numery i zakresy miesięcy', () => {
    expect(KWARTALY.map((k) => k.rzymski)).toEqual(['I', 'II', 'III', 'IV']);
    expect(KWARTALY.map((k) => k.opis)).toEqual(['sty–mar', 'kwi–cze', 'lip–wrz', 'paź–gru']);
    expect(kwartalZMiesiaca(1)).toBe(1);
    expect(kwartalZMiesiaca(3)).toBe(1);
    expect(kwartalZMiesiaca(4)).toBe(2);
    expect(kwartalZMiesiaca(12)).toBe(4);
  });

  it('miesiaceKwartalu zwracają nazwy miesięcy do kolumn raportu', () => {
    expect(miesiaceKwartalu(2026, 4)).toEqual([
      { iso: '2026-10', nazwa: 'Październik' },
      { iso: '2026-11', nazwa: 'Listopad' },
      { iso: '2026-12', nazwa: 'Grudzień' },
    ]);
  });
});

describe('zakres okresu z przycięciem do dzisiaj', () => {
  it('domyślnym trybem jest kwartał', () => {
    const w = normalizujWyborOkresu({}, DZIS);
    expect(DOMYSLNY_TRYB_OKRESU).toBe('kwartal');
    expect(w).toEqual({ tryb: 'kwartal', rok: 2026, kwartal: 4, miesiac: '2026-12' });
  });

  it('bieżący kwartał jest przycięty do dzisiaj i oznaczony jako trwający', () => {
    const okres = okresDlaWyboru(wybor(), DZIS);
    expect(okres.od).toBe('2026-10-01');
    expect(okres.do).toBe('2026-12-28');
    expect(okres.etykieta).toBe('IV kwartał 2026');
    expect(okres.trwa).toBe(true);
    expect(okres.stanNa).toBe('2026-12-28');
  });

  it('zakończony kwartał ma pełny zakres i nie jest „trwający”', () => {
    const okres = okresDlaWyboru(wybor({ kwartal: 3 }), DZIS);
    expect(okres.od).toBe('2026-07-01');
    expect(okres.do).toBe('2026-09-30');
    expect(okres.etykieta).toBe('III kwartał 2026');
    expect(okres.trwa).toBe(false);
    expect(okres.stanNa).toBeNull();
  });

  it('30 dni to 30 dni kalendarzowych do dzisiaj włącznie', () => {
    const okres = okresDlaWyboru(wybor({ tryb: '30dni' }), DZIS);
    expect(okres.od).toBe('2026-11-29');
    expect(okres.do).toBe('2026-12-28');
    expect(okres.etykieta).toBe('Ostatnie 30 dni');
    expect(okres.trwa).toBe(false);
  });

  it('miesiąc: bieżący przycięty do dzisiaj, miniony w pełnych granicach', () => {
    const biezacy = okresDlaWyboru(wybor({ tryb: 'miesiac', miesiac: '2026-12' }), DZIS);
    expect(biezacy.od).toBe('2026-12-01');
    expect(biezacy.do).toBe('2026-12-28');
    expect(biezacy.etykieta).toBe('Grudzień 2026');
    expect(biezacy.trwa).toBe(true);

    const miniony = okresDlaWyboru(wybor({ tryb: 'miesiac', miesiac: '2026-11' }), DZIS);
    expect(miniony.od).toBe('2026-11-01');
    expect(miniony.do).toBe('2026-11-30');
    expect(miniony.trwa).toBe(false);
  });

  it('cały rok bieżący jest przycięty do dzisiaj, poprzedni — pełny', () => {
    const biezacy = okresDlaWyboru(wybor({ tryb: 'rok', rok: 2026 }), DZIS);
    expect(biezacy.od).toBe('2026-01-01');
    expect(biezacy.do).toBe('2026-12-28');
    expect(biezacy.etykieta).toBe('Rok 2026');
    expect(biezacy.trwa).toBe(true);

    const poprzedni = okresDlaWyboru(wybor({ tryb: 'rok', rok: 2025 }), DZIS);
    expect(poprzedni.od).toBe('2025-01-01');
    expect(poprzedni.do).toBe('2025-12-31');
    expect(poprzedni.trwa).toBe(false);
  });

  it('poprzedni okres ma te same ramy co wybrany tryb', () => {
    expect(poprzedniOkres(wybor({ kwartal: 1 }), DZIS)).toEqual({
      od: '2025-10-01',
      do: '2025-12-31',
    });
    expect(poprzedniOkres(wybor({ kwartal: 4 }), DZIS)).toEqual({
      od: '2026-07-01',
      do: '2026-09-30',
    });
    expect(poprzedniOkres(wybor({ tryb: 'miesiac', miesiac: '2026-01' }), DZIS)).toEqual({
      od: '2025-12-01',
      do: '2025-12-31',
    });
    expect(poprzedniOkres(wybor({ tryb: '30dni' }), DZIS)).toEqual({
      od: '2026-10-30',
      do: '2026-11-28',
    });
    expect(poprzedniOkres(wybor({ tryb: 'rok', rok: 2026 }), DZIS)).toEqual({
      od: '2025-01-01',
      do: '2025-12-31',
    });
  });

  it('normalizuje parametry z adresu i nie wpuszcza w przyszłość', () => {
    expect(normalizujWyborOkresu({ okres: 'miesiac', m: '2026-02' }, DZIS)).toEqual({
      tryb: 'miesiac',
      rok: 2026,
      kwartal: 4,
      miesiac: '2026-02',
    });
    expect(normalizujWyborOkresu({ okres: 'kwartal', rok: '2030', q: '9' }, DZIS)).toEqual({
      tryb: 'kwartal',
      rok: 2026,
      kwartal: 4,
      miesiac: '2026-12',
    });
    expect(normalizujWyborOkresu({ okres: 'rok', rok: '2019' }, DZIS).rok).toBe(2019);
    expect(normalizujWyborOkresu({ okres: 'miesiac', m: '2031-05' }, DZIS).miesiac).toBe(
      '2026-12',
    );
    expect(normalizujWyborOkresu({ okres: 'nieznany', m: 'grudzien' }, DZIS).tryb).toBe(
      'kwartal',
    );
  });
});

describe('wykres i nawigacja okresów', () => {
  it('Kwartał → 3 słupki miesięcy, Cały rok → 4 kwartały (Q I–Q IV)', () => {
    const kwartal = slupkiWykresu(wybor(), DZIS);
    expect(kwartal.map((s) => s.iso)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(kwartal.map((s) => s.label)).toEqual(['Paź', 'Lis', 'Gru']);

    const rok = slupkiWykresu(wybor({ tryb: 'rok' }), DZIS);
    expect(rok.map((s) => s.label)).toEqual(['Q I', 'Q II', 'Q III', 'Q IV']);
    expect(rok[0]).toMatchObject({ od: '2026-01-01', do: '2026-03-31' });
    expect(rok[3]).toMatchObject({ od: '2026-10-01', do: '2026-12-31' });
  });

  it('30 dni / Miesiąc → ostatnie 6 miesięcy kończące się na wybranym miesiącu', () => {
    const dni = slupkiWykresu(wybor({ tryb: '30dni' }), DZIS);
    expect(dni.map((s) => s.iso)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);

    const marzec = slupkiWykresu(wybor({ tryb: 'miesiac', miesiac: '2026-03' }), DZIS);
    expect(marzec.map((s) => s.iso)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });

  it('nawigacja po miesiącach i latach kończy się na „dziś”', () => {
    expect(graniceNawigacjiMiesiecy('2026-02-14', DZIS)).toEqual({
      min: '2026-02',
      max: '2026-12',
    });
    expect(graniceNawigacjiMiesiecy(null, DZIS)).toEqual({ min: '2026-12', max: '2026-12' });
    expect(graniceNawigacjiLat('2024-05-01', DZIS)).toEqual({ min: 2024, max: 2026 });
    expect(graniceNawigacjiLat(null, DZIS)).toEqual({ min: 2026, max: 2026 });
    expect(graniceNawigacjiLat('2030-01-01', DZIS)).toEqual({ min: 2026, max: 2026 });
  });

  it('linki zachowują typ zajęć i wybraną drużynę, a domyślne pomijają', () => {
    expect(linkStatystyk(wybor(), { typ: 'mecze', druzyna: 't1' })).toBe(
      '/statystyki?okres=kwartal&rok=2026&q=4&typ=mecze&druzyna=t1',
    );
    expect(linkStatystyk(wybor({ tryb: 'miesiac', miesiac: '2026-02' }))).toBe(
      '/statystyki?okres=miesiac&m=2026-02',
    );
    expect(linkStatystyk(wybor({ tryb: 'rok', rok: 2025 }))).toBe(
      '/statystyki?okres=rok&rok=2025',
    );
    expect(linkStatystyk(wybor({ tryb: '30dni' }), { typ: 'wszystkie' })).toBe(
      '/statystyki?okres=30dni',
    );
  });
});
