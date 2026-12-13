import { describe, expect, it } from 'vitest';
import {
  celPoPotwierdzeniu,
  domyslnyCelPoPotwierdzeniu,
  DOZWOLONE_TYPY_OTP,
  odczytajTypOtp,
} from './cel-po-potwierdzeniu';

/**
 * Logika wyboru celu w `/auth/confirm`. Regresja: rodzic z zaproszenia
 * (mail otwarty w WP Poczcie w Safari) lądował na `/dashboard`
 * z „Wybierz drużynę”, bo query z `next` nie dotarło do trasy.
 *
 * Priorytet: `?next=` → zaproszenie z metadanych konta → domyślny cel typu.
 */

const TOKEN = 'b'.repeat(64);
const ZAPROSZENIE = `/zaproszenia/${TOKEN}`;

describe('odczytajTypOtp', () => {
  it('przepuszcza wyłącznie typy z białej listy', () => {
    for (const typ of DOZWOLONE_TYPY_OTP) {
      expect(odczytajTypOtp(typ)).toBe(typ);
    }
  });

  it('odrzuca nieznany, pusty i źle zapisany typ', () => {
    for (const typ of [null, undefined, '', 'sms', 'SIGNUP', 'admin']) {
      expect(odczytajTypOtp(typ)).toBeNull();
    }
  });
});

describe('domyslnyCelPoPotwierdzeniu', () => {
  it('rejestracja i logowanie magic linkiem wracają na pulpit', () => {
    expect(domyslnyCelPoPotwierdzeniu('signup')).toBe('/dashboard');
    expect(domyslnyCelPoPotwierdzeniu('invite')).toBe('/dashboard');
    expect(domyslnyCelPoPotwierdzeniu('magiclink')).toBe('/dashboard');
    expect(domyslnyCelPoPotwierdzeniu(null)).toBe('/dashboard');
  });

  it('reset hasła i zmiana adresu mają własne ekrany', () => {
    expect(domyslnyCelPoPotwierdzeniu('recovery')).toBe('/auth/update-password');
    expect(domyslnyCelPoPotwierdzeniu('email_change')).toBe('/profil');
    expect(domyslnyCelPoPotwierdzeniu('email')).toBe('/profil');
  });
});

describe('celPoPotwierdzeniu', () => {
  it('z next w linku wraca prosto na zaproszenie', () => {
    expect(
      celPoPotwierdzeniu({
        next: ZAPROSZENIE,
        type: 'signup',
        userMetadata: null,
      }),
    ).toBe(ZAPROSZENIE);
  });

  it('bez next odbudowuje zaproszenie z metadanych konta (fallback)', () => {
    expect(
      celPoPotwierdzeniu({
        next: null,
        type: 'signup',
        userMetadata: { pending_team_invite_token: TOKEN },
      }),
    ).toBe(ZAPROSZENIE);
  });

  it('next wygrywa z zaproszeniem z metadanych', () => {
    expect(
      celPoPotwierdzeniu({
        next: '/rodzic',
        type: 'signup',
        userMetadata: { pending_team_invite_token: TOKEN },
      }),
    ).toBe('/rodzic');
  });

  it('niepoprawny next nie robi open redirectu — zostaje fallback', () => {
    // Obcy host → zaproszenie z metadanych (a nie evil.example.com).
    expect(
      celPoPotwierdzeniu({
        next: 'https://evil.example.com/konto',
        type: 'signup',
        userMetadata: { pending_team_invite_token: TOKEN },
      }),
    ).toBe(ZAPROSZENIE);

    // Bez zaproszenia → domyślny pulpit.
    expect(
      celPoPotwierdzeniu({
        next: 'javascript:alert(1)',
        type: 'signup',
        userMetadata: {},
      }),
    ).toBe('/dashboard');
  });

  it('next wskazujący na sam /auth/confirm nie zapętla trasy — wraca fallback', () => {
    // Szablon z `&next={{ .RedirectTo }}` wstawia pełny adres potwierdzenia.
    expect(
      celPoPotwierdzeniu({
        next: `https://www.talentapp.pl/auth/confirm?next=${encodeURIComponent(ZAPROSZENIE)}`,
        type: 'signup',
        userMetadata: { pending_team_invite_token: TOKEN },
      }),
    ).toBe(ZAPROSZENIE);

    expect(
      celPoPotwierdzeniu({
        next: '/auth/confirm?token_hash=abc&type=signup',
        type: 'signup',
        userMetadata: {},
      }),
    ).toBe('/dashboard');
  });

  it('reset hasła bez next trafia na ekran nowego hasła, nie na pulpit', () => {
    expect(
      celPoPotwierdzeniu({
        next: null,
        type: 'recovery',
        userMetadata: null,
      }),
    ).toBe('/auth/update-password');
  });
});
