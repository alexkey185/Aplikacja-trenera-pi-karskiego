import { describe, expect, it } from 'vitest';

import {
  aktywneOgloszenia,
  czyAktywne,
  opisWaznosci,
  tekstOgloszeniaNaWhatsApp,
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
});
