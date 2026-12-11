import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BLAD_BLEDNE_DANE,
  BLAD_NAWIGACJI,
  BLAD_POLACZENIA,
  CEL_PO_ZALOGOWANIU,
  celPoLogowaniu,
  przekierujTwardo,
  zalogujHaslem,
} from './logowanie-haslem';

/**
 * Regresja po incydencie z iPhone'a (PWA): `POST /auth/v1/token` wracał 200,
 * a potem nie leciało żadne żądanie i formularz wisiał na „Logowanie...”.
 *
 * Testy pilnują trzech rzeczy, których brakowało:
 *  - po sukcesie jest **twarda** nawigacja (`window.location.assign`) na cel
 *    z `?next=`, a nie `router.push()` + `router.refresh()` (to drugie
 *    anulowało nawigację, której App Router jeszcze nie wysłał),
 *  - błąd i wyjątek kończą się komunikatem i **brakiem** nawigacji, więc
 *    formularz ma co pokazać i zdejmuje stan ładowania,
 *  - funkcja nigdy nie rzuca — inaczej `finally` w formularzu i tak by
 *    zadziałał, ale nikt nie pokazałby toastu.
 */

const SIGN_IN_OK = () => Promise.resolve({ error: null });
const SIGN_IN_BLAD = () => Promise.resolve({ error: { message: 'Invalid login credentials' } });

describe('logowanie e-mailem i hasłem', () => {
  let assign = vi.fn<(cel: string) => void>();

  beforeEach(() => {
    assign = vi.fn<(cel: string) => void>();
    // Wyjątki lądują w konsoli (Sentry jako breadcrumb) — w testach to szum.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('po sukcesie przeładowuje aplikację na /dashboard (twarda nawigacja)', async () => {
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'TajneHaslo123!',
      signIn: SIGN_IN_OK,
      assign,
    });

    expect(wynik).toEqual({ ok: true, cel: CEL_PO_ZALOGOWANIU });
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/dashboard');
  });

  it('zachowuje cel z zaproszenia (?next=)', async () => {
    const cel = '/zaproszenia/' + 'a'.repeat(64);

    const wynik = await zalogujHaslem({
      email: 'rodzic@example.com',
      haslo: 'TajneHaslo123!',
      next: cel,
      signIn: SIGN_IN_OK,
      assign,
    });

    expect(wynik).toEqual({ ok: true, cel });
    expect(assign).toHaveBeenCalledWith(cel);
  });

  it('odrzuca next na obcy host (open redirect) i wraca na /dashboard', async () => {
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'TajneHaslo123!',
      next: 'https://evil.example.com/konto',
      signIn: SIGN_IN_OK,
      assign,
    });

    expect(wynik).toEqual({ ok: true, cel: CEL_PO_ZALOGOWANIU });
    expect(assign).toHaveBeenCalledWith('/dashboard');
  });

  it('przekazuje do Supabase dokładnie wpisany e-mail i hasło (hasła nie przycina)', async () => {
    const signIn = vi.fn(SIGN_IN_OK);

    await zalogujHaslem({
      email: ' Trener@Example.com ',
      haslo: ' haslo ze spacjami ',
      signIn,
      assign,
    });

    expect(signIn).toHaveBeenCalledWith({
      email: ' Trener@Example.com ',
      password: ' haslo ze spacjami ',
    });
  });

  it('błędne dane: komunikat, brak nawigacji i brak wyjątku', async () => {
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'ZleHaslo123!',
      signIn: SIGN_IN_BLAD,
      assign,
    });

    expect(wynik).toEqual({ ok: false, komunikat: BLAD_BLEDNE_DANE });
    expect(assign).not.toHaveBeenCalled();
  });

  it('wyjątek z signInWithPassword nie zostawia formularza w „Logowanie...”', async () => {
    // Dokładnie ten przypadek wisiał na produkcji: POST wrócił 200, ale
    // zapis ciasteczka sesji rzucił i kod nie doszedł do zdjęcia spinnera.
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'TajneHaslo123!',
      signIn: () => Promise.reject(new Error('Failed to fetch')),
      assign,
    });

    expect(wynik).toEqual({ ok: false, komunikat: BLAD_POLACZENIA });
    expect(assign).not.toHaveBeenCalled();
  });

  it('nawet gdy signIn rzuci synchronicznie, wynik jest błędem, a nie wyjątkiem', async () => {
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'TajneHaslo123!',
      signIn: () => {
        throw new Error('AbortError');
      },
      assign,
    });

    expect(wynik).toEqual({ ok: false, komunikat: BLAD_POLACZENIA });
    expect(assign).not.toHaveBeenCalled();
  });

  it('zablokowane przekierowanie też kończy się komunikatem (sesja już jest)', async () => {
    const wynik = await zalogujHaslem({
      email: 'trener@example.com',
      haslo: 'TajneHaslo123!',
      signIn: SIGN_IN_OK,
      assign: () => {
        throw new Error('Navigation blocked');
      },
    });

    expect(wynik).toEqual({ ok: false, komunikat: BLAD_NAWIGACJI });
  });

  it('domyślnie używa window.location.assign, a nie routera', async () => {
    const oryginalnyWindow = (globalThis as { window?: unknown }).window;
    const assignGlobalny = vi.fn();
    (globalThis as { window?: unknown }).window = { location: { assign: assignGlobalny } };

    try {
      const wynik = await zalogujHaslem({
        email: 'trener@example.com',
        haslo: 'TajneHaslo123!',
        next: '/rodzic/kalendarz',
        signIn: SIGN_IN_OK,
      });

      expect(wynik).toEqual({ ok: true, cel: '/rodzic/kalendarz' });
      expect(assignGlobalny).toHaveBeenCalledWith('/rodzic/kalendarz');
    } finally {
      (globalThis as { window?: unknown }).window = oryginalnyWindow;
    }
  });
});

describe('celPoLogowaniu', () => {
  it('bez parametru i ze śmieciami wraca na /dashboard', () => {
    for (const wartosc of [undefined, null, '', 'dashboard', '//evil.example.com', 42 as unknown as string]) {
      expect(celPoLogowaniu(wartosc)).toBe(CEL_PO_ZALOGOWANIU);
    }
  });

  it('przepuszcza ścieżkę wewnętrzną razem z parametrami', () => {
    expect(celPoLogowaniu('/rodzic/kalendarz?miesiac=2026-12')).toBe('/rodzic/kalendarz?miesiac=2026-12');
  });
});

/**
 * `przekierujTwardo()` jest wspólne dla logowania i rejestracji: obie ścieżki
 * kończą się zapisem ciasteczek sesji, więc obie muszą przeładować dokument
 * i obie muszą umieć powiedzieć „nie wyszło”, zamiast zostawić spinner.
 */
describe('przekierujTwardo', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('zwraca true i woła assign z celem', () => {
    const assign = vi.fn<(cel: string) => void>();

    expect(przekierujTwardo('/dashboard', assign)).toBe(true);
    expect(assign).toHaveBeenCalledWith('/dashboard');
  });

  it('zwraca false, gdy przeglądarka odrzuci nawigację', () => {
    const assign = vi.fn<(cel: string) => void>(() => {
      throw new Error('Navigation blocked');
    });

    expect(przekierujTwardo('/dashboard', assign)).toBe(false);
    expect(assign).toHaveBeenCalledTimes(1);
  });
});
