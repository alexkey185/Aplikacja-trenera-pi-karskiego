import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';
import { wyslijPrzypomnienia } from '@/lib/przypomnienia';

/**
 * Kontrakt zabezpieczeń crona `/api/cron/przypomnienia`.
 *
 * Vercel woła ten adres z `Authorization: Bearer <CRON_SECRET>`. Testy
 * pilnują trzech rzeczy, których nie widać w teście logiki wysyłki:
 *  503 gdy sekretu nie ma w środowisku (konfiguracja, nie atak),
 *  401 gdy nagłówek jest pusty albo zły,
 *  200 z metrykami (bez danych osobowych) i `Cache-Control: no-store`.
 */

vi.mock('@/lib/przypomnienia', () => ({ wyslijPrzypomnienia: vi.fn() }));

const wyslij = vi.mocked(wyslijPrzypomnienia);
const SEKRET = 'sekret-crona-123';

function zadanie(naglowek?: string): Request {
  return new Request('https://www.talentapp.pl/api/cron/przypomnienia', {
    method: 'GET',
    headers: naglowek ? { authorization: naglowek } : undefined,
  });
}

const starySekret = process.env.CRON_SECRET;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = SEKRET;
  wyslij.mockResolvedValue({ wydarzenia: 3, odbiorcy: 7 });
});

afterEach(() => {
  if (starySekret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = starySekret;
});

describe('GET /api/cron/przypomnienia', () => {
  it('503, gdy CRON_SECRET nie jest ustawiony', async () => {
    delete process.env.CRON_SECRET;

    const odpowiedz = await GET(zadanie(`Bearer ${SEKRET}`));

    expect(odpowiedz.status).toBe(503);
    expect(wyslij).not.toHaveBeenCalled();
  });

  it('401 bez nagłówka Authorization', async () => {
    const odpowiedz = await GET(zadanie());

    expect(odpowiedz.status).toBe(401);
    expect(wyslij).not.toHaveBeenCalled();
  });

  it('401 przy złym sekrecie (także o innej długości)', async () => {
    expect((await GET(zadanie('Bearer zly-sekret'))).status).toBe(401);
    expect((await GET(zadanie('Bearer x'))).status).toBe(401);
    expect((await GET(zadanie(SEKRET))).status).toBe(401);
    expect(wyslij).not.toHaveBeenCalled();
  });

  it('200 z metrykami po poprawnym sekrecie', async () => {
    const odpowiedz = await GET(zadanie(`Bearer ${SEKRET}`));

    expect(odpowiedz.status).toBe(200);
    expect(odpowiedz.headers.get('cache-control')).toContain('no-store');
    expect(await odpowiedz.json()).toEqual({ success: true, wydarzenia: 3, odbiorcy: 7 });
    expect(wyslij).toHaveBeenCalledTimes(1);
  });

  it('500, gdy logika wysyłki rzuci (baza nie oddała wydarzeń)', async () => {
    wyslij.mockRejectedValue(new Error('baza padła'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const odpowiedz = await GET(zadanie(`Bearer ${SEKRET}`));
      expect(odpowiedz.status).toBe(500);
      expect(odpowiedz.headers.get('cache-control')).toContain('no-store');
    } finally {
      log.mockRestore();
    }
  });

  it('metryki nie zawierają danych osobowych', async () => {
    const odpowiedz = await GET(zadanie(`Bearer ${SEKRET}`));
    const cialo = (await odpowiedz.json()) as Record<string, unknown>;

    expect(Object.keys(cialo).sort()).toEqual(['odbiorcy', 'success', 'wydarzenia']);
  });
});
