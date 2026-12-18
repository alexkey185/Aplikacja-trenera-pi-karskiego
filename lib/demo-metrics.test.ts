import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Strażnik analityki `/demo` (RODO, grudzień 2026).
 *
 * Liczniki mają sens tylko wtedy, gdy:
 *  1. do bazy trafia wyłącznie biała lista zdarzeń i typów urządzenia
 *     (żadnych dowolnych tekstów z nagłówków),
 *  2. deduplikacja działa na skrócie IP — nigdy na surowym adresie, który
 *     nie może wyciec ani do klucza, ani do RPC,
 *  3. **awaria metryki nigdy nie psuje `/demo`** — RPC z błędem i wyjątek
 *     z klienta administracyjnego są połykane, a wywołanie kończy się sukcesem.
 *
 * RPC jest zamockowane po stronie klienta `service_role` — tak jak w
 * `lib/limity.test.ts` (testy chodzą bez bazy).
 */

const rpc = vi.hoisted(() => vi.fn());

// `server-only` rzuca poza bundlem RSC — w teście zastępujemy je pustym modułem.
vi.mock('server-only', () => ({}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ rpc }),
}));

import {
  klasyfikujUrzadzenie,
  kluczDeduplikacjiZadania,
  zapiszMetrykeDemo,
} from './demo-metrics';

function naglowki(pola: Record<string, string>) {
  return { get: (nazwa: string) => pola[nazwa.toLowerCase()] ?? null };
}

beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ error: null });
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-18T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('klasyfikujUrzadzenie', () => {
  it('rozpoznaje telefony i tablety jako mobile', () => {
    expect(
      klasyfikujUrzadzenie(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      ),
    ).toBe('mobile');
    expect(klasyfikujUrzadzenie('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('mobile');
    expect(klasyfikujUrzadzenie('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe('mobile');
  });

  it('desktop dla komputera i dla braku nagłówka', () => {
    expect(
      klasyfikujUrzadzenie('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0'),
    ).toBe('desktop');
    expect(klasyfikujUrzadzenie(null)).toBe('desktop');
    expect(klasyfikujUrzadzenie(undefined)).toBe('desktop');
    expect(klasyfikujUrzadzenie('')).toBe('desktop');
  });
});

describe('kluczDeduplikacjiZadania', () => {
  it('bierze pierwszy adres z x-forwarded-for i zwraca skrót, nie IP', () => {
    const klucz = kluczDeduplikacjiZadania(
      naglowki({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }),
    );
    expect(klucz).toMatch(/^[0-9a-f]{16}$/);
    expect(klucz).not.toContain('203.0.113.7');
  });

  it('ten sam adres daje ten sam skrót, inny adres — inny', () => {
    const a = kluczDeduplikacjiZadania(naglowki({ 'x-forwarded-for': '203.0.113.7' }));
    const b = kluczDeduplikacjiZadania(naglowki({ 'x-forwarded-for': '203.0.113.7' }));
    const c = kluczDeduplikacjiZadania(naglowki({ 'x-forwarded-for': '203.0.113.8' }));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('sięga po x-real-ip, a bez adresu zwraca null', () => {
    expect(kluczDeduplikacjiZadania(naglowki({ 'x-real-ip': '198.51.100.4' }))).toMatch(
      /^[0-9a-f]{16}$/,
    );
    expect(kluczDeduplikacjiZadania(naglowki({}))).toBeNull();
  });
});

describe('zapiszMetrykeDemo', () => {
  it('woła increment_demo_metric z białą listą argumentów', async () => {
    await zapiszMetrykeDemo('demo_page_view', 'mobile');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('increment_demo_metric', {
      p_event: 'demo_page_view',
      p_device: 'mobile',
    });
  });

  it('pomija nieznane zdarzenie i nieznane urządzenie (bez RPC)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await zapiszMetrykeDemo('demo_hack', 'mobile');
    await zapiszMetrykeDemo('demo_page_view', 'smartwatch');
    expect(rpc).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('deduplikuje to samo zdarzenie z tego samego IP w oknie, potem znowu liczy', async () => {
    const klucz = { kluczDeduplikacji: 'test-okno-strony' };
    await zapiszMetrykeDemo('demo_page_view', 'desktop', klucz);
    await zapiszMetrykeDemo('demo_page_view', 'desktop', klucz);
    expect(rpc).toHaveBeenCalledTimes(1);

    // Okno `demo_page_view` to 30 minut.
    vi.setSystemTime(new Date('2026-12-18T10:31:00Z'));
    await zapiszMetrykeDemo('demo_page_view', 'desktop', klucz);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('różne zdarzenia z tego samego IP liczą się osobno', async () => {
    const klucz = { kluczDeduplikacji: 'test-rozne-zdarzenia' };
    await zapiszMetrykeDemo('demo_page_view', 'desktop', klucz);
    await zapiszMetrykeDemo('demo_session_started', 'desktop', klucz);
    await zapiszMetrykeDemo('demo_action_used', 'desktop', klucz);
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  it('bez klucza (brak IP) liczy każde wywołanie', async () => {
    await zapiszMetrykeDemo('demo_action_used', 'desktop', { kluczDeduplikacji: null });
    await zapiszMetrykeDemo('demo_action_used', 'desktop', {});
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('połyka błąd RPC i wyjątek klienta — nigdy nie rzuca', async () => {
    const blad = vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: { message: 'relation does not exist' } });
    await expect(
      zapiszMetrykeDemo('demo_session_started', 'mobile', { kluczDeduplikacji: 'test-blad-rpc' }),
    ).resolves.toBeUndefined();

    rpc.mockImplementationOnce(() => {
      throw new Error('brak klucza service_role');
    });
    await expect(
      zapiszMetrykeDemo('demo_session_started', 'mobile', { kluczDeduplikacji: 'test-wyjatek' }),
    ).resolves.toBeUndefined();

    expect(blad).toHaveBeenCalled();
  });

  it('awaria RPC nie blokuje kolejnych zdarzeń innych typów', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: { message: 'timeout' } });
    await zapiszMetrykeDemo('demo_page_view', 'desktop', { kluczDeduplikacji: 'test-awaria' });
    await zapiszMetrykeDemo('demo_session_started', 'desktop', { kluczDeduplikacji: 'test-awaria' });
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
