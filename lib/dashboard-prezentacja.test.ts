import { describe, expect, it } from 'vitest';
import {
  formatDzienTyg,
  formatLiczbeWydarzen,
  getKolorBorder,
  getKolorDruzyny,
  kolorPaskaFrekwencji,
  obliczProcentFrekwencji,
  sortujPoGodzinie,
  wybierzDniMobile,
  wybierzNadchodzace,
  znajdzNajblizszeWydarzenie,
} from './dashboard-prezentacja';
import type { TreningZObecnoscia } from './dashboard-types';

function trening(czesc: Partial<TreningZObecnoscia>): TreningZObecnoscia {
  return {
    id: 1,
    data: '2026-12-07',
    godzina: '18:00:00',
    typ: 'trening',
    przeciwnik: null,
    miejsce: null,
    notatki: null,
    cykl_id: null,
    obecnosc: null,
    ...czesc,
  };
}

describe('formatLiczbeWydarzen', () => {
  it('odmienia po polsku', () => {
    expect(formatLiczbeWydarzen(0)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(1)).toBe('wydarzenie');
    expect(formatLiczbeWydarzen(2)).toBe('wydarzenia');
    expect(formatLiczbeWydarzen(4)).toBe('wydarzenia');
    expect(formatLiczbeWydarzen(5)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(11)).toBe('wydarzeń');
  });

  it('pamieta o wyjatkach 12-14 i koncowkach dziesiatek', () => {
    expect(formatLiczbeWydarzen(12)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(13)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(14)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(22)).toBe('wydarzenia');
    expect(formatLiczbeWydarzen(112)).toBe('wydarzeń');
    expect(formatLiczbeWydarzen(122)).toBe('wydarzenia');
  });
});

describe('kolory druzyny', () => {
  it('mapuje znane kolory i ma bezpieczny fallback', () => {
    expect(getKolorDruzyny('green')).toBe('bg-green-500');
    expect(getKolorDruzyny('slate')).toBe('bg-slate-500');
    expect(getKolorDruzyny(null)).toBe('bg-blue-500');
    expect(getKolorDruzyny('nieznany')).toBe('bg-blue-500');

    expect(getKolorBorder('orange')).toBe('border-l-orange-500');
    expect(getKolorBorder(undefined)).toBe('border-l-blue-500');
  });
});

describe('sortujPoGodzinie', () => {
  it('sortuje i nie mutuje wejscia', () => {
    const wejscie = [
      trening({ id: 1, godzina: '20:00:00' }),
      trening({ id: 2, godzina: '08:30:00' }),
      trening({ id: 3, godzina: '17:15:00' }),
    ];
    const wynik = sortujPoGodzinie(wejscie);

    expect(wynik.map((w) => w.id)).toEqual([2, 3, 1]);
    expect(wejscie.map((w) => w.id)).toEqual([1, 2, 3]);
  });
});

describe('znajdzNajblizszeWydarzenie', () => {
  const dzis = '2026-12-07';

  it('bierze dzisiejsze wydarzenie dokladnie o biezacej godzinie', () => {
    const wynik = znajdzNajblizszeWydarzenie(
      [trening({ id: 1, data: dzis, godzina: '18:00:00' })],
      dzis,
      '18:00',
    );
    expect(wynik?.id).toBe(1);
  });

  it('pomija dzisiejsze wydarzenia, ktore juz sie zaczely', () => {
    const wynik = znajdzNajblizszeWydarzenie(
      [
        trening({ id: 1, data: dzis, godzina: '08:00:00' }),
        trening({ id: 2, data: '2026-12-09', godzina: '18:00:00' }),
      ],
      dzis,
      '12:00',
    );
    expect(wynik?.id).toBe(2);
  });

  it('przy tym samym dniu wybiera wczesniejsza godzine', () => {
    const wynik = znajdzNajblizszeWydarzenie(
      [
        trening({ id: 1, data: '2026-12-08', godzina: '20:00:00' }),
        trening({ id: 2, data: '2026-12-08', godzina: '16:00:00' }),
      ],
      dzis,
      '09:00',
    );
    expect(wynik?.id).toBe(2);
  });

  it('zwraca undefined, gdy nie ma juz nic przed soba', () => {
    const wynik = znajdzNajblizszeWydarzenie(
      [trening({ id: 1, data: '2026-12-01', godzina: '18:00:00' })],
      dzis,
      '12:00',
    );
    expect(wynik).toBeUndefined();
  });
});

describe('wybierzNadchodzace', () => {
  it('bierze tylko dni po podanej dacie, posortowane, z limitem', () => {
    const wynik = wybierzNadchodzace(
      [
        trening({ id: 1, data: '2026-12-13', godzina: '10:00:00' }),
        trening({ id: 2, data: '2026-12-14', godzina: '10:00:00' }),
        trening({ id: 3, data: '2026-12-13', godzina: '09:00:00' }),
        trening({ id: 4, data: '2026-12-20', godzina: '10:00:00' }),
      ],
      '2026-12-13',
      2,
    );
    expect(wynik.map((w) => w.id)).toEqual([2, 4]);
  });

  it('domyslnie zwraca maksymalnie 3 wydarzenia', () => {
    const wydarzenia = Array.from({ length: 5 }, (_, i) =>
      trening({ id: i + 1, data: '2026-12-' + String(20 + i) }),
    );
    expect(wybierzNadchodzace(wydarzenia, '2026-12-19')).toHaveLength(3);
  });
});

describe('obliczProcentFrekwencji', () => {
  it('liczy procent i zaokragla', () => {
    expect(obliczProcentFrekwencji({ obecni: 8, total: 10 })).toBe(80);
    expect(obliczProcentFrekwencji({ obecni: 2, total: 3 })).toBe(67);
  });

  it('zwraca null bez wpisow (nie dzieli przez zero)', () => {
    expect(obliczProcentFrekwencji({ obecni: 0, total: 0 })).toBeNull();
  });
});

describe('kolorPaskaFrekwencji', () => {
  it('zmienia kolor na progach 60% i 80%', () => {
    expect(kolorPaskaFrekwencji(null)).toBe('bg-transparent');
    expect(kolorPaskaFrekwencji(59)).toContain('red');
    expect(kolorPaskaFrekwencji(60)).toContain('yellow');
    expect(kolorPaskaFrekwencji(79)).toContain('yellow');
    expect(kolorPaskaFrekwencji(80)).toContain('green');
  });
});

describe('wybierzDniMobile', () => {
  const tydzien = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ];

  it('startuje od dzisiaj i bierze 3 dni', () => {
    expect(wybierzDniMobile(tydzien, '2026-12-08')).toEqual([
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
    ]);
  });

  it('dopelnia brakujace dni z poczatku tygodnia', () => {
    // Dzisiaj = sobota: okno to sobota + niedziela, brakujacy dzien
    // dokladamy z poczatku tygodnia (piatek), zeby siatka miala 3 kafelki.
    expect(wybierzDniMobile(tydzien, '2026-12-12')).toEqual([
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('ostatni dzien tygodnia daje 3 dni bez wyjscia poza zakres', () => {
    expect(wybierzDniMobile(tydzien, '2026-12-13')).toEqual([
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('poza tygodniem pokazuje pierwsze 3 dni', () => {
    expect(wybierzDniMobile(tydzien, '2026-01-01')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
    ]);
  });
});

describe('formatDzienTyg', () => {
  it('zwraca krotka nazwe dnia bez kropki', () => {
    expect(formatDzienTyg(new Date('2026-12-07T00:00:00'))).toBe('pon');
  });
});
