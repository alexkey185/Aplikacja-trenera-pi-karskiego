import { afterEach, describe, expect, it, vi } from 'vitest';
import { czyKontoDemo, emailKontaDemo } from './demo-guard';

/**
 * Strażnik S2: rozpoznanie wspólnego konta demo.
 *
 * Od tego wyniku zależy, czy zaproszenie poleci mailem do obcej osoby i czy
 * zmiana zostanie zapisana w danych, które widzą wszyscy odwiedzający `/demo`.
 * Dlatego test pilnuje obu ścieżek rozpoznania (metadana i e-mail) oraz tego,
 * że zwykłe konto nigdy nie jest brane za demo.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('emailKontaDemo', () => {
  it('domyślnie wskazuje demo@example.com', () => {
    vi.stubEnv('DEMO_ACCOUNT_EMAIL', '');
    expect(emailKontaDemo()).toBe('demo@example.com');
  });

  it('bierze adres ze zmiennej środowiskowej, bez wielkości liter', () => {
    vi.stubEnv('DEMO_ACCOUNT_EMAIL', '  Demo@TalentApp.pl ');
    expect(emailKontaDemo()).toBe('demo@talentapp.pl');
  });
});

describe('czyKontoDemo', () => {
  it('rozpoznaje konto po metadanej is_demo', () => {
    vi.stubEnv('DEMO_ACCOUNT_EMAIL', 'demo@example.com');
    expect(czyKontoDemo({ email: 'ktos@trener.pl', app_metadata: { is_demo: true } })).toBe(true);
  });

  it('rozpoznaje konto po adresie, ignorując wielkość liter i spacje', () => {
    vi.stubEnv('DEMO_ACCOUNT_EMAIL', 'demo@talentapp.pl');
    expect(czyKontoDemo({ email: ' DEMO@TalentApp.pl ' })).toBe(true);
  });

  it('nie bierze zwykłego konta za demo', () => {
    vi.stubEnv('DEMO_ACCOUNT_EMAIL', 'demo@example.com');
    expect(czyKontoDemo({ email: 'trener@klub.pl', app_metadata: { is_demo: false } })).toBe(false);
    expect(czyKontoDemo({ email: 'trener@klub.pl' })).toBe(false);
  });

  it('brak użytkownika i brak adresu to nie demo', () => {
    expect(czyKontoDemo(null)).toBe(false);
    expect(czyKontoDemo(undefined)).toBe(false);
    expect(czyKontoDemo({ email: null })).toBe(false);
    expect(czyKontoDemo({ email: '' })).toBe(false);
  });

  it('samo „is_demo” w innym miejscu metadanych nie wystarcza', () => {
    expect(czyKontoDemo({ email: 'trener@klub.pl', app_metadata: { demo: true } })).toBe(false);
  });
});
