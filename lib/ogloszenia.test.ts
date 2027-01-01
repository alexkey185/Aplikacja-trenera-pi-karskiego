import { describe, expect, it } from 'vitest';

import {
  aktywneOgloszenia,
  cialoOgloszenia,
  czyAktywne,
  dataOgloszenia,
  etykietaWyswietlen,
  liczbaNieprzeczytanych,
  oznaczPrzeczytane,
  policzWyswietlenia,
  opisWaznosci,
  tekstOgloszeniaNaWhatsApp,
  tytulOgloszenia,
  wczytajPrzeczytane,
  wygasaZaDni,
  type Ogloszenie,
} from './ogloszenia';
import { OGLOSZENIE_TRESC_MAX, dodajOgloszenieSchema } from './schemas';

const TERAZ = new Date('2026-12-20T10:00:00.000Z');

function ogloszenie(id: string, createdAt: string, wygasaAt: string | null = null): Ogloszenie {
  return {
    id,
    druzynaId: 'd1',
    druzynaNazwa: 'Orliki 2014',
    tresc: `Treść ${id}`,
    wygasaAt,
    createdAt,
    autorId: 'u1',
  };
}

describe('ogłoszenia drużyny — logika', () => {
  it('pomija wygasłe i zostawia bez terminu', () => {
    const lista = [
      ogloszenie('a', '2026-12-19T10:00:00.000Z'),
      ogloszenie('b', '2026-12-18T10:00:00.000Z', '2026-12-19T10:00:00.000Z'),
      ogloszenie('c', '2026-12-17T10:00:00.000Z', '2026-12-25T10:00:00.000Z'),
    ];

    const aktywne = aktywneOgloszenia(lista, 3, TERAZ);
    expect(aktywne.map((o) => o.id)).toEqual(['a', 'c']);
    expect(czyAktywne(lista[1]!, TERAZ)).toBe(false);
  });

  it('sortuje od najnowszego i tnie do limitu (3 na panelu)', () => {
    const lista = [
      ogloszenie('starsze', '2026-12-01T10:00:00.000Z'),
      ogloszenie('nowe', '2026-12-19T10:00:00.000Z'),
      ogloszenie('srednie', '2026-12-10T10:00:00.000Z'),
      ogloszenie('najnowsze', '2026-12-20T09:00:00.000Z'),
    ];

    expect(aktywneOgloszenia(lista, 3, TERAZ).map((o) => o.id)).toEqual([
      'najnowsze',
      'nowe',
      'srednie',
    ]);
  });

  it('wygasaZaDni: null/0/śmieci → brak terminu, 7 → tydzień', () => {
    expect(wygasaZaDni(null, TERAZ)).toBeNull();
    expect(wygasaZaDni(0, TERAZ)).toBeNull();
    expect(wygasaZaDni(Number.NaN, TERAZ)).toBeNull();
    expect(wygasaZaDni(7, TERAZ)).toBe('2026-12-27T10:00:00.000Z');
  });

  it('opisWaznosci mówi po ludzku, a dla wygasłego milczy', () => {
    expect(opisWaznosci(null, TERAZ)).toBeNull();
    expect(opisWaznosci('2026-12-19T10:00:00.000Z', TERAZ)).toBeNull();
    expect(opisWaznosci('2026-12-20T20:00:00.000Z', TERAZ)).toBe('Wygasa dziś');
    expect(opisWaznosci('2026-12-22T10:00:00.000Z', TERAZ)).toBe('Jeszcze 2 dni');
    expect(opisWaznosci('2026-12-31T10:00:00.000Z', TERAZ)).toContain('Ważne do');
  });

  it('tekst na WhatsApp dokłada nazwę drużyny tylko, gdy jest', () => {
    expect(tekstOgloszeniaNaWhatsApp({ tresc: '  Hala w piątek.  ', druzynaNazwa: 'Orliki 2014' })).toBe(
      'Orliki 2014 — Hala w piątek.',
    );
    expect(tekstOgloszeniaNaWhatsApp({ tresc: 'Hala w piątek.', druzynaNazwa: null })).toBe(
      'Hala w piątek.',
    );
    expect(tekstOgloszeniaNaWhatsApp({ tresc: 'Hala.', druzynaNazwa: '  ' })).toBe('Hala.');
  });

  it('tytulOgloszenia bierze pierwszą linię i skraca tylko długą', () => {
    expect(tytulOgloszenia('Zajęcia w piątek\nProszę o buty halowe.')).toBe('Zajęcia w piątek');
    expect(tytulOgloszenia('  Jedna linia bez entera  ')).toBe('Jedna linia bez entera');
    expect(tytulOgloszenia('')).toBe('');

    const dlugi = 'a'.repeat(100);
    const tytul = tytulOgloszenia(dlugi);
    expect(tytul.length).toBeLessThanOrEqual(60);
    expect(tytul.endsWith('…')).toBe(true);
  });

  it('cialoOgloszenia zwraca resztę treści albo pusty napis', () => {
    expect(cialoOgloszenia('Tytuł\nDruga linia\nTrzecia')).toBe('Druga linia\nTrzecia');
    expect(cialoOgloszenia('Tylko jedna linia')).toBe('');
    expect(cialoOgloszenia('Tytuł\n   \n  ')).toBe('');
  });

  it('dataOgloszenia liczy dzień w Europe/Warsaw, nie w UTC', () => {
    // 23:30 UTC 20.12 to już 00:30 21.12 w Warszawie — cięcie ISO dałoby 20.
    expect(dataOgloszenia('2026-12-20T23:30:00.000Z')).toBe('21.12');
    expect(dataOgloszenia('2026-12-20T10:00:00.000Z')).toBe('20.12');
    expect(dataOgloszenia('to-nie-jest-data')).toBe('');
  });
});

