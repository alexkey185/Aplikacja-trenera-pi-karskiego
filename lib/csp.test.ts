import { describe, expect, it } from 'vitest';

import { budujCsp, endpointRaportowSentry, hostSupabase } from './csp';

/**
 * Polityka CSP jest tekstem, który przeglądarka rozbiera bez litości: brak
 * średnika, spacja w złym miejscu albo nieescapowany cudzysłów i cała
 * dyrektywa po cichu przestaje działać. Dlatego testy pilnują kształtu
 * wyniku, a nie tylko tego, że funkcja coś zwróciła.
 */

const SUPABASE = 'https://abcdefghijklmnop.supabase.co';
const DSN = 'https://abc123def456@o4507123.ingest.sentry.io/4509999';

/** Wyciąga jedną dyrektywę z gotowego nagłówka (bez nazwy). */
function dyrektywa(csp: string, nazwa: string): string | null {
  const trafienie = csp
    .split(';')
    .map((czesc) => czesc.trim())
    .find((czesc) => czesc.startsWith(`${nazwa} `) || czesc === nazwa);
  return trafienie ? trafienie.slice(nazwa.length).trim() : null;
}

describe('hostSupabase', () => {
  it('bierze sam host, bez protokołu i ścieżki', () => {
    expect(hostSupabase(SUPABASE)).toBe('abcdefghijklmnop.supabase.co');
    expect(hostSupabase(`${SUPABASE}/`)).toBe('abcdefghijklmnop.supabase.co');
  });

  it('bez adresu albo z adresem śmieciem zwraca null', () => {
    expect(hostSupabase(null)).toBeNull();
    expect(hostSupabase(undefined)).toBeNull();
    expect(hostSupabase('')).toBeNull();
    expect(hostSupabase('to-nie-jest-adres')).toBeNull();
  });
});

describe('endpointRaportowSentry', () => {
  it('składa adres z hosta DSN, numeru projektu i klucza publicznego', () => {
    expect(endpointRaportowSentry(DSN)).toBe(
      'https://o4507123.ingest.sentry.io/api/4509999/security/?sentry_key=abc123def456'
    );
  });

  it('bez DSN nie ma gdzie raportować', () => {
    expect(endpointRaportowSentry(null)).toBeNull();
    expect(endpointRaportowSentry(undefined)).toBeNull();
    expect(endpointRaportowSentry('')).toBeNull();
  });

  it('DSN bez klucza albo bez numeru projektu jest bezużyteczny', () => {
    expect(endpointRaportowSentry('https://o4507123.ingest.sentry.io/4509999')).toBeNull();
    expect(endpointRaportowSentry('https://abc123@o4507123.ingest.sentry.io/')).toBeNull();
    expect(endpointRaportowSentry('nie-dsn')).toBeNull();
  });
});

describe('budujCsp', () => {
  it('domyślnie wszystko z własnego origin i żadnych obiektów', () => {
    const csp = budujCsp();

    expect(dyrektywa(csp, 'default-src')).toBe("'self'");
    expect(dyrektywa(csp, 'object-src')).toBe("'none'");
    expect(dyrektywa(csp, 'base-uri')).toBe("'self'");
    expect(dyrektywa(csp, 'form-action')).toBe("'self'");
    expect(dyrektywa(csp, 'frame-ancestors')).toBe("'self'");
  });

  it('nie otwiera dzikiej karty — żadnego `*` w polityce', () => {
    const csp = budujCsp({ supabaseUrl: SUPABASE, sentryDsn: DSN });
    expect(csp).not.toContain('*');
  });

  it('puszcza REST i Storage Supabase po https oraz Realtime po wss', () => {
    const connect = dyrektywa(budujCsp({ supabaseUrl: SUPABASE }), 'connect-src');

    expect(connect).toContain("'self'");
    expect(connect).toContain('https://abcdefghijklmnop.supabase.co');
    expect(connect).toContain('wss://abcdefghijklmnop.supabase.co');
  });

  it('pozwala ładować zdjęcia i logo z Supabase oraz data:/blob:', () => {
    const img = dyrektywa(budujCsp({ supabaseUrl: SUPABASE }), 'img-src');

    expect(img).toContain('data:');
    expect(img).toContain('blob:');
    expect(img).toContain('https://abcdefghijklmnop.supabase.co');
  });

  it('dopisuje ingest Sentry do connect-src, gdy jest DSN', () => {
    const connect = dyrektywa(budujCsp({ supabaseUrl: SUPABASE, sentryDsn: DSN }), 'connect-src');
    expect(connect).toContain('https://o4507123.ingest.sentry.io');
  });

  it('raportuje naruszenia tylko wtedy, gdy jest dokąd', () => {
    expect(dyrektywa(budujCsp({ supabaseUrl: SUPABASE }), 'report-uri')).toBeNull();
    expect(dyrektywa(budujCsp({ supabaseUrl: SUPABASE, sentryDsn: DSN }), 'report-uri')).toBe(
      'https://o4507123.ingest.sentry.io/api/4509999/security/?sentry_key=abc123def456'
    );
  });

  it("`'unsafe-eval'` tylko w trybie deweloperskim", () => {
    expect(dyrektywa(budujCsp({ isDev: true }), 'script-src')).toContain("'unsafe-eval'");
    expect(dyrektywa(budujCsp({ isDev: false }), 'script-src')).not.toContain("'unsafe-eval'");
  });

  it('wynik jest jednoliniowy — trafia wprost do nagłówka HTTP', () => {
    const csp = budujCsp({ supabaseUrl: SUPABASE, sentryDsn: DSN, isDev: true });

    expect(csp).not.toMatch(/\n/);
    expect(csp).not.toMatch(/\s{2,}/);
    expect(csp.endsWith(';')).toBe(true);
  });

  it('zepsuty adres Supabase nie wywala polityki — po prostu nie ma jego hosta', () => {
    const csp = budujCsp({ supabaseUrl: 'nie-adres' });

    expect(dyrektywa(csp, 'connect-src')).toBe("'self'");
    expect(csp).not.toContain('supabase');
  });
});
