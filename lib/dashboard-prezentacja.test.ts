import { describe, expect, it } from 'vitest';
import {
  etykietaDruzyny,
  formatDzienDlugoPL,
  formatDzienNaglowekPL,
  formatDzienTyg,
  formatLiczbeWydarzen,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorBorder,
  getKolorDruzyny,
  kolorPaskaFrekwencji,
  obliczProcentFrekwencji,
  odmienPoLiczbie,
  oznaczenieMeczu,
  powitanieTrenera,
  sortujPoGodzinie,
  dniOdDzisiaj,
  dniPulpituMobilnego,
  wybierzDniMobile,
  wybierzNadchodzace,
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

describe('powitanieTrenera', () => {
  it('wita trenera po imieniu, gdy znamy je z metadanych', () => {
    expect(powitanieTrenera('Adam')).toBe('Cześć, Adam!');
    expect(powitanieTrenera('  Marta  ')).toBe('Cześć, Marta!');
  });

  it('poprawia mala litere, bo metadane nie wymuszaja wielkiej', () => {
    expect(powitanieTrenera('adam')).toBe('Cześć, Adam!');
    expect(powitanieTrenera('łukasz')).toBe('Cześć, Łukasz!');
  });

  it('bez imienia wraca do formuly ogolnej', () => {
    // Puste metadane (starsze konto, konto demo) nie moga dac „Cześć, !”.
    expect(powitanieTrenera()).toBe('Cześć trenerze!');
    expect(powitanieTrenera(null)).toBe('Cześć trenerze!');
    expect(powitanieTrenera('   ')).toBe('Cześć trenerze!');
  });

  it('mobilny naglowek prosi o wersje bez wykrzyknika', () => {
    // Nagłówek telefonu to krótki wiersz „Cześć, Adam”, a nie osobna karta
    // z wykrzyknikiem.
    expect(powitanieTrenera('Adam', false)).toBe('Cześć, Adam');
    expect(powitanieTrenera(null, false)).toBe('Cześć trenerze');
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

  it('plakietka uzywa tokenow motywu i ma bezpieczny fallback', () => {
    expect(getKolorBadge('green')).toBe('bg-green-500/10 text-ok border-green-500/20');
    expect(getKolorBadge('purple')).toBe('bg-purple-500/10 text-fun border-purple-500/20');
    expect(getKolorBadge('slate')).toBe('bg-overlay-2 text-fg-muted border-line');
    expect(getKolorBadge(null)).toBe('bg-blue-500/10 text-info border-blue-500/20');
    expect(getKolorBadge('nieznany')).toBe('bg-blue-500/10 text-info border-blue-500/20');
  });
});

describe('odmienPoLiczbie', () => {
  it('odmienia dowolny rzeczownik regula jak dla wydarzen', () => {
    const trening = ['trening', 'treningi', 'treningów'] as const;

    expect(odmienPoLiczbie(0, trening)).toBe('treningów');
    expect(odmienPoLiczbie(1, trening)).toBe('trening');
    expect(odmienPoLiczbie(3, trening)).toBe('treningi');
    expect(odmienPoLiczbie(5, trening)).toBe('treningów');
    expect(odmienPoLiczbie(12, trening)).toBe('treningów');
    expect(odmienPoLiczbie(22, trening)).toBe('treningi');
    expect(odmienPoLiczbie(25, trening)).toBe('treningów');
    expect(odmienPoLiczbie(112, trening)).toBe('treningów');
  });

  it('dziala dla form nieregularnych (mecz / mecze / meczow)', () => {
    const mecz = ['mecz', 'mecze', 'meczów'] as const;

    expect(odmienPoLiczbie(1, mecz)).toBe('mecz');
    expect(odmienPoLiczbie(2, mecz)).toBe('mecze');
    expect(odmienPoLiczbie(8, mecz)).toBe('meczów');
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

describe('wybierzNadchodzace', () => {
  it('liczy dzień startowy i dni późniejsze, sortuje i tnie do limitu', () => {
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
    // Dzień startowy wchodzi (3 i 1 to 13 grudnia), a limit obejmuje najbliższe.
    expect(wynik.map((w) => w.id)).toEqual([3, 1]);
  });

  it('pomija wydarzenia sprzed dnia startowego', () => {
    const wynik = wybierzNadchodzace(
      [
        trening({ id: 1, data: '2026-12-11' }),
        trening({ id: 2, data: '2026-12-12' }),
      ],
      '2026-12-12',
    );
    expect(wynik.map((w) => w.id)).toEqual([2]);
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

describe('dniOdDzisiaj', () => {
  const tydzien = [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ];

  it('startuje od dzisiaj i zostawia kolejne dni', () => {
    // Sroda: dni, ktore minely, wypadaja — trener przewija w dol, wiec lista
    // ma isc od dzisiaj w przod.
    expect(dniOdDzisiaj(tydzien, '2026-12-09')).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('w poniedzialek pokazuje caly tydzien', () => {
    expect(dniOdDzisiaj(tydzien, '2026-12-07')).toEqual(tydzien);
  });

  it('poza ogladanym tygodniem nie zmienia kolejnosci', () => {
    // Poza ogladanym tygodniem nie ma "dzisiaj" w zestawie dni, wiec helper
    // zostawia dni w kolejnosci kalendarzowej (np. dla innego zakresu danych).
    expect(dniOdDzisiaj(tydzien, '2026-12-20')).toEqual(tydzien);
    expect(dniOdDzisiaj(tydzien, '2026-11-30')).toEqual(tydzien);
  });

  it('nie zmienia tablicy wejsciowej', () => {
    const dni = [...tydzien];
    dniOdDzisiaj(dni, '2026-12-11');
    expect(dni).toEqual(tydzien);
  });
});

describe('formatDzienTyg', () => {
  it('zwraca krotka nazwe dnia bez kropki', () => {
    expect(formatDzienTyg(new Date('2026-12-07T00:00:00'))).toBe('pon');
  });
});

describe('formatDzienDlugoPL', () => {
  it('sklada maly dzien tygodnia z data bez przecinka', () => {
    expect(formatDzienDlugoPL('2026-12-14')).toBe('poniedziałek 14 grudnia');
    expect(formatDzienDlugoPL('2026-12-20')).toBe('niedziela 20 grudnia');
  });
});

describe('formatDzienNaglowekPL', () => {
  it('formatuje dzien i date wielkimi literami — wspolnie dla dni z zajęciami i wolnych', () => {
    expect(formatDzienNaglowekPL('2026-12-18')).toBe('PIĄTEK, 18 GRUDNIA');
    expect(formatDzienNaglowekPL('2026-12-20')).toBe('NIEDZIELA, 20 GRUDNIA');
    expect(formatDzienNaglowekPL('2026-12-17')).toBe('CZWARTEK, 17 GRUDNIA');
  });
});

describe('dniPulpituMobilnego', () => {
  it('zawsze zwraca dzisiaj i dokladnie 4 kolejne dni kalendarzowe', () => {
    expect(dniPulpituMobilnego('2026-12-18')).toEqual([
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ]);
  });

  it('przechodzi przez granice miesiaca, roku i zmiany czasu', () => {
    expect(dniPulpituMobilnego('2026-12-30')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    const okno = dniPulpituMobilnego('2026-03-29');
    expect(okno).toHaveLength(5);
    expect(new Set(okno).size).toBe(5);
    expect(okno[4]).toBe('2026-04-02');
  });
});

describe('oznaczenieMeczu', () => {
  it('mecz u siebie ma szary skrot D i nazwe rywala', () => {
    expect(
      oznaczenieMeczu(
        trening({
          typ: 'mecz',
          is_home: true,
          przeciwnik: ' Orzeł Zaborze ',
        }),
      ),
    ).toEqual({ skrot: 'D', opis: 'Mecz u siebie', etykieta: 'Orzeł Zaborze' });
  });

  it('sparing na wyjezdzie ma skrot W i nazwe rywala', () => {
    expect(
      oznaczenieMeczu(
        trening({
          typ: 'sparing',
          is_home: false,
          przeciwnik: 'Piast Gliwice',
        }),
      ),
    ).toEqual({ skrot: 'W', opis: 'Mecz na wyjeździe', etykieta: 'Piast Gliwice' });
  });

  it('brak is_home (starsze wydarzenie) traktuje jak mecz u siebie', () => {
    expect(
      oznaczenieMeczu(trening({ typ: 'mecz', is_home: null, przeciwnik: 'Raków' })),
    ).toEqual({ skrot: 'D', opis: 'Mecz u siebie', etykieta: 'Raków' });
  });

  it('bez przeciwnika pokazuje miejsce wydarzenia albo opis strony', () => {
    expect(
      oznaczenieMeczu(
        trening({ typ: 'mecz', is_home: true, przeciwnik: '  ', miejsce: 'Boisko szkolne' }),
      ),
    ).toEqual({ skrot: 'D', opis: 'Mecz u siebie', etykieta: 'Boisko szkolne' });
    expect(
      oznaczenieMeczu(trening({ typ: 'sparing', is_home: false, przeciwnik: null, miejsce: null })),
    ).toEqual({ skrot: 'W', opis: 'Mecz na wyjeździe', etykieta: 'na wyjeździe' });
    expect(
      oznaczenieMeczu(trening({ typ: 'mecz', is_home: true, przeciwnik: null, miejsce: null })),
    ).toEqual({ skrot: 'D', opis: 'Mecz u siebie', etykieta: 'u siebie' });
  });

  it('zwykly trening nie dostaje znaczka meczu', () => {
    expect(oznaczenieMeczu(trening({ typ: 'trening', przeciwnik: 'Orzeł' }))).toBeNull();
    expect(oznaczenieMeczu(trening({ typ: 'inne' }))).toBeNull();
  });
});

describe('formatTypWydarzenia', () => {
  it('podnosi tylko pierwsza litere typu', () => {
    expect(formatTypWydarzenia('mecz')).toBe('Mecz');
    expect(formatTypWydarzenia('trening')).toBe('Trening');
    expect(formatTypWydarzenia('sparing')).toBe('Sparing');
  });

  it('nie psuje typu, ktory juz ma wielka litere', () => {
    expect(formatTypWydarzenia('Mecz')).toBe('Mecz');
    expect(formatTypWydarzenia('INNE')).toBe('INNE');
  });

  it('przycina spacje i nie wywraca sie na pustej wartosci', () => {
    expect(formatTypWydarzenia('  mecz  ')).toBe('Mecz');
    expect(formatTypWydarzenia('')).toBe('');
    expect(formatTypWydarzenia(null)).toBe('');
    expect(formatTypWydarzenia(undefined)).toBe('');
  });

  it('tłumaczy klucz motoryki na polską etykietę (bez podkreślnika)', () => {
    expect(formatTypWydarzenia('trening_motoryczny')).toBe('Trening motoryczny');
    expect(formatTypWydarzenia('trening_motoryczny')).not.toContain('_');
  });
});

describe('etykietaDruzyny', () => {
  it('woli rocznik, bo miesci sie na waskim ekranie', () => {
    expect(etykietaDruzyny({ druzyna_rocznik: 2019, druzyna_nazwa: 'KS Wielopole 2019' })).toBe(
      '2019',
    );
  });

  it('bez rocznika pokazuje nazwe druzyny', () => {
    expect(etykietaDruzyny({ druzyna_rocznik: null, druzyna_nazwa: 'KS Wielopole' })).toBe(
      'KS Wielopole',
    );
  });

  it('bez danych o druzynie nie renderuje niczego', () => {
    expect(etykietaDruzyny({})).toBeNull();
    expect(etykietaDruzyny({ druzyna_rocznik: null, druzyna_nazwa: '   ' })).toBeNull();
  });
});