describe('licznik „Wyświetlone” u kadry', () => {
  it('liczy tylko rodziców drużyny, którzy otworzyli panel po publikacji', () => {
    const odczyty = new Map<string, string | null>([
      ['r1', '2026-12-20T12:00:00.000Z'],
      ['r2', '2026-12-19T12:00:00.000Z'],
      ['r3', null],
    ]);

    const licznik = policzWyswietlenia({
      rodzice: ['r1', 'r2', 'r3', 'r1'],
      odczyty,
      createdAt: '2026-12-20T10:00:00.000Z',
    });

    // Y = 3 unikalnych rodziców drużyny (duplikat `r1` odpadł), X = tylko `r1`
    // (jego odczyt panelu wypadł po publikacji; `r2` wszedł dzień wcześniej,
    // `r3` nigdy nie wszedł).
    expect(licznik).toEqual({ rodzice: 3, wyswietlone: 1 });
    expect(etykietaWyswietlen(licznik)).toBe('Wyświetlone: 1 / 3 rodziców');
  });

  it('bez rodziców i przy śmieciowej dacie publikacji nie kłamie', () => {
    expect(
      policzWyswietlenia({ rodzice: [], odczyty: new Map(), createdAt: '2026-12-20T10:00:00.000Z' }),
    ).toEqual({ rodzice: 0, wyswietlone: 0 });
    expect(
      policzWyswietlenia({
        rodzice: ['r1'],
        odczyty: new Map([['r1', '2026-12-20T12:00:00.000Z']]),
        createdAt: 'bzdura',
      }),
    ).toEqual({ rodzice: 1, wyswietlone: 0 });
  });
});

