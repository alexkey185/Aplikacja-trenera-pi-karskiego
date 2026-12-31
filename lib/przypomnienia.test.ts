import { beforeEach, describe, expect, it, vi } from 'vitest';
import { wyslijPush } from '@/lib/push';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import {
  czyDoPrzypomnienia,
  grupujDzieci,
  jutrzejszaDataWarszawa,
  odbiorcyPrzypomnienia,
  wyslijPrzypomnienia,
} from './przypomnienia';

/**
 * Cron przypomnień (Sprint B, etap 3).
 *
 * Baza i push są zaślepkami — sprawdzamy decyzje: kto dostaje przypomnienie,
 * kogo pomijamy (odwołane, już przypomniane, komplet deklaracji) i czy cron
 * jest idempotentny (znacznik `przypomnienie_wyslane_at`).
 */

type WierszWydarzenia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  miejsce: string | null;
  przeciwnik: string | null;
  druzyna_id: string;
  odwolany: boolean | null;
  przypomnienie_wyslane_at: string | null;
};

const stan = vi.hoisted(() => ({
  wydarzenia: [] as WierszWydarzenia[],
  zawodnicy: [] as { id: number }[],
  deklaracje: [] as { zawodnik_id: number }[],
  opiekunowie: [] as { user_id: string | null; zawodnik_id: number }[],
  aktualizacje: [] as Record<string, unknown>[],
}));

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/lib/push', () => ({ wyslijPush: vi.fn() }));
vi.mock('@/lib/powiadomienia-wysylka', () => ({ rodziceDruzyny: vi.fn() }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      // Jedna zaślepka na wszystkie tabele crona; łańcuch filtrów zwraca ten
      // sam obiekt, a `then` oddaje dane właściwej tabeli.
      const zapytanie = {
        select: () => zapytanie,
        eq: () => zapytanie,
        is: () => zapytanie,
        in: () => zapytanie,
        order: () => zapytanie,
        update: (wartosci: Record<string, unknown>) => {
          if (tabela === 'treningi') stan.aktualizacje.push(wartosci);
          return zapytanie;
        },
        then: (resolve: (wynik: unknown) => void) => {
          if (tabela === 'zawodnicy') return resolve({ data: stan.zawodnicy, error: null });
          if (tabela === 'deklaracje_obecnosci') {
            return resolve({ data: stan.deklaracje, error: null });
          }
          if (tabela === 'zawodnik_opiekunowie') {
            return resolve({ data: stan.opiekunowie, error: null });
          }
          return resolve({ data: stan.wydarzenia, error: null });
        },
      };
      return zapytanie;
    },
  }),
}));

const push = vi.mocked(wyslijPush);
const rodzice = vi.mocked(rodziceDruzyny);

beforeEach(() => {
  vi.clearAllMocks();
  stan.wydarzenia = [];
  stan.zawodnicy = [];
  stan.deklaracje = [];
  stan.opiekunowie = [];
  stan.aktualizacje = [];
  push.mockResolvedValue(1);
  rodzice.mockResolvedValue(['mama-1', 'tata-2']);
});

describe('jutrzejszaDataWarszawa', () => {
  it('liczy jutro w strefie Europe/Warsaw, nie w UTC', () => {
    // 23:30 UTC w grudniu = 00:30 następnego dnia w Warszawie.
    expect(jutrzejszaDataWarszawa(new Date('2026-12-12T23:30:00Z'))).toBe('2026-12-14');
    // 22:30 UTC = 23:30 w Warszawie — wciąż ten sam dzień.
    expect(jutrzejszaDataWarszawa(new Date('2026-12-12T22:30:00Z'))).toBe('2026-12-13');
  });

  it('przechodzi przez koniec miesiąca i roku', () => {
    expect(jutrzejszaDataWarszawa(new Date('2026-12-31T10:00:00Z'))).toBe('2027-01-01');
    expect(jutrzejszaDataWarszawa(new Date('2026-02-28T10:00:00Z'))).toBe('2026-03-01');
  });

  it('nie gubi dnia przy zmianie czasu (doba 23/25 h)', () => {
    // Noc z 28 na 29 marca 2026 (UTC+1 → UTC+2).
    expect(jutrzejszaDataWarszawa(new Date('2026-03-28T12:00:00Z'))).toBe('2026-03-29');
    // Noc z 24 na 25 października 2026 (UTC+2 → UTC+1).
    expect(jutrzejszaDataWarszawa(new Date('2026-10-24T12:00:00Z'))).toBe('2026-10-25');
  });
});

describe('czyDoPrzypomnienia', () => {
  it('przepuszcza tylko nieodwołane i jeszcze nieprzypomniane', () => {
    expect(czyDoPrzypomnienia({ odwolany: false, przypomnienie_wyslane_at: null })).toBe(true);
    expect(czyDoPrzypomnienia({ odwolany: null, przypomnienie_wyslane_at: null })).toBe(true);
  });

  it('pomija odwołane i już przypomniane', () => {
    expect(czyDoPrzypomnienia({ odwolany: true, przypomnienie_wyslane_at: null })).toBe(false);
    expect(
      czyDoPrzypomnienia({ odwolany: false, przypomnienie_wyslane_at: '2026-12-11T17:00:00Z' }),
    ).toBe(false);
  });
});

describe('grupujDzieci', () => {
  it('skleja rodzeństwo jednego rodzica i pomija puste user_id', () => {
    expect(
      grupujDzieci([
        { user_id: 'mama-1', zawodnik_id: 11 },
        { user_id: 'mama-1', zawodnik_id: 12 },
        { user_id: null, zawodnik_id: 13 },
      ]),
    ).toEqual([{ userId: 'mama-1', zawodnikIds: [11, 12] }]);
  });
});

