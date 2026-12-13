import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik transportu potwierdzenia e-maila.
 *
 * Link z maila prowadzi na `/auth/confirm`, ale ta trasa **nie może**
 * konsumować tokenu przy GET — robi to dopiero `POST /auth/confirm/verify`.
 * Inaczej skaner poczty (WP Poczta, Onet, Outlook, Apple Mail) zużywa
 * jednorazowy token przed użytkownikiem i w Supabase Auth zostaje
 * `403 One-time token not found` przy drugim `POST /verify`.
 */

const KORZEN = process.cwd();
const page = () =>
  readFileSync(join(KORZEN, 'app', 'auth', 'confirm', 'page.tsx'), 'utf8');

/** Strona bez komentarzy — JSDoc cytuje `verifyOtp()`, a to nie jest kod. */
const pageBezKomentarzy = () =>
  page()
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const route = () =>
  readFileSync(
    join(KORZEN, 'app', 'auth', 'confirm', 'verify', 'route.ts'),
    'utf8',
  );

describe('/auth/confirm — token zużywa wyłącznie POST', () => {
  it('nie ma route handlera GET w segmencie /auth/confirm', () => {
    expect(
      existsSync(join(KORZEN, 'app', 'auth', 'confirm', 'route.ts')),
    ).toBe(false);
  });

  it('strona renderuje zwykły formularz POST (działa też bez JavaScriptu)', () => {
    const zrodlo = page();

    expect(zrodlo).toContain('method="post"');
    expect(zrodlo).toContain('action={SCIEZKA_WERYFIKACJI}');
    for (const pole of ['token_hash', 'type', 'code', 'next']) {
      expect(zrodlo).toContain(`name="${pole}"`);
    }
  });

  it('brak next nie zamienia się w /dashboard — fallback zaproszenia zostaje żywy', () => {
    const zrodlo = page();

    // Strona nie może podstawiać domyślnego `/dashboard`: ukryte pole z tą
    // wartością przesłania ciasteczko `pending_invite_next` i token z metadanych
    // konta w `potwierdzEmail()`. Wtedy rodzic po obciętym query trafia na pusty
    // pulpit zamiast na `/zaproszenia/<token>`.
    expect(zrodlo).toContain('celZLinkuPotwierdzenia(params.next)');
    expect(zrodlo).not.toContain("safeNext(params.next, '/dashboard')");
    expect(zrodlo).toContain('{next && <input type="hidden" name="next"');
  });

  it('strona nie weryfikuje tokenu — nie dotyka Supabase ani verifyOtp', () => {
    const zrodlo = pageBezKomentarzy();

    expect(zrodlo).not.toContain('verifyOtp');
    expect(zrodlo).not.toContain('exchangeCodeForSession');
    expect(zrodlo).not.toContain('createClient');
    expect(zrodlo).not.toContain('ensureConsentRecord');
  });

  it('endpoint weryfikacji eksportuje POST, nie GET, i przekierowuje 303', () => {
    const zrodlo = route();

    expect(zrodlo).toMatch(/export async function POST/);
    expect(zrodlo).not.toMatch(/export async function GET/);
    expect(zrodlo).toContain('potwierdzEmail');
    expect(zrodlo).toContain('ensureConsentRecord');
    expect(zrodlo).toContain('303');
  });

  it('endpoint czyta ciasteczko zaproszenia jako fallback next', () => {
    const zrodlo = route();

    expect(zrodlo).toContain('COOKIE_ZAPROSZENIA');
    expect(zrodlo).toContain('odczytajCookieZaproszenia');
  });
});