describe('„przeczytane” ogłoszenia (localStorage rodzica)', () => {
  it('wczytajPrzeczytane przeżyje śmieci i obce kształty', () => {
    expect(wczytajPrzeczytane(null)).toEqual({});
    expect(wczytajPrzeczytane('nie-json')).toEqual({});
    expect(wczytajPrzeczytane('[1,2,3]')).toEqual({});
    expect(wczytajPrzeczytane('{"a":"2026-12-20T10:00:00.000Z","b":123}')).toEqual({
      a: '2026-12-20T10:00:00.000Z',
    });
  });

  it('oznaczPrzeczytane nie nadpisuje istniejącego wpisu i nie mutuje wejścia', () => {
    const mapa = { a: '2026-12-20T10:00:00.000Z' };
    const nowa = oznaczPrzeczytane(mapa, 'a', '2026-12-21T10:00:00.000Z');
    expect(nowa).toEqual(mapa);
    expect(nowa).not.toBe(mapa);

    const zNowym = oznaczPrzeczytane(mapa, 'b', '2026-12-21T10:00:00.000Z');
    expect(Object.keys(zNowym)).toEqual(['a', 'b']);
    expect(mapa).not.toHaveProperty('b');
  });

  it('liczbaNieprzeczytanych liczy brakujące identyfikatory', () => {
    const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(liczbaNieprzeczytanych(lista, {})).toBe(3);
    expect(liczbaNieprzeczytanych(lista, { a: '2026-12-20T10:00:00.000Z' })).toBe(2);
    expect(liczbaNieprzeczytanych([], {})).toBe(0);
  });
});

describe('dodajOgloszenieSchema — walidacja Zod', () => {
  const UUID = '11111111-1111-4111-8111-111111111111';

  it('przyjmuje treść 1–280 znaków i terminy z UI', () => {
    const ok = dodajOgloszenieSchema.safeParse({
      druzynaId: UUID,
      tresc: '  Hala w piątek  ',
      dniWaznosci: 7,
      wyslijPush: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.tresc).toBe('Hala w piątek');
      expect(ok.data.dniWaznosci).toBe(7);
    }

    expect(
      dodajOgloszenieSchema.safeParse({ druzynaId: UUID, tresc: 'a'.repeat(OGLOSZENIE_TRESC_MAX) })
        .success,
    ).toBe(true);
  });

  it('odrzuca pustą i za długą treść', () => {
    const pusta = dodajOgloszenieSchema.safeParse({ druzynaId: UUID, tresc: '   ' });
    expect(pusta.success).toBe(false);
    if (!pusta.success) expect(pusta.error.issues[0]!.message).toBe('Napisz treść ogłoszenia.');

    const dluga = dodajOgloszenieSchema.safeParse({
      druzynaId: UUID,
      tresc: 'a'.repeat(OGLOSZENIE_TRESC_MAX + 1),
    });
    expect(dluga.success).toBe(false);
    if (!dluga.success) expect(dluga.error.issues[0]!.message).toContain('280');
  });

  it('odrzuca nieprawidłową drużynę i absurdalny termin ważności', () => {
    expect(dodajOgloszenieSchema.safeParse({ druzynaId: 'd1', tresc: 'Hej' }).success).toBe(false);
    expect(
      dodajOgloszenieSchema.safeParse({ druzynaId: UUID, tresc: 'Hej', dniWaznosci: 999 }).success,
    ).toBe(false);
  });

  it('przyjmuje zasięg „wszystkie moje drużyny” i odrzuca nieznany', () => {
    const wszystkie = dodajOgloszenieSchema.safeParse({
      druzynaId: UUID,
      tresc: 'Hej',
      zasieg: 'wszystkie',
    });
    expect(wszystkie.success).toBe(true);
    if (wszystkie.success) expect(wszystkie.data.zasieg).toBe('wszystkie');

    // Brak zasięgu = domyślnie jedna drużyna (stare wywołania bez zmian).
    const bezZasiegu = dodajOgloszenieSchema.safeParse({ druzynaId: UUID, tresc: 'Hej' });
    expect(bezZasiegu.success).toBe(true);
    if (bezZasiegu.success) expect(bezZasiegu.data.zasieg).toBeUndefined();

    expect(
      dodajOgloszenieSchema.safeParse({ druzynaId: UUID, tresc: 'Hej', zasieg: 'wszyscy' }).success,
    ).toBe(false);
  });
});
