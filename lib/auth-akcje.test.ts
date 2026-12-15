import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Test akcji wylogowania na atrapie Supabase i Nexta.
 *
 * Kontrakty, których nie wolno zgubić:
 *  1. konto demo po wylogowaniu wraca na stronę główną (`/`),
 *  2. zwykły użytkownik nadal trafia na `/auth/login`,
 *  3. oba warianty czyszczą cookie aktywnej drużyny i wywołują `signOut()`,
 *  4. rozpoznanie demo dzieje się przed `signOut()`, gdy sesja jeszcze żyje.
 */

const mocks = vi.hoisted(() => {
  const getUser = vi.fn();
  const signOut = vi.fn();
  const createClient = vi.fn(async () => ({
    auth: { getUser, signOut },
  }));
  const cookieDelete = vi.fn();
  const cookies = vi.fn(async () => ({ delete: cookieDelete }));
  const redirect = vi.fn((url: string) => {
    // Next realizuje redirect wyjątkiem NEXT_REDIRECT — atrapa musi przerwać
    // akcję dokładnie tak samo, inaczej kod poleciałby dalej.
    throw new Error(`NEXT_REDIRECT:${url}`);
  });

  return { getUser, signOut, createClient, cookieDelete, cookies, redirect };
});

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { wyloguj } from '@/lib/auth-akcje';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({
    data: {
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'trener@klub.pl',
        app_metadata: {},
      },
    },
    error: null,
  });
  mocks.signOut.mockResolvedValue({ error: null });
});

describe('wyloguj', () => {
  it('konto demo: signOut, czyści cookie drużyny i wraca na stronę główną', async () => {
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: '22222222-2222-4222-8222-222222222222',
          email: 'demo@example.com',
          app_metadata: { is_demo: true },
        },
      },
      error: null,
    });

    await expect(wyloguj()).rejects.toThrow('NEXT_REDIRECT:/');

    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.cookieDelete).toHaveBeenCalledWith(ACTIVE_DRUZYNA_COOKIE);
    expect(mocks.redirect).toHaveBeenCalledWith('/');
    expect(mocks.getUser.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.signOut.mock.invocationCallOrder[0],
    );
  });

  it('zwykły użytkownik: signOut, czyści cookie drużyny i wraca na ekran logowania', async () => {
    await expect(wyloguj()).rejects.toThrow('NEXT_REDIRECT:/auth/login');

    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.cookieDelete).toHaveBeenCalledWith(ACTIVE_DRUZYNA_COOKIE);
    expect(mocks.redirect).toHaveBeenCalledWith('/auth/login');
  });
});
