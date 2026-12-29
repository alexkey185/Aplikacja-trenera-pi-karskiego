import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Test route handlera `/auth/callback` na atrapie klienta Supabase.
 *
 * Pilnuje kontraktu, którego nie widać w teście samej orkiestracji:
 *  1. `exchangeCodeForSession(code)` leci dokładnie raz na żądanie,
 *  2. zdublowane żądanie z `flow_state_not_found` NIE pokazuje błędu, jeśli
 *     w przeglądarce jest już aktywna sesja z pierwszego żądania (także gdy
 *     to drugie żądanie z tym samym `code` — patrz test „dwa żądania…”),
 *  3. wszystkie `Set-Cookie` z `setAll` lądują na finalnym redirectzie,
 *  4. przy braku sesji błąd zachowuje `next` z zaproszenia — ale wyłącznie po
 *     `safeNext()` (obcy host nie trafia do `/auth/error`).
 */

type Ciasteczko = {
  name: string;
  value: string;
  options?: Record<string, unknown>;
};

const mocks = vi.hoisted(() => {
  type KonfigCookies = {
    cookies: {
      getAll: () => { name: string; value: string }[];
      setAll: (
        ciasteczka: Ciasteczko[],
        naglowki: Record<string, string>,
      ) => void;
    };
  };

  const konfiguracje: KonfigCookies[] = [];
  const exchangeCodeForSession = vi.fn();
  const getUser = vi.fn();
  const ensureConsentRecord = vi.fn(async () => {});
  const createServerClient = vi.fn(
    (_url: string, _klucz: string, opcje: KonfigCookies) => {
      konfiguracje.push(opcje);
      return {
        auth: {
          exchangeCodeForSession: (code: string) =>
            exchangeCodeForSession(code),
          getUser: () => getUser(),
        },
      };
    },
  );

  return {
    konfiguracje,
    exchangeCodeForSession,
    getUser,
    ensureConsentRecord,
    createServerClient,
  };
});

vi.mock('@supabase/ssr', () => ({
  createServerClient: mocks.createServerClient,
}));
vi.mock('@/lib/consents', () => ({
  ensureConsentRecord: mocks.ensureConsentRecord,
}));

import { GET } from './route';

