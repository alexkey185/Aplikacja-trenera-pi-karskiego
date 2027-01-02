import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Strażnik warmupu z crona na poziomie `updateSession` (a nie tylko samych
 * helperów z `lib/warmup.ts`).
 *
 * Cron-job.org budzi `/dashboard` i `/rodzic` z nagłówkiem `x-warmup-key`.
 * Test w cronie na `/rodzic` zwracał `307` → `/auth/login`, więc tutaj
 * przypinamy cały kontrakt dla OBU tras:
 *  - brak nagłówka → `307` na logowanie,
 *  - błędny klucz → `307`,
 *  - poprawny `WARMUP_SECRET` → `200` (przepuszczenie bez sesji i bez
 *    round-tripu do Supabase Auth — `createServerClient` nie może zostać
 *    zawołane),
 *  - podszyty nagłówek wewnętrzny `x-talent-warmup` → nadal `307` (usuwa go
 *    dopiero `proxy()`, przed `updateSession`).
 */

const mocks = vi.hoisted(() => {
  // Atrapa klienta Supabase bez sesji: `getClaims()` zwraca błąd, więc każda
  // ścieżka „normalna” kończy się redirectem na logowanie.
  const createServerClient = vi.fn(() => ({
    auth: {
      getClaims: async () => ({
        data: { claims: null },
        error: { message: 'brak sesji' },
      }),
    },
  }));
  return { createServerClient };
});

vi.mock('@supabase/ssr', () => ({
  createServerClient: mocks.createServerClient,
}));

import { NAGLOWEK_KLUCZA_WARMUP, NAGLOWEK_WARMUP_WEWNETRZNY } from '@/lib/warmup';
import { proxy } from '@/proxy';
import { updateSession } from './proxy';

const SEKRET = 'sekret-crona-1234567890';
const zapamietanySekret = process.env.WARMUP_SECRET;

function zadanie(
  sciezka: string,
  naglowki: Record<string, string> = {},
  metoda = 'GET',
): NextRequest {
  return new NextRequest(`https://www.talentapp.pl${sciezka}`, {
    method: metoda,
    headers: naglowki,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.WARMUP_SECRET = SEKRET;
});

afterEach(() => {
  if (zapamietanySekret === undefined) delete process.env.WARMUP_SECRET;
  else process.env.WARMUP_SECRET = zapamietanySekret;
});

describe.each(['/dashboard', '/rodzic'])('warmup z crona dla %s', (sciezka) => {
  it('bez nagłówka x-warmup-key zwraca 307 na /auth/login', async () => {
    const odpowiedz = await updateSession(zadanie(sciezka));

    expect(odpowiedz.status).toBe(307);
    expect(odpowiedz.headers.get('location')).toBe(
      'https://www.talentapp.pl/auth/login',
    );
    // Ścieżka bez warmupu musi przejść przez weryfikację sesji.
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('z błędnym kluczem zwraca 307 na /auth/login', async () => {
    const odpowiedz = await updateSession(
      zadanie(sciezka, { [NAGLOWEK_KLUCZA_WARMUP]: 'nie-ten-sekret' }),
    );

    expect(odpowiedz.status).toBe(307);
    expect(odpowiedz.headers.get('location')).toBe(
      'https://www.talentapp.pl/auth/login',
    );
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('z poprawnym WARMUP_SECRET przepuszcza (200) bez wołania Supabase Auth', async () => {
    const odpowiedz = await updateSession(
      zadanie(sciezka, { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }),
    );

    expect(odpowiedz.status).toBe(200);
    expect(odpowiedz.headers.get('location')).toBeNull();
    // Sedno warmupu: zero round-tripu do Supabase Auth.
    expect(mocks.createServerClient).not.toHaveBeenCalled();
    // Layout i strona czytają wyłącznie ten wewnętrzny znacznik.
    expect(
      odpowiedz.headers.get('x-middleware-request-' + NAGLOWEK_WARMUP_WEWNETRZNY),
    ).toBe('1');
  });

  it('bez WARMUP_SECRET w env poprawny klucz nadal kończy się 307 (fail-closed)', async () => {
    delete process.env.WARMUP_SECRET;

    const odpowiedz = await updateSession(
      zadanie(sciezka, { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }),
    );

    expect(odpowiedz.status).toBe(307);
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('POST z poprawnym kluczem nie omija auth (307)', async () => {
    const odpowiedz = await updateSession(
      zadanie(sciezka, { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }, 'POST'),
    );

    expect(odpowiedz.status).toBe(307);
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('HEAD z poprawnym kluczem też jest przepuszczane (200)', async () => {
    const odpowiedz = await updateSession(
      zadanie(sciezka, { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }, 'HEAD'),
    );

    expect(odpowiedz.status).toBe(200);
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });
});

describe('granice warmupu', () => {
  it('/rodzic/kalendarz nie jest trasą warmupu — poprawny klucz nadal daje 307', async () => {
    const odpowiedz = await updateSession(
      zadanie('/rodzic/kalendarz', { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }),
    );

    expect(odpowiedz.status).toBe(307);
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('proxy() usuwa podszyty x-talent-warmup — bez klucza zostaje 307', async () => {
    const odpowiedz = await proxy(
      zadanie('/rodzic', { [NAGLOWEK_WARMUP_WEWNETRZNY]: '1' }),
    );

    expect(odpowiedz.status).toBe(307);
    expect(odpowiedz.headers.get('location')).toBe(
      'https://www.talentapp.pl/auth/login',
    );
    expect(mocks.createServerClient).toHaveBeenCalledTimes(1);
  });

  it('proxy() z poprawnym kluczem przepuszcza /rodzic (200)', async () => {
    const odpowiedz = await proxy(
      zadanie('/rodzic', { [NAGLOWEK_KLUCZA_WARMUP]: SEKRET }),
    );

    expect(odpowiedz.status).toBe(200);
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });
});
