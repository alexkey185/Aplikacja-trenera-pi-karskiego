import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Limity zapisu (N7): rate limit i rozmiar ciała Server Actions.
 *
 * Ten moduł to jedyne miejsce, które decyduje „puść czy zablokować” dla akcji
 * wysyłających maile i push. Testy pilnują trzech rzeczy:
 *
 *  1. normalna praca limitera (RPC mówi „allowed” / „nie allowed”),
 *  2. **awaria limitera blokuje zapis** (fail-closed) — wcześniej RPC error
 *     kończył się „przepuść wszystko”, więc awaria bazy otwierała drzwi do
 *     wysyłania zaproszeń bez limitu,
 *  3. komunikat rozróżnia „za dużo operacji” od „nie udało się sprawdzić limitu”.
 *
 * RPC jest zamockowane, bo testy chodzą bez bazy — i wołane klientem
 * `service_role` (S3), a nie sesją użytkownika: limiter musi działać także
 * wtedy, gdy nikt nie jest zalogowany (`loginAsDemo`).
 */

const rpc = vi.hoisted(() => vi.fn());

// `server-only` rzuca poza bundlem RSC — w teście zastępujemy je pustym modułem
// (ta sama konwencja co w `lib/push.test.ts`).
vi.mock('server-only', () => ({}));

// Limiter chodzi na `service_role` (S3): RPC jest zamockowane po stronie
// klienta administracyjnego.
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc }),
}));

// Klient sesji użytkownika rzuca, żeby powrót limitera do `createClient()`
// wywalił testy, a nie przeszedł po cichu (limiter musi działać także bez
// zalogowania — patrz `loginAsDemo`).
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => {
    throw new Error('checkRateLimit nie może używać klienta sesji użytkownika');
  },
}));

const { checkRateLimit, enforceRateLimit } = await import('./rate-limit');

afterEach(() => {
  rpc.mockReset();
  vi.restoreAllMocks();
});

describe('checkRateLimit', () => {
  it('przepuszcza, gdy RPC pozwala', async () => {
    rpc.mockResolvedValue({ data: { allowed: true, count: 3, max: 20 }, error: null });

    const wynik = await checkRateLimit('user:1', 'zaproszenie', 20, 3600);

    expect(wynik).toEqual({ allowed: true, count: 3, max: 20 });
    expect(rpc).toHaveBeenCalledWith('check_rate_limit', {
      p_identifier: 'user:1',
      p_action: 'zaproszenie',
      p_max: 20,
      p_window_seconds: 3600,
    });
  });

  it('nie potrzebuje sesji użytkownika — idzie przez service_role', async () => {
    // Gdyby limiter wrócił do `createClient()`, zamockowany moduł rzuciłby
    // wyjątkiem i wynik byłby `fail-closed` (a `rpc` nigdy nie wołane).
    rpc.mockResolvedValue({ data: { allowed: true, count: 1, max: 20 }, error: null });

    const wynik = await checkRateLimit('ip:1.2.3.4', 'loginAsDemo', 20, 3600);

    expect(wynik.allowed).toBe(true);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('blokuje po przekroczeniu i podaje, po ilu sekundach spróbować', async () => {
    rpc.mockResolvedValue({
      data: { allowed: false, count: 21, max: 20, retry_after: 900 },
      error: null,
    });

    const wynik = await checkRateLimit('user:1', 'zaproszenie', 20, 3600);

    expect(wynik).toEqual({ allowed: false, count: 21, max: 20, retryAfter: 900 });
  });

  it('błąd RPC blokuje zapis (fail-closed)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });

    const wynik = await checkRateLimit('user:1', 'zaproszenie', 20, 3600);

    expect(wynik.allowed).toBe(false);
    expect(wynik.allowed === false && wynik.awaria).toBe(true);
  });

  it('wyjątek (np. brak sieci) też blokuje zapis', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockRejectedValue(new Error('network'));

    const wynik = await checkRateLimit('user:1', 'zaproszenie', 20, 3600);

    expect(wynik.allowed).toBe(false);
    expect(wynik.allowed === false && wynik.awaria).toBe(true);
  });

  it('tryb fail-open zostaje dostępny dla odczytów', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });

    const wynik = await checkRateLimit('user:1', 'odczyt', 20, 3600, 'fail-open');

    expect(wynik.allowed).toBe(true);
  });
});

describe('enforceRateLimit', () => {
  it('przekroczenie limitu mówi, ile poczekać', async () => {
    rpc.mockResolvedValue({
      data: { allowed: false, count: 21, max: 20, retry_after: 900 },
      error: null,
    });

    await expect(enforceRateLimit('user:1', 'zaproszenie', 20, 3600)).rejects.toThrow(
      'Za dużo operacji. Spróbuj ponownie za 15 minut.',
    );
  });

  it('awaria limitera nie kłamie, że użytkownik przekroczył limit', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });

    await expect(enforceRateLimit('user:1', 'zaproszenie', 20, 3600)).rejects.toThrow(
      'Nie udało się sprawdzić limitu operacji. Spróbuj ponownie za chwilę.',
    );
  });
});

describe('rozmiar ciała Server Actions', () => {
  const konfiguracja = readFileSync(join('next.config.ts'), 'utf8');
  const logo = readFileSync(join('app', '(app)', 'profil', 'logo-actions.ts'), 'utf8');

  it('limit to 3 MB — z zapasem na FormData, ale bez miejsca na 5 MB', () => {
    expect(konfiguracja).toContain("bodySizeLimit: '3mb'");
    expect(konfiguracja).not.toContain("bodySizeLimit: '5mb'");
  });

  it('3 MB nadal mieści logo 2 MB razem z narzutem żądania', () => {
    const limitMb = Number(/bodySizeLimit: '(\d+)mb'/.exec(konfiguracja)?.[1]);
    const limitLogoMb = Number(/file\.size > (\d+) \* 1024 \* 1024/.exec(logo)?.[1]);

    expect(limitLogoMb).toBe(2);
    expect(limitMb).toBeGreaterThan(limitLogoMb);
  });
});
