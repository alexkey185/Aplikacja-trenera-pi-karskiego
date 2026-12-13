import { describe, expect, it } from 'vitest';
import {
  getPendingTeamInvitePath,
  safeNext,
  SCIEZKA_POTWIERDZENIA,
  zbudujEmailRedirectTo,
} from './safe-redirect';

/**
 * `safeNext()` jest jedyną bramką dla `?next=` z maili, OAuth i formularzy,
 * więc testy pokrywają każdy wektor open redirectu z listy w komentarzu
 * modułu. Druga część pilnuje `emailRedirectTo` — po incydencie z rodzicem,
 * który po potwierdzeniu e-maila lądował na pustym pulpicie trenera zamiast
 * na `/zaproszenia/<token>`.
 */

const TOKEN = 'a'.repeat(64);
const ZAPROSZENIE = `/zaproszenia/${TOKEN}`;

describe('safeNext', () => {
  it('bez wartości wraca do fallbacku', () => {
    for (const wartosc of [null, undefined, '']) {
      expect(safeNext(wartosc)).toBe('/dashboard');
      expect(safeNext(wartosc, '/rodzic')).toBe('/rodzic');
    }
  });

  it('przepuszcza ścieżkę relatywną razem z parametrami', () => {
    expect(safeNext(ZAPROSZENIE)).toBe(ZAPROSZENIE);
    expect(safeNext('/rodzic/kalendarz?miesiac=2026-12')).toBe(
      '/rodzic/kalendarz?miesiac=2026-12',
    );
  });

  it('pełny URL z białej listy zamienia na samą ścieżkę', () => {
    expect(safeNext(`https://www.talentapp.pl${ZAPROSZENIE}`)).toBe(ZAPROSZENIE);
    expect(safeNext('http://localhost:3000/dashboard')).toBe('/dashboard');
  });

  it('odrzuca obcy host, protocol-relative i ukośnik wsteczny', () => {
    for (const wartosc of [
      'https://evil.example.com/konto',
      '//evil.example.com',
      '/\\evil.example.com',
      'dashboard',
      'https://www.talentapp.pl.evil.example.com/x',
    ]) {
      expect(safeNext(wartosc)).toBe('/dashboard');
    }
  });

  it('odrzuca javascript:, data: i vbscript:', () => {
    for (const wartosc of [
      'javascript:alert(1)',
      '/javascript:alert(1)',
      '/data:text/html,<script>alert(1)</script>',
      '/vbscript:msgbox(1)',
      '/foo://evil.example.com',
    ]) {
      expect(safeNext(wartosc)).toBe('/dashboard');
    }
  });
});

describe('getPendingTeamInvitePath', () => {
  it('odbudowuje ścieżkę zaproszenia z metadanych konta', () => {
    expect(
      getPendingTeamInvitePath({ pending_team_invite_token: TOKEN }),
    ).toBe(ZAPROSZENIE);
  });

  it('odrzuca śmieci w metadanych', () => {
    for (const metadane of [
      null,
      undefined,
      'tekst',
      42,
      {},
      { pending_team_invite_token: 'za-krotki' },
      { pending_team_invite_token: 'A'.repeat(64) },
      { pending_team_invite_token: 123 },
    ]) {
      expect(getPendingTeamInvitePath(metadane)).toBeNull();
    }
  });
});

describe('zbudujEmailRedirectTo', () => {
  it('dokleja next zaproszenia do /auth/confirm (kontekst przeżywa maila)', () => {
    expect(zbudujEmailRedirectTo('https://www.talentapp.pl', ZAPROSZENIE)).toBe(
      `https://www.talentapp.pl${SCIEZKA_POTWIERDZENIA}?next=${encodeURIComponent(ZAPROSZENIE)}`,
    );
  });

  it('bez next wysyła jawne /dashboard zamiast gołego adresu', () => {
    expect(zbudujEmailRedirectTo('https://www.talentapp.pl', null)).toBe(
      'https://www.talentapp.pl/auth/confirm?next=%2Fdashboard',
    );
  });

  it('niebezpieczny next nie trafia do maila — zostaje fallback', () => {
    for (const wartosc of [
      'https://evil.example.com/konto',
      'javascript:alert(1)',
      '//evil.example.com',
    ]) {
      expect(zbudujEmailRedirectTo('https://www.talentapp.pl', wartosc)).toBe(
        'https://www.talentapp.pl/auth/confirm?next=%2Fdashboard',
      );
    }
  });

  it('normalizuje ukośnik na końcu originu', () => {
    expect(zbudujEmailRedirectTo('https://www.talentapp.pl/', '/rodzic')).toBe(
      'https://www.talentapp.pl/auth/confirm?next=%2Frodzic',
    );
  });
});
