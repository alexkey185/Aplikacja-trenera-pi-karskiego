import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  celPoPrzyjeciuZaproszenia,
  emailZaproszeniaPasuje,
  WZOR_TOKENA_ZAPROSZENIA,
  zbudujAuthUrlZaproszenia,
} from './zaproszenie-przeplyw';

/**
 * Regresja: po przyjęciu zaproszenia kierownik (`admin`) musi trafić na
 * `/dashboard` z aktywną drużyną, a nie na `null`/`/druzyny`. Testy pilnują
 * też, że `next` z zaproszeniem przechodzi przez wylogowanie z niewłaściwego
 * konta i przez przełączenie logowanie ↔ rejestracja bez zmiany trasy.
 */

const TOKEN = 'e'.repeat(64);
const ZAPROSZENIE = `/zaproszenia/${TOKEN}`;

function parametry(url: string): URLSearchParams {
  return new URL(url, 'https://www.talentapp.pl').searchParams;
}

describe('celPoPrzyjeciuZaproszenia', () => {
  it('kierownik i trener idą na pulpit zaproszonej drużyny', () => {
    expect(celPoPrzyjeciuZaproszenia('admin')).toBe('/dashboard');
    expect(celPoPrzyjeciuZaproszenia('trener')).toBe('/dashboard');
    // Brak odczytanego członkostwa nie może wysłać kadry na ekran rodzica.
    expect(celPoPrzyjeciuZaproszenia(null)).toBe('/dashboard');
    expect(celPoPrzyjeciuZaproszenia(undefined)).toBe('/dashboard');
  });

  it('rodzic trafia do swojego panelu', () => {
    expect(celPoPrzyjeciuZaproszenia('rodzic')).toBe('/rodzic');
  });
});

describe('zbudujAuthUrlZaproszenia', () => {
  it('logowanie zachowuje next, adres z zaproszenia i rolę rodzica', () => {
    const url = zbudujAuthUrlZaproszenia({
      token: TOKEN,
      destination: 'login',
      rola: 'rodzic',
      email: 'Rodzic@Example.PL',
    });

    expect(url).not.toBeNull();
    expect(url!.startsWith('/auth/login?')).toBe(true);
    const params = parametry(url!);
    expect(params.get('next')).toBe(ZAPROSZENIE);
    expect(params.get('email')).toBe('rodzic@example.pl');
    expect(params.get('rola')).toBe('rodzic');
  });

  it('rejestracja prowadzi tą samą trasą z tym samym next', () => {
    const login = zbudujAuthUrlZaproszenia({ token: TOKEN, destination: 'login' });
    const signup = zbudujAuthUrlZaproszenia({ token: TOKEN, destination: 'signup' });

    expect(parametry(login!).get('next')).toBe(ZAPROSZENIE);
    expect(parametry(signup!).get('next')).toBe(ZAPROSZENIE);
    expect(signup!.startsWith('/auth/sign-up?')).toBe(true);
  });

  it('pomija adres, gdy zaproszenie go nie ma albo jest błędny', () => {
    for (const email of [null, '', '   ', 'rodzic@', 'rodzic.pl']) {
      const url = zbudujAuthUrlZaproszenia({
        token: TOKEN,
        destination: 'login',
        email,
      });
      expect(parametry(url!).get('email')).toBeNull();
    }
  });

  it('odrzuca token o złym kształcie — nie buduje linku na śmieciach', () => {
    for (const token of ['', 'abc', TOKEN.toUpperCase(), 'z'.repeat(64)]) {
      expect(
        zbudujAuthUrlZaproszenia({ token, destination: 'login' }),
      ).toBeNull();
    }
    expect(WZOR_TOKENA_ZAPROSZENIA.test(TOKEN)).toBe(true);
  });
});

describe('emailZaproszeniaPasuje', () => {
  it('porównuje adres bez względu na wielkość liter i spacje', () => {
    expect(
      emailZaproszeniaPasuje({
        emailZaproszenia: 'trener@example.pl',
        emailKonta: ' Trener@Example.PL ',
        zalogowany: true,
      }),
    ).toBe(true);
  });

  it('wrong account jest odrzucany, gdy zaproszenie ma e-mail', () => {
    expect(
      emailZaproszeniaPasuje({
        emailZaproszenia: 'trener@example.pl',
        emailKonta: 'inny@example.pl',
        zalogowany: true,
      }),
    ).toBe(false);
    expect(
      emailZaproszeniaPasuje({
        emailZaproszenia: 'trener@example.pl',
        emailKonta: null,
        zalogowany: false,
      }),
    ).toBe(false);
  });

  it('zaproszenie „na numer” wymaga tylko zalogowania', () => {
    expect(
      emailZaproszeniaPasuje({
        emailZaproszenia: null,
        emailKonta: null,
        zalogowany: true,
      }),
    ).toBe(true);
    expect(
      emailZaproszeniaPasuje({
        emailZaproszenia: null,
        emailKonta: 'ktoś@example.pl',
        zalogowany: false,
      }),
    ).toBe(false);
  });
});


/**
 * Strażnicy UI: strona zaproszenia i formularz akceptacji muszą pokazywać
 * wyjście z każdego ślepego zaułka. Dla użytkownika, który przyszedł z maila,
 * sam komunikat „zaloguj się na właściwy adres” bez przycisku wylogowania
 * oznacza krążenie między ekranami.
 */
describe('strona zaproszenia — czytelne wyjścia', () => {
  const zrodlo = (sciezka: string) =>
    readFileSync(join(process.cwd(), ...sciezka.split('/')), 'utf8');

  it('decyzję o e-mailu podejmuje wspólna, przetestowana funkcja', () => {
    const page = zrodlo('app/zaproszenia/[token]/page.tsx');
    expect(page).toContain('emailZaproszeniaPasuje({');
    expect(page).not.toContain('user.email.toLowerCase() === kontaktEmail.toLowerCase()');
  });

  it('wrong account ma alert i dwa przyciski wylogowania (login/rejestracja)', () => {
    const page = zrodlo('app/zaproszenia/[token]/page.tsx');
    expect(page).toContain('To zaproszenie jest dla innego konta');
    expect(page).toContain('role="alert"');
    expect(page.match(/wylogujDoAuthZaproszenia\.bind/g)).toHaveLength(2);
  });

  it('wygasły/zużyty link prowadzi do pulpitu albo logowania', () => {
    const page = zrodlo('app/zaproszenia/[token]/page.tsx');
    expect(page).toContain("href={user ? '/dashboard' : '/auth/login'}");
    expect(page).toContain('Przejdź do pulpitu');
    expect(page).toContain('Przejdź do logowania');
  });

  it('błąd e-maila z RPC daje przycisk wylogowania w formularzu akceptacji', () => {
    const form = zrodlo('app/zaproszenia/[token]/AcceptInviteForm.tsx');
    expect(form).toContain('wylogujDoAuthZaproszenia');
    expect(form).toContain('/adres e-mail/i');
    expect(form).toContain('Wyloguj się i zaloguj na właściwe konto');
  });
});
