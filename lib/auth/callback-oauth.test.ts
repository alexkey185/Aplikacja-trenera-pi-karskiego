import { describe, expect, it, vi } from 'vitest';

import {
  KOD_BLEDU_BRAK_KODU,
  KOD_BLEDU_FLOW_STATE,
  KOD_BLEDU_KOD_ZUZYTY,
  KOD_BLEDU_WYMIANY,
  obsluzCallbackOAuth,
  type KlientCallbackOAuth,
} from './callback-oauth';
import type { BladAuth } from './potwierdzenie-email';

type StubOpts = {
  bladWymiany?: BladAuth;
  wyjatekWymiany?: Error;
  uzytkownik?: { user_metadata?: unknown } | null;
  /** Kolejne wyniki `getUser()`; po wyczerpaniu wraca `uzytkownik`. */
  kolejkaUzytkownikow?: Array<{ user_metadata?: unknown } | null>;
  wyjatekGetUser?: Error;
};

function stubKlient(opts: StubOpts = {}) {
  const kolejka = [...(opts.kolejkaUzytkownikow ?? [])];
  const exchangeCodeForSession = vi.fn(async () => {
    if (opts.wyjatekWymiany) throw opts.wyjatekWymiany;
    return { error: opts.bladWymiany ?? null };
  });
  const getUser = vi.fn(async () => {
    if (kolejka.length > 0) {
      const user = kolejka.shift() ?? null;
      return { data: { user } };
    }
    if (opts.wyjatekGetUser) throw opts.wyjatekGetUser;
    return { data: { user: opts.uzytkownik ?? null } };
  });
  const zapiszZgode = vi.fn(async () => {});
  const klient: KlientCallbackOAuth = {
    exchangeCodeForSession,
    getUser,
    zapiszZgode,
  };
  return { klient, exchangeCodeForSession, getUser, zapiszZgode };
}

describe('obsluzCallbackOAuth', () => {
  it('bez `code` kieruje na /auth/error z kodem braku autoryzacji', async () => {
    const { klient, exchangeCodeForSession, zapiszZgode } = stubKlient();

    const cel = await obsluzCallbackOAuth({
      code: null,
      next: '/kalendarz',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toContain('/auth/error');
    const params = new URLSearchParams(cel.split('?')[1]);
    expect(params.get('error')).toBe(KOD_BLEDU_BRAK_KODU);
    expect(params.get('next')).toBe('/kalendarz');
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(zapiszZgode).not.toHaveBeenCalled();
  });

  it('flow_state_not_found kończy się błędem z czytelnym kodem, bez sesji', async () => {
    const czekaj = vi.fn(async () => {});
    const { klient, exchangeCodeForSession, getUser, zapiszZgode } = stubKlient({
      bladWymiany: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/druzyny',
      klient,
      czekaj,
    });

    expect(cel).toContain('/auth/error');
    expect(cel).toContain(`error=${KOD_BLEDU_FLOW_STATE}`);
    expect(cel).toContain('next=%2Fdruzyny');
    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(getUser).toHaveBeenCalledTimes(3);
    expect(czekaj).toHaveBeenCalledTimes(2);
    expect(czekaj).toHaveBeenCalledWith(200);
    expect(zapiszZgode).not.toHaveBeenCalled();
  });

  it('flow_state_not_found przy aktywnej sesji kończy się sukcesem zamiast ekranu błędu', async () => {
    const { klient, exchangeCodeForSession, zapiszZgode } = stubKlient({
      bladWymiany: {
        code: 'flow_state_not_found',
        message: 'invalid flow state: flow state not found',
      },
      kolejkaUzytkownikow: [{ user_metadata: {} }],
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/zaproszenia/team-123',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe('/zaproszenia/team-123');
    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
  });

  it('sukces loguje na `next` i zapisuje zgodę RODO', async () => {
    const { klient, zapiszZgode } = stubKlient({
      uzytkownik: { user_metadata: {} },
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/kalendarz?widok=tydzien',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe('/kalendarz?widok=tydzien');
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
  });

  it('fallback na ciasteczko `pending_invite_next`, gdy brak `next` w URL', async () => {
    const { klient } = stubKlient({ uzytkownik: { user_metadata: {} } });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: null,
      cookieNext: '/zaproszenia/team-123',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe('/zaproszenia/team-123');
  });

  it('zaproszenie z metadanych konta ma pierwszeństwo przed `next`', async () => {
    const token = 'a'.repeat(64);
    const { klient } = stubKlient({
      uzytkownik: {
        user_metadata: { pending_team_invite_token: token },
      },
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/kalendarz',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe(`/zaproszenia/${token}`);
  });

  it('niebezpieczny `next` jest odrzucany na rzecz /dashboard', async () => {
    const { klient } = stubKlient({ uzytkownik: { user_metadata: {} } });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: 'https://zly.example/phish',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe('/dashboard');
  });

  it('podwójnie użyty kod kończy się sukcesem, gdy pierwsze żądanie zapisało sesję', async () => {
    const czekaj = vi.fn(async () => {});
    const { klient, exchangeCodeForSession, zapiszZgode } = stubKlient({
      bladWymiany: {
        code: 'invalid_grant',
        message: 'code already been used',
      },
      // Pierwsza próba pusta (ciasteczko jeszcze w drodze), druga ma użytkownika.
      kolejkaUzytkownikow: [null, { user_metadata: {} }],
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/statystyki',
      klient,
      czekaj,
    });

    expect(cel).toBe('/statystyki');
    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
    expect(czekaj).toHaveBeenCalledTimes(1);
  });

  it('podwójnie użyty kod bez sesji → oauth_code_already_used', async () => {
    const { klient } = stubKlient({
      bladWymiany: { message: 'invalid grant: one-time token not found' },
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toContain(`error=${KOD_BLEDU_KOD_ZUZYTY}`);
  });

  it('wyjątek wymiany kodu nie wywala trasy — kod oauth_exchange_failed', async () => {
    const { klient } = stubKlient({
      wyjatekWymiany: new Error('fetch failed'),
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toContain('/auth/error');
    expect(cel).toContain(`error=${KOD_BLEDU_WYMIANY}`);
  });

  it('awaria getUser po udanym logowaniu nie psuje przekierowania', async () => {
    const { klient, zapiszZgode } = stubKlient({
      wyjatekGetUser: new Error('network'),
    });

    const cel = await obsluzCallbackOAuth({
      code: 'abc',
      next: '/kadra',
      klient,
      czekaj: async () => {},
    });

    expect(cel).toBe('/kadra');
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
  });
});
