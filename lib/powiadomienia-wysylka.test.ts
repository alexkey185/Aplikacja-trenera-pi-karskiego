import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureException } from '@sentry/nextjs';
import { wyslijPush } from '@/lib/push';
import { powiadomKadreOZgloszeniu } from './powiadomienia-wysylka';

/**
 * Sprawdzamy decyzje „do kogo” i „z jaką treścią”, a nie samą wysyłkę
 * (tę pokrywa `lib/push.test.ts`). Baza i push są tu zaślepkami.
 */

const stan = vi.hoisted(() => ({
  druzyna: { data: { user_id: 'wlasciciel' } as { user_id: string } | null, error: null as unknown },
  czlonkowie: { data: [] as { user_id: string; rola: string }[] | null, error: null as unknown },
  deklaracje: { data: [] as { status: string }[] | null, error: null as unknown },
}));

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/lib/push', () => ({ wyslijPush: vi.fn() }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const odpowiedz = tabela === 'druzyny' ? stan.druzyna : stan.czlonkowie;
      const zapytanie = {
        select: () => zapytanie,
        // Licznik zgłoszeń wydarzenia (`deklaracje_obecnosci`) kończy się na `eq`,
        // zapytania o drużynę — na `maybeSingle()` / `in()`.
        eq: () =>
          tabela === 'deklaracje_obecnosci' ? Promise.resolve(stan.deklaracje) : zapytanie,
        in: async () => odpowiedz,
        maybeSingle: async () => odpowiedz,
      };
      return zapytanie;
    },
  }),
}));

const push = vi.mocked(wyslijPush);

const zgloszenie = {
  druzynaId: 'druzyna-1',
  treningId: 42,
  zawodnikId: 7,
  zawodnik: 'Jan Barański',
  status: 'nieobecny' as const,
  powod: 'Choroba',
  dataOd: '2026-12-12',
  dataDo: '2026-12-12',
};

const obecnosc = { ...zgloszenie, status: 'obecny' as const, powod: null };

beforeEach(() => {
  vi.clearAllMocks();
  stan.druzyna = { data: { user_id: 'wlasciciel' }, error: null };
  stan.czlonkowie = {
    data: [
      { user_id: 'wlasciciel', rola: 'admin' },
      { user_id: 'trener-1', rola: 'trener' },
    ],
    error: null,
  };
  stan.deklaracje = { data: [], error: null };
  push.mockResolvedValue(1);
});

describe('powiadomKadreOZgloszeniu', () => {
  it('zbiera właściciela i trenerów drużyny bez duplikatów', async () => {
    await powiadomKadreOZgloszeniu(zgloszenie);

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toEqual(['wlasciciel', 'trener-1']);
  });

  it('prowadzi kliknięcie na listę obecności tego wydarzenia', async () => {
    await powiadomKadreOZgloszeniu(zgloszenie);

    expect(push.mock.calls[0][1]).toMatchObject({
      title: 'Zgłoszona nieobecność: Jan Barański',
      url: '/kalendarz/42/obecnosc',
      tag: 'nieobecnosc-7-2026-12-12',
    });
  });

  it('nie powiadamia zgłaszającego o jego własnym zgłoszeniu', async () => {
    await powiadomKadreOZgloszeniu({ ...zgloszenie, zglaszajacyId: 'trener-1' });

    expect(push.mock.calls[0][0]).toEqual(['wlasciciel']);
  });

  it('gdy cała kadra to zgłaszający, nie wysyła nic', async () => {
    stan.druzyna = { data: { user_id: 'wlasciciel' }, error: null };
    stan.czlonkowie = { data: [], error: null };

    const dostarczone = await powiadomKadreOZgloszeniu({
      ...zgloszenie,
      zglaszajacyId: 'wlasciciel',
    });

    expect(dostarczone).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  it('drużyna bez właściciela i bez trenerów nikogo nie powiadamia', async () => {
    stan.druzyna = { data: null, error: null };
    stan.czlonkowie = { data: [], error: null };

    expect(await powiadomKadreOZgloszeniu(zgloszenie)).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  it('pomija wiersze członków bez konta (puste `user_id`)', async () => {
    stan.czlonkowie = {
      data: [
        { user_id: '', rola: 'trener' },
        { user_id: 'trener-1', rola: 'trener' },
      ],
      error: null,
    };

    await powiadomKadreOZgloszeniu(zgloszenie);

    expect(push.mock.calls[0][0]).toEqual(['wlasciciel', 'trener-1']);
  });

  it('awaria wysyłki nie rzuca wyjątku — deklaracja jest już zapisana', async () => {
    push.mockRejectedValueOnce(new Error('usługa push padła'));

    const dostarczone = await powiadomKadreOZgloszeniu(zgloszenie);

    expect(dostarczone).toBe(0);
    expect(captureException).toHaveBeenCalledTimes(1);
  });

  it('zwraca liczbę urządzeń, do których push dotarł', async () => {
    push.mockResolvedValue(3);

    expect(await powiadomKadreOZgloszeniu(zgloszenie)).toBe(3);
  });
});

describe('powiadomKadreOZgloszeniu — zadeklarowana obecność', () => {
  it('też powiadamia kadrę i niesie licznik zgłoszeń wydarzenia', async () => {
    stan.deklaracje = {
      data: [{ status: 'obecny' }, { status: 'obecny' }, { status: 'nieobecny' }],
      error: null,
    };

    await powiadomKadreOZgloszeniu(obecnosc);

    expect(push.mock.calls[0][1]).toMatchObject({
      title: 'Zgłoszona obecność: Jan Barański',
      body: '12.12.2026 · 2 obecnych, 1 nieobecny. Kliknij, aby zobaczyć listę.',
      url: '/kalendarz/42/obecnosc',
      tag: 'obecnosc-42',
    });
  });

  it('tag jest wspólny dla wydarzenia — kolejne potwierdzenia zastępują jeden alert', async () => {
    await powiadomKadreOZgloszeniu(obecnosc);
    await powiadomKadreOZgloszeniu({ ...obecnosc, zawodnikId: 8, zawodnik: 'Ala Nowak' });

    expect(push).toHaveBeenCalledTimes(2);
    expect(push.mock.calls[0][1].tag).toBe(push.mock.calls[1][1].tag);
  });

  it('nie łączy pusha o obecności z alertem o nieobecności', async () => {
    await powiadomKadreOZgloszeniu(obecnosc);
    await powiadomKadreOZgloszeniu(zgloszenie);

    expect(push.mock.calls[0][1].tag).not.toBe(push.mock.calls[1][1].tag);
  });

  it('błąd licznika nie blokuje pusha — treść leci bez liczb', async () => {
    stan.deklaracje = { data: null, error: { message: 'baza padła' } };

    await powiadomKadreOZgloszeniu(obecnosc);

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][1]).toMatchObject({
      title: 'Zgłoszona obecność: Jan Barański',
      body: '12.12.2026. Kliknij, aby zobaczyć listę.',
    });
  });

  it('zgłaszający nie dostaje pusha o własnej obecności', async () => {
    await powiadomKadreOZgloszeniu({ ...obecnosc, zglaszajacyId: 'trener-1' });

    expect(push.mock.calls[0][0]).toEqual(['wlasciciel']);
  });
});