describe('odbiorcyPrzypomnienia', () => {
  const dzieci = [
    { userId: 'mama-1', zawodnikIds: [11, 12] },
    { userId: 'tata-2', zawodnikIds: [13] },
  ];

  it('rodzic z dwójką dzieci, z których jedno ma deklarację, dostaje JEDEN push', () => {
    const odbiorcy = odbiorcyPrzypomnienia({
      rodzice: ['mama-1', 'tata-2'],
      dzieci,
      zadeklarowaniZawodnicy: new Set([11, 13]),
    });

    expect(odbiorcy).toEqual(['mama-1']);
  });

  it('rodzic z kompletem deklaracji nie dostaje przypomnienia', () => {
    const odbiorcy = odbiorcyPrzypomnienia({
      rodzice: ['mama-1', 'tata-2'],
      dzieci,
      zadeklarowaniZawodnicy: new Set([11, 12, 13]),
    });

    expect(odbiorcy).toEqual([]);
  });

  it('rodzic spoza listy `rodziceDruzyny` nie jest odbiorcą (np. konto demo)', () => {
    const odbiorcy = odbiorcyPrzypomnienia({
      rodzice: ['tata-2'],
      dzieci,
      zadeklarowaniZawodnicy: new Set(),
    });

    expect(odbiorcy).toEqual(['tata-2']);
  });
});

describe('wyslijPrzypomnienia', () => {
  const wydarzenie = (nadpisz: Partial<WierszWydarzenia> = {}): WierszWydarzenia => ({
    id: 42,
    data: '2026-12-13',
    godzina: '17:00:00',
    typ: 'trening',
    miejsce: 'Orlik',
    przeciwnik: null,
    druzyna_id: 'druzyna-1',
    odwolany: false,
    przypomnienie_wyslane_at: null,
    ...nadpisz,
  });

  it('wysyła przypomnienie z tagiem i linkiem do panelu rodzica', async () => {
    stan.wydarzenia = [wydarzenie()];
    stan.zawodnicy = [{ id: 11 }, { id: 12 }];
    stan.deklaracje = [{ zawodnik_id: 11 }];
    rodzice.mockResolvedValue(['mama-1']);
    stan.opiekunowie = [
      { user_id: 'mama-1', zawodnik_id: 11 },
      { user_id: 'mama-1', zawodnik_id: 12 },
    ];

    const metryki = await wyslijPrzypomnienia(new Date('2026-12-12T17:00:00Z'));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toEqual(['mama-1']);
    expect(push.mock.calls[0][1]).toMatchObject({
      title: 'Jutro zajęcia',
      url: '/rodzic',
      tag: 'przypomnienie-42',
    });
    expect(metryki).toEqual({ wydarzenia: 1, odbiorcy: 1 });
  });

  it('pomija rodzica z kompletem deklaracji — nie wysyła nic', async () => {
    stan.wydarzenia = [wydarzenie()];
    stan.zawodnicy = [{ id: 11 }];
    stan.deklaracje = [{ zawodnik_id: 11 }];
    stan.opiekunowie = [{ user_id: 'mama-1', zawodnik_id: 11 }];

    const metryki = await wyslijPrzypomnienia(new Date('2026-12-12T17:00:00Z'));

    expect(push).not.toHaveBeenCalled();
    // Wydarzenie i tak jest oznaczone — inaczej cron wracałby do niego w kółko.
    expect(stan.aktualizacje).toHaveLength(1);
    expect(metryki).toEqual({ wydarzenia: 1, odbiorcy: 0 });
  });

  it('pomija odwołane wydarzenie i już przypomniane', async () => {
    stan.wydarzenia = [
      wydarzenie({ id: 1, odwolany: true }),
      wydarzenie({ id: 2, przypomnienie_wyslane_at: '2026-12-11T17:00:00Z' }),
    ];
    stan.zawodnicy = [{ id: 11 }];
    stan.opiekunowie = [{ user_id: 'mama-1', zawodnik_id: 11 }];

    const metryki = await wyslijPrzypomnienia(new Date('2026-12-12T17:00:00Z'));

    expect(push).not.toHaveBeenCalled();
    expect(stan.aktualizacje).toHaveLength(0);
    expect(metryki).toEqual({ wydarzenia: 0, odbiorcy: 0 });
  });

  it('zapisuje `przypomnienie_wyslane_at` po przetworzeniu wydarzenia', async () => {
    stan.wydarzenia = [wydarzenie()];
    stan.zawodnicy = [{ id: 11 }];
    stan.opiekunowie = [{ user_id: 'mama-1', zawodnik_id: 11 }];
    rodzice.mockResolvedValue(['mama-1']);

    await wyslijPrzypomnienia(new Date('2026-12-12T17:00:00Z'));

    expect(stan.aktualizacje[0]).toHaveProperty('przypomnienie_wyslane_at');
    expect(typeof stan.aktualizacje[0].przypomnienie_wyslane_at).toBe('string');
  });

  it('brak rodziców w drużynie kończy się bez pusha, ale ze znacznikiem', async () => {
    stan.wydarzenia = [wydarzenie()];
    rodzice.mockResolvedValue([]);
    stan.zawodnicy = [{ id: 11 }];

    const metryki = await wyslijPrzypomnienia(new Date('2026-12-12T17:00:00Z'));

    expect(push).not.toHaveBeenCalled();
    expect(stan.aktualizacje).toHaveLength(1);
    expect(metryki).toEqual({ wydarzenia: 1, odbiorcy: 0 });
  });
});

