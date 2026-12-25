import { describe, expect, it } from 'vitest';
import {
  celPoPotwierdzeniu,
  celZLinkuPotwierdzenia,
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
    // Konto i zgody RODO mieszkają w Ustawieniach — `/profil` jest tylko
    // przekierowaniem, więc cel po potwierdzeniu e-maila idzie od razu tam.
    expect(domyslnyCelPoPotwierdzeniu('email_change')).toBe('/ustawienia');
    expect(domyslnyCelPoPotwierdzeniu('email')).toBe('/ustawienia');
  });
});

describe('celZLinkuPotwierdzenia', () => {
  it('przepuszcza bezpieczną ścieżkę razem z parametrami', () => {
    expect(celZLinkuPotwierdzenia(ZAPROSZENIE)).toBe(ZAPROSZENIE);
    expect(celZLinkuPotwierdzenia('/rodzic/kalendarz?m=2026-12')).toBe(
      '/rodzic/kalendarz?m=2026-12',
    );
    expect(celZLinkuPotwierdzenia('https://www.talentapp.pl/rodzic')).toBe('/rodzic');
  });

  it('brak i śmieci zwracają null, a nie /dashboard', () => {
    // `null` jest sygnałem „nie dodawaj ukrytego pola next” — dopiero wtedy
    // `/auth/confirm/verify` sięga po ciasteczko i metadane konta.
    for (const wartosc of [
      null,
      undefined,
      '',
      '   ',
      'https://evil.example.com/konto',
      '//evil.example.com',
      'javascript:alert(1)',
    ]) {
      expect(celZLinkuPotwierdzenia(wartosc)).toBeNull();
    }
  });

  it('jawne /dashboard zostaje jawnym celem', () => {
    expect(celZLinkuPotwierdzenia('/dashboard')).toBe('/dashboard');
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

  it('reset hasła ignoruje stary token zaproszenia z metadanych', () => {
    expect(
      celPoPotwierdzeniu({
        next: null,
        type: 'recovery',
        userMetadata: { pending_team_invite_token: TOKEN },
      }),
    ).toBe('/auth/update-password');
  });

  it('reset hasła przenosi zaproszenie przez ?next= ekranu nowego hasła', () => {
    expect(
      celPoPotwierdzeniu({
        next: ZAPROSZENIE,
        type: 'recovery',
        userMetadata: null,
      }),
    ).toBe(`/auth/update-password?next=${encodeURIComponent(ZAPROSZENIE)}`);

    expect(
      celPoPotwierdzeniu({
        next: ZAPROSZENIE,
        type: 'recovery',
        userMetadata: null,
      }),
    ).not.toBe(ZAPROSZENIE);
  });
});
