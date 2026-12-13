import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `dodajDruzyna` jest akcją serwerową i dotyka Supabase, więc testujemy ją
 * na atrapie klienta. Najważniejsze dwa kontrakty:
 *
 *  1. `user_id` leci do INSERT jawnie z sesji (nie polegamy tylko na
 *     triggerze `set_user_id`, którego wcześniej na `druzyny` nie było),
 *  2. błąd Supabase (np. 42501 z RLS) wraca jako `{ error }` do formularza,
 *     a nie jako wyjątek wywalający całą stronę w `app/(app)/error.tsx`.
 */
const mocks = vi.hoisted(() => {
  const insert = vi.fn();
  const from = vi.fn(() => ({ insert }));
  const getUser = vi.fn();
  const createClient = vi.fn(async () => ({ auth: { getUser }, from }));
  const cookiesSet = vi.fn();
  const redirect = vi.fn();
  const revalidatePath = vi.fn();
  const enforceRateLimit = vi.fn();

  return {
    insert,
    from,
    getUser,
    createClient,
    cookiesSet,
    redirect,
    revalidatePath,
    enforceRateLimit,
  };
});

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ set: mocks.cookiesSet }),
}));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: mocks.enforceRateLimit }));

import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { getErrorMessage } from '@/lib/errors';
import { dodajDruzyna } from './actions';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const TEAM_ID = '22222222-2222-4222-8222-222222222222';

function formularz(nadpisania: Record<string, string> = {}): FormData {
  const dane: Record<string, string> = {
    nazwa: 'Orły 2012',
    rocznik: '2012',
    kolor: 'green',
    ...nadpisania,
  };

  const formData = new FormData();
  for (const [klucz, wartosc] of Object.entries(dane)) {
    formData.set(klucz, wartosc);
  }
  return formData;
}

function ustawWynikInsertu(wynik: unknown) {
  const single = vi.fn(async () => wynik);
  const select = vi.fn(() => ({ single }));
  mocks.insert.mockReturnValue({ select });
  return { select, single };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
  mocks.enforceRateLimit.mockResolvedValue(undefined);
  mocks.redirect.mockImplementation((url: string) => {
    // Next.js realizuje `redirect()` przez wyjątek NEXT_REDIRECT — atrapa
    // musi zachować się tak samo, żeby sukces nie „spadł” do dalszego kodu.
    throw new Error(`NEXT_REDIRECT:${url}`);
  });
});

describe('dodajDruzyna', () => {
  it('przekazuje user_id z sesji jawnie w INSERT', async () => {
    ustawWynikInsertu({ data: { id: TEAM_ID }, error: null });

    await expect(dodajDruzyna(null, formularz())).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard',
    );

    expect(mocks.insert).toHaveBeenCalledWith({
      user_id: USER_ID,
      nazwa: 'Orły 2012',
      rocznik: 2012,
      kolor: 'green',
    });
    expect(mocks.cookiesSet).toHaveBeenCalledWith(
      ACTIVE_DRUZYNA_COOKIE,
      TEAM_ID,
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
  });

  it('zwraca { error } z getErrorMessage zamiast rzucać wyjątkiem Supabase', async () => {
    const konsola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const blad = {
      code: '42501',
      message: 'new row violates row-level security policy for table "druzyny"',
    };
    ustawWynikInsertu({ data: null, error: blad });

    const wynik = await dodajDruzyna(null, formularz());

    expect(wynik).toEqual({ error: getErrorMessage(blad) });
    expect(wynik?.error).not.toContain('druzyny');
    expect(wynik?.error).not.toContain('row-level');

    konsola.mockRestore();
  });

  it('nie woła INSERT, gdy użytkownik nie jest zalogowany', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    await expect(dodajDruzyna(null, formularz())).resolves.toEqual({
      error: 'Musisz być zalogowany.',
    });
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('zwraca błędy pól zamiast wyjątku walidacji', async () => {
    const wynik = await dodajDruzyna(null, formularz({ nazwa: 'A' }));

    expect(wynik).toEqual({
      fieldErrors: { nazwa: 'Nazwa musi mieć min. 2 znaki' },
    });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
