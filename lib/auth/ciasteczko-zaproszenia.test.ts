import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COOKIE_ZAPROSZENIA,
  odczytajCookieZaproszenia,
  sciezkaZaproszeniaDoCiastka,
  TTL_COOKIE_ZAPROSZENIA,
  zbudujCookieZaproszenia,
  zbudujUsuniecieCookieZaproszenia,
} from './ciasteczko-zaproszenia';

/**
 * Ciasteczko zapasowe `pending_invite_next`.
 *
 * Regresja: po potwierdzeniu e-maila z linku zaproszenia rodzic lądował na
 * pustym pulpicie trenera, bo klient poczty obciął `?next=/zaproszenia/<token>`.
 * Ciasteczko ma nieść wyłącznie bezpieczną ścieżkę zaproszenia — żaden obcy
 * host ani `javascript:` nie może przez nie przeniknąć do przekierowania.
 */

const TOKEN = 'c'.repeat(64);
const ZAPROSZENIE = `/zaproszenia/${TOKEN}`;

describe('sciezkaZaproszeniaDoCiastka', () => {
  it('przepuszcza ścieżkę zaproszenia i obcina query oraz hash', () => {
    expect(sciezkaZaproszeniaDoCiastka(ZAPROSZENIE)).toBe(ZAPROSZENIE);
    expect(sciezkaZaproszeniaDoCiastka(`${ZAPROSZENIE}?utm=mail#top`)).toBe(
      ZAPROSZENIE,
    );
    expect(sciezkaZaproszeniaDoCiastka(`https://www.talentapp.pl${ZAPROSZENIE}`)).toBe(
      ZAPROSZENIE,
    );
  });

  it('odrzuca inne trasy i niebezpieczne wartości', () => {
    for (const wartosc of [
      null,
      undefined,
      '',
      '/dashboard',
      '/rodzic',
      '/zaproszenia/za-krotki',
      `/zaproszenia/${'C'.repeat(64)}`,
      'https://evil.example.com/zaproszenia/' + TOKEN,
      '//evil.example.com/zaproszenia/' + TOKEN,
      'javascript:alert(1)',
    ]) {
      expect(sciezkaZaproszeniaDoCiastka(wartosc)).toBeNull();
    }
  });
});

describe('zbudujCookieZaproszenia', () => {
  it('buduje cookie z krótkim TTL, Path=/ i SameSite=Lax', () => {
    const cookie = zbudujCookieZaproszenia(ZAPROSZENIE);

    expect(cookie).toBe(
      `${COOKIE_ZAPROSZENIA}=${encodeURIComponent(ZAPROSZENIE)}; Path=/; Max-Age=${TTL_COOKIE_ZAPROSZENIA}; SameSite=Lax`,
    );
    expect(TTL_COOKIE_ZAPROSZENIA).toBe(1800);
  });

  it('dokłada Secure tylko na HTTPS', () => {
    expect(zbudujCookieZaproszenia(ZAPROSZENIE, true)).toContain('; Secure');
    expect(zbudujCookieZaproszenia(ZAPROSZENIE, false)).not.toContain('Secure');
  });

  it('dla zwykłej trasy nie tworzy ciasteczka', () => {
    expect(zbudujCookieZaproszenia('/dashboard')).toBeNull();
    expect(zbudujCookieZaproszenia('https://evil.example.com/konto')).toBeNull();
  });
});

describe('odczytajCookieZaproszenia', () => {
  it('odczytuje zakodowaną i surową wartość', () => {
    expect(odczytajCookieZaproszenia(encodeURIComponent(ZAPROSZENIE))).toBe(
      ZAPROSZENIE,
    );
    expect(odczytajCookieZaproszenia(ZAPROSZENIE)).toBe(ZAPROSZENIE);
  });

  it('traktuje śmieci z ciasteczka jak brak wartości', () => {
    for (const wartosc of [
      undefined,
      null,
      '',
      '%E0%A4%A',
      encodeURIComponent('/dashboard'),
      encodeURIComponent('https://evil.example.com/zaproszenia/' + TOKEN),
      encodeURIComponent(`/zaproszenia/${TOKEN}/edytuj`),
    ]) {
      expect(odczytajCookieZaproszenia(wartosc)).toBeNull();
    }
  });
});

describe('zbudujUsuniecieCookieZaproszenia', () => {
  it('zeruje ciasteczko na tej samej ścieżce', () => {
    const usuniecie = zbudujUsuniecieCookieZaproszenia();
    expect(usuniecie).toContain(`${COOKIE_ZAPROSZENIA}=;`);
    expect(usuniecie).toContain('Path=/');
    expect(usuniecie).toContain('Max-Age=0');
  });
});

describe('integracja formularzy z ciasteczkiem zaproszenia', () => {
  const zrodlo = (sciezka: string) =>
    readFileSync(join(process.cwd(), ...sciezka.split('/')), 'utf8');

  it('rejestracja zapisuje ciasteczko przed signUp (e-mail i Google)', () => {
    const rejestracja = zrodlo('app/auth/sign-up/page.tsx');
    // Formularz e-mail zapisuje ciasteczko w `handleEmailSignUp`…
    expect(rejestracja.match(/zapiszCookieZaproszenia\(getNextPath\(\)\)/g)).toHaveLength(1);

    // …a Google robi to we wspólnym przycisku, zanim wystartuje OAuth.
    const google = zrodlo('components/GoogleSignInButton.tsx');
    expect(google).toContain('zapiszCookieZaproszenia(next)');
  });

  it('logowanie hasłem też zapisuje ciasteczko (potwierdzenie e-maila po próbie logowania)', () => {
    const login = zrodlo('app/auth/login/page.tsx');
    expect(login).toContain('zapiszCookieZaproszenia(getNextPath())');
  });

  it('przyjęcie zaproszenia kasuje ciasteczko zapasowe', () => {
    const akcje = zrodlo('app/zaproszenia/[token]/actions.ts');
    expect(akcje).toContain('cookieStore.delete(COOKIE_ZAPROSZENIA)');
  });

  it('reset hasła i logowanie przenoszą next między krokami', () => {
    const login = zrodlo('app/auth/login/page.tsx');
    expect(login).toContain("params.set('next', next)");

    const reset = zrodlo('app/auth/forgot-password/page.tsx');
    expect(reset).toContain('nextPath={nextPath}');
  });

  it('mail resetujący hasło też niesie next i ciasteczko zapasowe', () => {
    const resetForm = zrodlo('components/forgot-password-form.tsx');
    expect(resetForm).toContain('zbudujEmailRedirectTo(window.location.origin, nextPath)');
    expect(resetForm).toContain('zapiszCookieZaproszenia(nextPath)');

    const updatePage = zrodlo('app/auth/update-password/page.tsx');
    expect(updatePage).toContain('celZLinkuPotwierdzenia(params.next)');
    expect(updatePage).toContain('nextPath={nextPath}');

    const updateForm = zrodlo('components/update-password-form.tsx');
    expect(updateForm).toContain("`/auth/login?next=${encodeURIComponent(nextPath)}`");
  });

  it('Google dostaje podpowiedź adresu z zaproszenia i wybór konta', () => {
    const google = zrodlo('components/GoogleSignInButton.tsx');
    expect(google).toContain('login_hint');
    expect(google).toContain("prompt: 'select_account'");

    for (const sciezka of ['app/auth/login/page.tsx', 'app/auth/sign-up/page.tsx']) {
      expect(zrodlo(sciezka)).toContain('loginHint={invitedEmail || null}');
    }
  });
});
