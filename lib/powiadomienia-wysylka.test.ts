import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureException } from '@sentry/nextjs';
import { wyslijPush } from '@/lib/push';
import { powiadomKadreOZgloszeniu, rodziceDruzyny } from './powiadomienia-wysylka';

/**
 * Sprawdzamy decyzje „do kogo” i „z jaką treścią”, a nie samą wysyłkę
 * (tę pokrywa `lib/push.test.ts`). Baza i push są tu zaślepkami.
 */

const stan = vi.hoisted(() => ({
  druzyna: { data: { user_id: 'wlasciciel' } as { user_id: string } | null, error: null as unknown },
  czlonkowie: { data: [] as { user_id: string; rola: string }[] | null, error: null as unknown },
  deklaracje: { data: [] as { status: string }[] | null, error: null as unknown },
  zawodnicy: { data: [] as { id: number }[] | null, error: null as unknown },
  opiekunowie: { data: [] as { user_id: string }[] | null, error: null as unknown },
  // Symulacja wyjątku klienta (np. brak `SUPABASE_SERVICE_ROLE_KEY`) w `in()`.
  wybuch: false,
}));

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/lib/push', () => ({ wyslijPush: vi.fn() }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      // Jedna zaślepka na wszystkie tabele, które `powiadomienia-wysylka.ts`
      // czyta: drużyna i członkowie (kadra), zawodnicy i opiekunowie (rodzice),
      // deklaracje (licznik obecności).
      const odpowiedz =
        tabela === 'druzyny'
          ? stan.druzyna
          : tabela === 'zawodnicy'
            ? stan.zawodnicy
            : tabela === 'zawodnik_opiekunowie'
              ? stan.opiekunowie
              : tabela === 'deklaracje_obecnosci'
                ? stan.deklaracje
                : stan.czlonkowie;
      const zapytanie = {
        select: () => zapytanie,
        // Licznik zgłoszeń i zawodnicy kończą się na `eq`, członkowie
        // i opiekunowie — na `in()`, drużyna — na `maybeSingle()`.
        eq: () =>
          tabela === 'deklaracje_obecnosci' || tabela === 'zawodnicy'
            ? Promise.resolve(odpowiedz)
            : zapytanie,
        in: async () => {
          if (stan.wybuch) throw new Error('brak klucza service_role');
          return odpowiedz;
        },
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
  stan.zawodnicy = { data: [], error: null };
  stan.opiekunowie = { data: [], error: null };
  stan.wybuch = false;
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
      title: 'Nieobecność zgłoszona',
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
      title: 'Obecność zgłoszona',
      body: 'Jan Barański · 12.12.2026 · 2 obecnych, 1 nieobecny. Kliknij, aby zobaczyć listę.',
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
      title: 'Obecność zgłoszona',
      body: 'Jan Barański · 12.12.2026. Kliknij, aby zobaczyć listę.',
    });
  });

  it('zgłaszający nie dostaje pusha o własnej obecności', async () => {
    await powiadomKadreOZgloszeniu({ ...obecnosc, zglaszajacyId: 'trener-1' });

    expect(push.mock.calls[0][0]).toEqual(['wlasciciel']);
  });
});

describe('rodziceDruzyny', () => {
  beforeEach(() => {
    stan.zawodnicy = { data: [{ id: 11 }, { id: 12 }], error: null };
    stan.opiekunowie = {
      data: [{ user_id: 'mama-1' }, { user_id: 'tata-2' }],
      error: null,
    };
  });

  it('zbiera opiekunów wszystkich zawodników drużyny', async () => {
    expect(await rodziceDruzyny('druzyna-1')).toEqual(['mama-1', 'tata-2']);
  });

  it('rodzic dwójki dzieci dostaje jeden wpis — deduplikacja po user_id', async () => {
    stan.opiekunowie = {
      data: [
        { user_id: 'mama-1' }, // dziecko 11
        { user_id: 'mama-1' }, // dziecko 12 — rodzeństwo w jednej drużynie
        { user_id: 'tata-2' },
      ],
      error: null,
    };

    const odbiorcy = await rodziceDruzyny('druzyna-1');

    expect(odbiorcy).toEqual(['mama-1', 'tata-2']);
    expect(new Set(odbiorcy).size).toBe(odbiorcy.length);
  });

  it('pusta drużyna nie pyta o opiekunów i zwraca pustą tablicę', async () => {
    stan.zawodnicy = { data: [], error: null };

    expect(await rodziceDruzyny('pusta-druzyna')).toEqual([]);
  });

  it('pomija osobę wykonującą akcję (trener z podwójną rolą nie dostaje własnego pusha)', async () => {
    stan.opiekunowie = {
      data: [
        { user_id: 'trener-1' }, // trener, który jest też rodzicem w tej drużynie
        { user_id: 'mama-1' },
        { user_id: 'tata-2' },
      ],
      error: null,
    };

    expect(await rodziceDruzyny('druzyna-1', 'trener-1')).toEqual(['mama-1', 'tata-2']);
  });

  it('wykluczenie nie zmienia listy, gdy wykonawca nie jest rodzicem', async () => {
    expect(await rodziceDruzyny('druzyna-1', 'ktos-z-kadry')).toEqual(['mama-1', 'tata-2']);
  });

  it('gdy wszyscy rodzice są wykluczeni, lista jest pusta', async () => {
    stan.opiekunowie = { data: [{ user_id: 'mama-1' }], error: null };

    expect(await rodziceDruzyny('druzyna-1', 'mama-1')).toEqual([]);
  });

  it('pomija wiersze opiekunów bez konta (puste user_id)', async () => {
    stan.opiekunowie = {
      data: [{ user_id: '' }, { user_id: 'mama-1' }],
      error: null,
    };

    expect(await rodziceDruzyny('druzyna-1')).toEqual(['mama-1']);
  });

  it('błąd odczytu zawodników loguje i zwraca pustą tablicę, nie rzuca', async () => {
    stan.zawodnicy = { data: null, error: { message: 'baza padła' } };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(rodziceDruzyny('druzyna-1')).resolves.toEqual([]);
      expect(log).toHaveBeenCalled();
      expect(captureException).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it('błąd odczytu opiekunów loguje i zwraca pustą tablicę, nie rzuca', async () => {
    stan.opiekunowie = { data: null, error: { message: 'RLS nie wpuścił' } };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(rodziceDruzyny('druzyna-1')).resolves.toEqual([]);
      expect(log).toHaveBeenCalled();
      expect(captureException).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it('wyjątek klienta (np. brak service_role) kończy się pustą tablicą', async () => {
    stan.wybuch = true;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(rodziceDruzyny('druzyna-1')).resolves.toEqual([]);
      expect(captureException).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });
});
