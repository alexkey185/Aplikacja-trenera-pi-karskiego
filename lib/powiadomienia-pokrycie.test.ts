import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  czyWartoDopraszac,
  etykietaPokrycia,
  getPokryciePush,
  procentPokrycia,
} from './powiadomienia-pokrycie';

/**
 * Sprawdzamy, kogo liczymy (osoby, nie wiersze) i jak znosimy awarię bazy.
 * Zapytania są zaślepką, więc test nie potrzebuje Supabase.
 */

const stan = vi.hoisted(() => ({
  zawodnicy: { data: [] as { id: number }[] | null, error: null as unknown },
  powiazania: { data: [] as { user_id: string }[] | null, error: null as unknown },
  subskrypcje: { data: [] as { user_id: string }[] | null, error: null as unknown },
}));

vi.mock('server-only', () => ({}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const odpowiedz =
        tabela === 'zawodnicy'
          ? stan.zawodnicy
          : tabela === 'zawodnik_opiekunowie'
            ? stan.powiazania
            : stan.subskrypcje;
      // Łańcuch `select().eq().in()` kończy się `await`, więc zapytanie musi
      // być „thenable” — inaczej `await` nigdy nie rozwiąże wyniku.
      const zapytanie = {
        select: () => zapytanie,
        eq: () => zapytanie,
        in: () => zapytanie,
        then: (rozwiaz: (wartosc: unknown) => unknown) => rozwiaz(odpowiedz),
      };
      return zapytanie;
    },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  stan.zawodnicy = { data: [{ id: 1 }, { id: 2 }], error: null };
  stan.powiazania = {
    data: [{ user_id: 'mama' }, { user_id: 'tata' }],
    error: null,
  };
  stan.subskrypcje = { data: [{ user_id: 'mama' }], error: null };
});

describe('getPokryciePush', () => {
  it('liczy opiekunów bez powtórzeń i tych, którzy mają subskrypcję', async () => {
    // Rodzeństwo: to samo konto podpięte do dwóch zawodników.
    stan.powiazania = {
      data: [
        { user_id: 'mama' },
        { user_id: 'mama' },
        { user_id: 'tata' },
      ],
      error: null,
    };

    await expect(getPokryciePush('druzyna-1')).resolves.toEqual({
      opiekunowie: 2,
      zPush: 1,
    });
  });

  it('subskrypcja spoza drużyny nie zawyża licznika', async () => {
    stan.subskrypcje = { data: [{ user_id: 'mama' }, { user_id: 'trener' }], error: null };

    await expect(getPokryciePush('druzyna-1')).resolves.toEqual({
      opiekunowie: 2,
      zPush: 1,
    });
  });

  it('bez zawodników zwraca zera bez pytania o subskrypcje', async () => {
    stan.zawodnicy = { data: [], error: null };

    await expect(getPokryciePush('druzyna-1')).resolves.toEqual({
      opiekunowie: 0,
      zPush: 0,
    });
  });

  it('przy błędzie bazy zwraca null — kafel ma zniknąć, nie wywalić kadry', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    stan.subskrypcje = { data: null, error: { message: 'brak uprawnień' } };

    await expect(getPokryciePush('druzyna-1')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith('[pokrycie-push] subskrypcje:', 'brak uprawnień');

    warn.mockRestore();
  });

  it('bez id drużyny nie rusza bazy', async () => {
    await expect(getPokryciePush('')).resolves.toBeNull();
  });
});

describe('etykietaPokrycia', () => {
  it('odmienia przez liczby zamiast kleić „1 z 1 rodziców”', () => {
    expect(etykietaPokrycia({ opiekunowie: 0, zPush: 0 })).toBe('Brak podpiętych kont rodziców');
    expect(etykietaPokrycia({ opiekunowie: 1, zPush: 0 })).toBe(
      'Jedyny podpięty rodzic nie ma powiadomień',
    );
    expect(etykietaPokrycia({ opiekunowie: 1, zPush: 1 })).toBe('Rodzic ma powiadomienia');
    expect(etykietaPokrycia({ opiekunowie: 15, zPush: 8 })).toBe(
      '8 z 15 rodziców ma powiadomienia',
    );
    expect(etykietaPokrycia({ opiekunowie: 15, zPush: 0 })).toBe(
      'Żaden z 15 rodziców nie ma powiadomień',
    );
    expect(etykietaPokrycia({ opiekunowie: 15, zPush: 15 })).toBe(
      'Wszyscy rodzice (15) mają powiadomienia',
    );
  });
});

describe('procentPokrycia', () => {
  it('zaokrągla do całości, a przy braku rodziców daje 0', () => {
    expect(procentPokrycia({ opiekunowie: 0, zPush: 0 })).toBe(0);
    expect(procentPokrycia({ opiekunowie: 15, zPush: 8 })).toBe(53);
    expect(procentPokrycia({ opiekunowie: 4, zPush: 1 })).toBe(25);
    expect(procentPokrycia({ opiekunowie: 3, zPush: 3 })).toBe(100);
  });
});

describe('czyWartoDopraszac', () => {
  it('przycisk ma sens tylko wtedy, gdy ktoś nie ma pusha', () => {
    expect(czyWartoDopraszac({ opiekunowie: 15, zPush: 8 })).toBe(true);
    expect(czyWartoDopraszac({ opiekunowie: 3, zPush: 3 })).toBe(false);
    expect(czyWartoDopraszac({ opiekunowie: 0, zPush: 0 })).toBe(false);
  });
});