function zadanie(sciezka: string, cookie?: string): NextRequest {
  return new NextRequest(`https://www.talentapp.pl${sciezka}`, {
    headers: {
      'x-forwarded-host': 'www.talentapp.pl',
      ...(cookie ? { cookie } : {}),
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.konfiguracje.length = 0;
  mocks.ensureConsentRecord.mockResolvedValue(undefined);
});

describe('GET /auth/callback', () => {
  it('zdublowane żądanie z flow_state_not_found i aktywną sesją kończy się redirectem do aplikacji', async () => {
    const token = 'a'.repeat(64);
    const next = `/zaproszenia/${token}`;

    mocks.exchangeCodeForSession.mockResolvedValue({
      error: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
    });
    mocks.getUser.mockImplementation(async () => {
      const { cookies } = mocks.konfiguracje[0];
      cookies.setAll(
        [
          {
            name: 'sb-test-auth-token',
            value: 'sesja-z-pierwszego-zadania',
            options: { path: '/', httpOnly: true, sameSite: 'lax' },
          },
          {
            name: 'sb-test-auth-token-refresh',
            value: 'refresh-z-pierwszego-zadania',
            options: { path: '/', httpOnly: true, sameSite: 'lax' },
          },
        ],
        { 'Cache-Control': 'private, no-store' },
      );
      return {
        data: { user: { user_metadata: { accepted_terms: true } } },
      };
    });

    const odpowiedz = await GET(
      zadanie(`/auth/callback?code=abc&next=${encodeURIComponent(next)}`),
    );

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(mocks.ensureConsentRecord).toHaveBeenCalledTimes(1);
    expect(odpowiedz.status).toBe(307);
    expect(odpowiedz.headers.get('location')).toBe(
      `https://www.talentapp.pl${next}`,
    );
    expect(odpowiedz.headers.get('location')).not.toContain('/auth/error');
    expect(odpowiedz.cookies.get('sb-test-auth-token')?.value).toBe(
      'sesja-z-pierwszego-zadania',
    );
    expect(
      odpowiedz.cookies.get('sb-test-auth-token-refresh')?.value,
    ).toBe('refresh-z-pierwszego-zadania');
    expect(odpowiedz.headers.get('cache-control')).toBe('private, no-store');
  });

  it('po udanej wymianie zapisuje wszystkie Set-Cookie z setAll na redirectzie', async () => {
    mocks.exchangeCodeForSession.mockImplementation(async () => {
      const { cookies } = mocks.konfiguracje[0];
      cookies.setAll(
        [
          {
            name: 'sb-test-auth-token',
            value: 'nowa-sesja',
            options: { path: '/', httpOnly: true, sameSite: 'lax' },
          },
          {
            name: 'sb-test-auth-token-refresh',
            value: 'nowy-refresh',
            options: { path: '/', httpOnly: true, sameSite: 'lax' },
          },
        ],
        { 'Cache-Control': 'private, no-store', Pragma: 'no-cache' },
      );
      return { error: null };
    });
    mocks.getUser.mockResolvedValue({
      data: { user: { user_metadata: {} } },
    });

    const odpowiedz = await GET(
      zadanie('/auth/callback?code=xyz&next=%2Fkalendarz%3Fwidok%3Dtydzien'),
    );

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(odpowiedz.headers.get('location')).toBe(
      'https://www.talentapp.pl/kalendarz?widok=tydzien',
    );
    expect(odpowiedz.cookies.get('sb-test-auth-token')?.value).toBe(
      'nowa-sesja',
    );
    expect(
      odpowiedz.cookies.get('sb-test-auth-token-refresh')?.value,
    ).toBe('nowy-refresh');
    expect(odpowiedz.headers.get('cache-control')).toBe('private, no-store');
    expect(odpowiedz.headers.get('pragma')).toBe('no-cache');
  });

  it('bez sesji po błędzie wymiany kieruje na /auth/error z kodem i zachowanym next', async () => {
    const token = 'b'.repeat(64);
    const next = `/zaproszenia/${token}`;

    mocks.exchangeCodeForSession.mockResolvedValue({
      error: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
    });
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const odpowiedz = await GET(
      zadanie(`/auth/callback?code=abc&next=${encodeURIComponent(next)}`),
    );

    const location = odpowiedz.headers.get('location') ?? '';
    const url = new URL(location);

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(mocks.getUser).toHaveBeenCalledTimes(3);
    expect(url.pathname).toBe('/auth/error');
    expect(url.searchParams.get('error')).toBe('flow_state_not_found');
    expect(url.searchParams.get('next')).toBe(next);
  });

  it('ekran błędu (bez żadnego setAll z Supabase) też ma Cache-Control: no-store', async () => {
    // `exchangeCodeForSession()` przy błędzie nie woła `setAll`, więc nagłówki
    // cache nie przyszłyby z Supabase — a `/auth/callback` i tak nie może
    // zostać zapamiętany przez CDN ani przeglądarkę.
    mocks.exchangeCodeForSession.mockResolvedValue({
      error: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
    });
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const odpowiedz = await GET(zadanie('/auth/callback?code=abc'));

    expect(odpowiedz.headers.get('location')).toContain('/auth/error');
    expect(odpowiedz.headers.get('cache-control')).toBe('no-store');
  });

  it('dwa żądania z tym samym kodem: drugie kończy się redirectem do aplikacji, gdy pierwsze zapisało sesję', async () => {
    // Odtworzenie incydentu z logów Supabase: `POST /token?grant_type=pkce`
    // leci dwa razy, drugi dostaje `404 flow_state_not_found`. Klient z
    // pierwszego żądania zdążył już zapisać ciasteczko sesji, więc drugie
    // żądanie NIE może pokazać `/auth/error`.
    const token = 'c'.repeat(64);
    const next = `/zaproszenia/${token}`;
    let wymiany = 0;

    mocks.exchangeCodeForSession.mockImplementation(async () => {
      wymiany += 1;
      if (wymiany === 1) {
        const konfig = mocks.konfiguracje[mocks.konfiguracje.length - 1];
        konfig.cookies.setAll(
          [
            {
              name: 'sb-test-auth-token',
              value: 'sesja-z-pierwszego-zadania',
              options: { path: '/', httpOnly: true, sameSite: 'lax' },
            },
          ],
          { 'Cache-Control': 'private, no-store' },
        );
        return { error: null };
      }
      return {
        error: {
          code: 'flow_state_not_found',
          message: 'invalid flow state: flow state not found',
        },
      };
    });
    // `getUser()` widzi tylko tę sesję, której ciasteczko przyszło w żądaniu
    // (albo zostało zapisane wcześniej w tym samym żądaniu).
    mocks.getUser.mockImplementation(async () => {
      const konfig = mocks.konfiguracje[mocks.konfiguracje.length - 1];
      const maSesje = konfig.cookies
        .getAll()
        .some((c: { name: string }) => c.name === 'sb-test-auth-token');
      return { data: { user: maSesje ? { user_metadata: {} } : null } };
    });

    const pierwsze = await GET(
      zadanie(`/auth/callback?code=ten-sam&next=${encodeURIComponent(next)}`),
    );
    const sesja = pierwsze.cookies.get('sb-test-auth-token');
    expect(pierwsze.headers.get('location')).toBe(`https://www.talentapp.pl${next}`);
    expect(sesja?.value).toBe('sesja-z-pierwszego-zadania');

    const drugie = await GET(
      zadanie(
        `/auth/callback?code=ten-sam&next=${encodeURIComponent(next)}`,
        `sb-test-auth-token=${sesja?.value}`,
      ),
    );

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledTimes(2);
    expect(drugie.status).toBe(307);
    expect(drugie.headers.get('location')).toBe(`https://www.talentapp.pl${next}`);
    expect(drugie.headers.get('location')).not.toContain('/auth/error');
    // Sesja z pierwszego żądania zostaje nietknięta — nie nadpisujemy jej pustką.
    expect(drugie.cookies.get('sb-test-auth-token')?.value).toBeUndefined();
  });

  it('przy błędzie bez sesji niebezpieczny next nie trafia do /auth/error', async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({
      error: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
    });
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const odpowiedz = await GET(
      zadanie('/auth/callback?code=abc&next=https%3A%2F%2Fzly.example%2Fphish'),
    );

    const location = odpowiedz.headers.get('location') ?? '';
    const url = new URL(location);

    expect(url.pathname).toBe('/auth/error');
    expect(url.searchParams.get('error')).toBe('flow_state_not_found');
    expect(url.searchParams.get('next')).toBeNull();
    expect(location).not.toContain('zly.example');
  });
});
