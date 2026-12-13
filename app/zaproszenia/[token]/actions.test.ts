import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Integracyjny test akcji zaproszenia na atrapie Supabase i Nexta.
 *
 * Kontrakty, których nie wolno zgubić:
 *  1. po przyjęciu zaproszenia `admin`/`trener` dostaje cookie aktywnej
 *     drużyny **i** redirect na `/dashboard` (rodzic na `/rodzic`),
 *  2. token z metadanych konta i ciasteczko zapasowe są czyszczone, żeby
 *     kolejne potwierdzenie e-maila nie wróciło na zużyty link,
 *  3. błąd e-maila z RPC wraca jako komunikat (bez cookie i redirectu),
 *  4. wylogowanie z niewłaściwego konta zachowuje `next` zaproszenia.
 */

const TOKEN = 'f'.repeat(64);
const USER_ID = '11111111-1111-4111-8111-111111111111';
const TEAM_ID = '22222222-2222-4222-8222-222222222222';

const mocks = vi.hoisted(() => {
  const cookieSet = vi.fn();
  const cookieDelete = vi.fn();
  const cookies = vi.fn(async () => ({
    set: cookieSet,
    delete: cookieDelete,
    get: vi.fn(),
  }));
  const redirect = vi.fn((url: string) => {
    // Next realizuje redirect wyjątkiem NEXT_REDIRECT — atrapa musi przerwać
    // akcję dokładnie tak samo, inaczej kod poleciałby dalej.
    throw new Error(`NEXT_REDIRECT:${url}`);
  });
  const revalidatePath = vi.fn();
  const getUser = vi.fn();
  const signOut = vi.fn();
  const updateUser = vi.fn();
  const rpc = vi.fn();
  const from = vi.fn();
  const createClient = vi.fn(async () => ({
    auth: { getUser, signOut, updateUser },
    from,
    rpc,
  }));

  return {
    cookieSet,
    cookieDelete,
    cookies,
    redirect,
    revalidatePath,
    getUser,
    signOut,
    updateUser,
    rpc,
    from,
    createClient,
    /** Konfiguracja odpowiedzi `from(...)` w danym teście. */
    stan: {
      consent: true,
      membershipRola: 'admin' as string | null,
      upsertError: null as { message: string } | null,
    },
  };
});

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { COOKIE_ZAPROSZENIA } from '@/lib/auth/ciasteczko-zaproszenia';
import { acceptTeamInvite, wylogujDoAuthZaproszenia } from './actions';

function formularz(nadpisania: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [klucz, wartosc] of Object.entries(nadpisania)) {
    form.set(klucz, wartosc);
  }
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.stan.consent = true;
  mocks.stan.membershipRola = 'admin';
  mocks.stan.upsertError = null;

  mocks.getUser.mockResolvedValue({
    data: { user: { id: USER_ID, email: 'kierownik@example.pl' } },
    error: null,
  });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.updateUser.mockResolvedValue({ error: null });
  mocks.rpc.mockResolvedValue({ data: TEAM_ID, error: null });

  mocks.from.mockImplementation((table: string) => {
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      upsert: vi.fn(async () => ({ error: mocks.stan.upsertError })),
      maybeSingle: vi.fn(async () => {
        if (table === 'user_consents') {
          return {
            data: mocks.stan.consent ? { user_id: USER_ID } : null,
            error: null,
          };
        }
        if (table === 'druzyna_czlonkowie') {
          return {
            data: mocks.stan.membershipRola
              ? { rola: mocks.stan.membershipRola }
              : null,
            error: null,
          };
        }
        return { data: null, error: null };
      }),
    };
    return builder;
  });
});


describe('acceptTeamInvite — kierownik', () => {
  it('ustawia aktywną drużynę i prowadzi prosto na /dashboard', async () => {
    await expect(acceptTeamInvite(TOKEN, null, formularz())).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard',
    );

    expect(mocks.rpc).toHaveBeenCalledWith('accept_team_invite', {
      p_token_hash: createHash('sha256').update(TOKEN).digest('hex'),
    });
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      ACTIVE_DRUZYNA_COOKIE,
      TEAM_ID,
      expect.objectContaining({ httpOnly: true, path: '/', sameSite: 'lax' }),
    );
    expect(mocks.cookieDelete).toHaveBeenCalledWith(COOKIE_ZAPROSZENIA);
    // Stary token w metadanych nie może odsyłać na zużyte zaproszenie.
    expect(mocks.updateUser).toHaveBeenCalledWith({
      data: { pending_team_invite_token: null },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('trener również trafia na pulpit', async () => {
    mocks.stan.membershipRola = 'trener';

    await expect(acceptTeamInvite(TOKEN, null, formularz())).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard',
    );
  });

  it('rodzic trafia do panelu rodzica, ale aktywna drużyna też jest ustawiona', async () => {
    mocks.stan.membershipRola = 'rodzic';

    await expect(acceptTeamInvite(TOKEN, null, formularz())).rejects.toThrow(
      'NEXT_REDIRECT:/rodzic',
    );

    expect(mocks.cookieSet).toHaveBeenCalledWith(
      ACTIVE_DRUZYNA_COOKIE,
      TEAM_ID,
      expect.any(Object),
    );
  });
});

describe('acceptTeamInvite — błędy', () => {
  it('zły e-mail z RPC wraca jako komunikat, bez zmiany aktywnej drużyny', async () => {
    const komunikat = 'Zaloguj się na adres e-mail, na który wysłano zaproszenie.';
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: komunikat },
    });

    const wynik = await acceptTeamInvite(TOKEN, null, formularz());

    expect(wynik).toEqual({ error: komunikat });
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('brak zgody bez checkboxa zatrzymuje akcję przed RPC', async () => {
    mocks.stan.consent = false;

    const wynik = await acceptTeamInvite(TOKEN, null, formularz());
    expect(wynik).toEqual({
      error: 'Zaakceptuj Regulamin i Politykę prywatności, aby kontynuować.',
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('brak zgody z checkboxem zapisuje zgodę i kończy akceptację', async () => {
    mocks.stan.consent = false;

    await expect(
      acceptTeamInvite(TOKEN, null, formularz({ acceptLegal: 'on' })),
    ).rejects.toThrow('NEXT_REDIRECT:/dashboard');

    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});

describe('wylogujDoAuthZaproszenia', () => {
  it('czyści aktywną drużynę i zachowuje next, e-mail oraz rolę w adresie logowania', async () => {
    let blad: Error | null = null;
    try {
      await wylogujDoAuthZaproszenia(
        TOKEN,
        'login',
        'rodzic',
        'Rodzic@Example.PL',
      );
    } catch (error) {
      blad = error as Error;
    }

    expect(blad?.message).toContain('NEXT_REDIRECT:/auth/login?');
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.cookieDelete).toHaveBeenCalledWith(ACTIVE_DRUZYNA_COOKIE);

    const cel = blad!.message.replace('NEXT_REDIRECT:', '');
    const params = new URL(cel, 'https://www.talentapp.pl').searchParams;
    expect(params.get('next')).toBe(`/zaproszenia/${TOKEN}`);
    expect(params.get('email')).toBe('rodzic@example.pl');
    expect(params.get('rola')).toBe('rodzic');
  });

  it('nieprawidłowy token nie próbuje wylogowywać — od razu kieruje do rejestracji', async () => {
    await expect(
      wylogujDoAuthZaproszenia('za-krotki', 'login'),
    ).rejects.toThrow('NEXT_REDIRECT:/auth/sign-up');
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
