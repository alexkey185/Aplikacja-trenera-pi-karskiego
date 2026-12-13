import { describe, expect, it, vi } from 'vitest';
import {
  KOMUNIKAT_BRAK_TOKENU,
  KOMUNIKAT_WERYFIKACJI_NIEUDANEJ,
  POWOD_ZUZYTY_LINK,
  potwierdzEmail,
  SCIEZKA_BLEDU_POTWIERDZENIA,
  SCIEZKA_WERYFIKACJI,
  zbudujCelBleduPotwierdzenia,
  type KlientPotwierdzenia,
} from './potwierdzenie-email';

/**
 * `/auth/confirm` po incydencie z podwójnym `POST /verify`
 * (pierwszy `200`, drugi `403 One-time token not found`) i po zgubionym
 * `?next=/zaproszenia/<token>`.
 *
 * Testy pokrywają cztery scenariusze z produkcji:
 *  1. `next` dociera z linku,
 *  2. `next` obcięty → fallback ciasteczka zaproszenia,
 *  3. błąd `verifyOtp`, ale sesja już istnieje → sukces bez ekranu błędu,
 *  4. błąd `verifyOtp` bez sesji → `/auth/error` z zachowanym `next`.
 */

const TOKEN = 'd'.repeat(64);
const ZAPROSZENIE = `/zaproszenia/${TOKEN}`;

type UzytkownikAtrapy = { user_metadata?: unknown } | null;

function klientAtrapa({
  verifyOtp = async () => ({ error: null }),
  exchangeCodeForSession = async () => ({ error: null }),
  uzytkownicy = [{ user_metadata: null }] as UzytkownikAtrapy[],
}: {
  verifyOtp?: KlientPotwierdzenia['verifyOtp'];
  exchangeCodeForSession?: KlientPotwierdzenia['exchangeCodeForSession'];
  uzytkownicy?: UzytkownikAtrapy[];
} = {}) {
  const getUser = vi.fn(async () => {
    const user = uzytkownicy.length > 1 ? uzytkownicy.shift() : uzytkownicy[0];
    return { data: { user: user ?? null } };
  });
  const zapiszZgode = vi.fn(async () => {});

  const klient: KlientPotwierdzenia = {
    verifyOtp: vi.fn(verifyOtp),
    exchangeCodeForSession: vi.fn(exchangeCodeForSession),
    getUser,
    zapiszZgode,
  };

  return { klient, getUser, zapiszZgode };
}

const brakCzekania = async () => {};

describe('potwierdzEmail — sukces i wybór celu', () => {
  it('next z linku wygrywa i wraca prosto na zaproszenie', async () => {
    const { klient, zapiszZgode } = klientAtrapa({
      uzytkownicy: [{ user_metadata: null }],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: ZAPROSZENIE,
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe(ZAPROSZENIE);
    expect(klient.verifyOtp).toHaveBeenCalledWith({
      type: 'signup',
      token_hash: 'hash',
    });
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
  });

  it('bez next używa ciasteczka zaproszenia (query obcięte przez pocztę)', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: null,
      cookieNext: ZAPROSZENIE,
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe(ZAPROSZENIE);
  });

  it('pusty next nie przesłania ciasteczka', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: '   ',
      cookieNext: ZAPROSZENIE,
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe(ZAPROSZENIE);
  });

  it('bez next i ciasteczka odbudowuje zaproszenie z metadanych konta', async () => {
    const { klient } = klientAtrapa({
      uzytkownicy: [
        { user_metadata: { pending_team_invite_token: TOKEN } },
      ],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe(ZAPROSZENIE);
  });

  it('obsługuje wariant PKCE (`code`) na równi z `token_hash`', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      code: 'kod-pkce',
      next: '/rodzic',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe('/rodzic');
    expect(klient.exchangeCodeForSession).toHaveBeenCalledWith('kod-pkce');
    expect(klient.verifyOtp).not.toHaveBeenCalled();
  });

  it('reset hasła bez next trafia na ekran nowego hasła', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'recovery',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe('/auth/update-password');
  });
});

function parametry(cel: string): URLSearchParams {
  return new URL(cel, 'https://www.talentapp.pl').searchParams;
}

