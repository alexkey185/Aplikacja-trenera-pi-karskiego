import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy stabilności logowania Google (OAuth + PKCE).
 *
 * `flow_state_not_found` bierze się najczęściej z dwóch rzeczy:
 *  1. wejścia na `talentapp.pl`, a powrotu z Google na `www.talentapp.pl`
 *     (cookie PKCE `code_verifier` jest przypisane do hosta),
 *  2. `redirectTo` zbudowanego z innej domeny niż aktualny adres przeglądarki.
 *
 * Test czyta źródła, bo vitest chodzi bez serwera Next i bez przeglądarki —
 * pilnuje kolejności przekierowania w `proxy.ts`, źródła `redirectTo`
 * w przycisku Google i podpowiedzi na `/auth/error`.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const proxy = czytaj('proxy.ts');
const google = czytaj('components', 'GoogleSignInButton.tsx');
const errorPage = czytaj('app', 'auth', 'error', 'page.tsx');

describe('kanoniczny host logowania (proxy.ts)', () => {
  it('przekierowuje 308 z gołego talentapp.pl na www tylko na produkcji', () => {
    const kod = bezKomentarzy(proxy);

    expect(kod).toContain("process.env.NODE_ENV !== 'production'");
    expect(kod).toContain("host !== 'talentapp.pl'");
    expect(kod).toContain("url.protocol = 'https:'");
    expect(kod).toContain("url.hostname = 'www.talentapp.pl'");
    expect(kod).toContain('url.port = \'\'');
    expect(kod).toContain('NextResponse.redirect(url, 308)');
    // `clone()` zachowuje ścieżkę i query string (m.in. `next` z zaproszenia).
    expect(kod).toContain('request.nextUrl.clone()');
  });

  it('robi to PRZED updateSession, więc cookie PKCE nie zdąży się rozjechać', () => {
    const kod = bezKomentarzy(proxy);
    const redirectIdx = kod.indexOf('przekierowanieNaKanonicznyHost(request)');
    const sessionIdx = kod.indexOf('updateSession(request)');

    expect(redirectIdx).toBeGreaterThan(-1);
    expect(sessionIdx).toBeGreaterThan(redirectIdx);
  });
});

describe('redirectTo przycisku Google', () => {
  it('bierze aktualny origin przeglądarki, a nie sztywną zmienną środowiskową', () => {
    expect(google).toContain(
      '${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}',
    );
    expect(google).not.toMatch(/NEXT_PUBLIC_(?:SITE|APP)_URL|SITE_URL/);
  });
});

describe('/auth/error — podpowiedź dla flow_state_not_found', () => {
  it('pokazuje wskazówkę o cookies, VPN i trybie prywatnym', () => {
    expect(errorPage).toContain("const bladStanuOAuth = kod === 'flow_state_not_found'");
    expect(errorPage).toMatch(
      /Upewnij się, że masz włączoną obsługę plików cookie oraz wyłączony VPN\s+lub tryb prywatny z blokadą śledzenia, a następnie spróbuj ponownie\./,
    );
  });
});