describe('potwierdzEmail — podwójny strzał (POST /verify 2×)', () => {
  it('błąd verifyOtp przy istniejącej sesji kończy się sukcesem, nie /auth/error', async () => {
    const { klient, getUser, zapiszZgode } = klientAtrapa({
      verifyOtp: async () => ({ error: { message: 'One-time token not found' } }),
      uzytkownicy: [{ user_metadata: { pending_team_invite_token: TOKEN } }],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe(ZAPROSZENIE);
    expect(getUser).toHaveBeenCalledTimes(1);
    expect(zapiszZgode).toHaveBeenCalledTimes(1);
  });

  it('błąd exchangeCodeForSession przy istniejącej sesji też jest sukcesem', async () => {
    const { klient } = klientAtrapa({
      exchangeCodeForSession: async () => ({
        error: { message: 'invalid flow state' },
      }),
      uzytkownicy: [{ user_metadata: null }],
    });

    const cel = await potwierdzEmail({
      code: 'zuzyty-kod',
      next: '/rodzic',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe('/rodzic');
  });

  it('sesja dochodzi po chwili — retry getUser ratuje drugi strzał', async () => {
    const czekaj = vi.fn(async () => {});
    const { klient, getUser } = klientAtrapa({
      verifyOtp: async () => ({ error: { message: 'One-time token not found' } }),
      uzytkownicy: [null, { user_metadata: null }],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: ZAPROSZENIE,
      klient,
      czekaj,
    });

    expect(cel).toBe(ZAPROSZENIE);
    expect(getUser).toHaveBeenCalledTimes(2);
    expect(czekaj).toHaveBeenCalledTimes(1);
  });

  it('wyjątek sieci z verifyOtp nie wywala trasy — sesja decyduje o wyniku', async () => {
    const { klient } = klientAtrapa({
      verifyOtp: async () => {
        throw new Error('fetch failed');
      },
      uzytkownicy: [{ user_metadata: null }],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: '/rodzic',
      klient,
      czekaj: brakCzekania,
    });

    expect(cel).toBe('/rodzic');
  });
});

describe('potwierdzEmail — błąd bez sesji', () => {
  it('bez sesji kieruje na /auth/error z zachowanym next i markerem użytego linku', async () => {
    const { klient, getUser } = klientAtrapa({
      verifyOtp: async () => ({ error: { message: 'One-time token not found' } }),
      uzytkownicy: [null],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: ZAPROSZENIE,
      klient,
      czekaj: brakCzekania,
    });

    const params = parametry(cel);
    expect(cel.startsWith(SCIEZKA_BLEDU_POTWIERDZENIA)).toBe(true);
    expect(params.get('error')).toBe('One-time token not found');
    expect(params.get('next')).toBe(ZAPROSZENIE);
    expect(params.get('powod')).toBe(POWOD_ZUZYTY_LINK);
    expect(getUser).toHaveBeenCalledTimes(3);
  });

  it('nie dokleja domyślnego next ani nie robi open redirectu', async () => {
    const { klient } = klientAtrapa({
      verifyOtp: async () => ({ error: { message: 'expired' } }),
      uzytkownicy: [null],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      next: 'https://evil.example.com/konto',
      cookieNext: '//evil.example.com',
      klient,
      czekaj: brakCzekania,
    });

    const params = parametry(cel);
    expect(params.get('next')).toBeNull();
    expect(cel).not.toContain('evil.example.com');
  });

  it('brak tokenu i kodu to niekompletny link, a nie zużyty token', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      next: ZAPROSZENIE,
      klient,
      czekaj: brakCzekania,
    });

    const params = parametry(cel);
    expect(params.get('error')).toBe(KOMUNIKAT_BRAK_TOKENU);
    expect(params.get('next')).toBe(ZAPROSZENIE);
    expect(params.get('powod')).toBeNull();
    expect(klient.verifyOtp).not.toHaveBeenCalled();
    expect(klient.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('typ spoza białej listy nie jest wysyłany do Supabase', async () => {
    const { klient } = klientAtrapa();

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'sms',
      klient,
      czekaj: brakCzekania,
    });

    expect(parametry(cel).get('error')).toBe(KOMUNIKAT_BRAK_TOKENU);
    expect(klient.verifyOtp).not.toHaveBeenCalled();
  });

  it('pusty komunikat błędu zamienia się na czytelny tekst', async () => {
    const { klient } = klientAtrapa({
      verifyOtp: async () => ({ error: { message: '   ' } }),
      uzytkownicy: [null],
    });

    const cel = await potwierdzEmail({
      token_hash: 'hash',
      type: 'signup',
      klient,
      czekaj: brakCzekania,
    });

    expect(parametry(cel).get('error')).toBe(KOMUNIKAT_WERYFIKACJI_NIEUDANEJ);
  });
});

describe('zbudujCelBleduPotwierdzenia', () => {
  it('koduje komunikat i zachowuje tylko sensowne next', () => {
    const cel = zbudujCelBleduPotwierdzenia({
      komunikat: 'One-time token not found',
      next: '/rodzic/kalendarz?m=1',
      powod: POWOD_ZUZYTY_LINK,
    });

    const params = parametry(cel);
    expect(params.get('error')).toBe('One-time token not found');
    expect(params.get('next')).toBe('/rodzic/kalendarz?m=1');
    expect(params.get('powod')).toBe('link');
  });

  it('domyślny pulpit nie zaśmieca adresu błędu', () => {
    const params = parametry(
      zbudujCelBleduPotwierdzenia({ komunikat: 'x', next: '/dashboard' }),
    );
    expect(params.get('next')).toBeNull();
  });

  it('eksportuje ścieżkę endpointu POST', () => {
    expect(SCIEZKA_WERYFIKACJI).toBe('/auth/confirm/verify');
  });
});
