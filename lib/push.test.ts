import { beforeEach, describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { captureException } from '@sentry/nextjs';
import { wyslijPush, pushSkonfigurowany } from './push';

/**
 * `lib/push.ts` dotyka trzech rzeczy, które w teście trzeba zastąpić:
 * `server-only` (rzuca poza bundlem RSC), bazy (`service_role`) i usługi push
 * (sieć). Cała logika, którą sprawdzamy, to decyzje: komu wysłać, z jakim
 * TTL, co zrobić z martwą subskrypcją i kiedy zgłosić błąd do Sentry.
 */

const stan = vi.hoisted(() => ({
  subskrypcje: [] as { id: number; endpoint: string; p256dh: string; auth: string }[],
  bladOdczytu: null as { message: string } | null,
  /** Kolumny i wartości z `.in()` — pokazują, kogo pytaliśmy i co zapisaliśmy. */
  odczyty: [] as { tabela: string; kolumna: string; wartosci: unknown[] }[],
  zaktualizowane: [] as number[],
  usuniete: [] as number[],
}));

vi.mock('server-only', () => ({}));

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (tabela: string) => ({
      select: () => ({
        in: async (kolumna: string, wartosci: unknown[]) => {
          stan.odczyty.push({ tabela, kolumna, wartosci });
          return stan.bladOdczytu
            ? { data: null, error: stan.bladOdczytu }
            : { data: stan.subskrypcje, error: null };
        },
      }),
      update: () => ({
        in: async (_kolumna: string, wartosci: number[]) => {
          stan.zaktualizowane.push(...wartosci);
          return { data: null, error: null };
        },
      }),
      delete: () => ({
        in: async (_kolumna: string, wartosci: number[]) => {
          stan.usuniete.push(...wartosci);
          return { data: null, error: null };
        },
      }),
    }),
  }),
}));

vi.mock('web-push', () => ({
  default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() },
}));

const push = vi.mocked(webpush);

/**
 * Endpoint musi przechodzić białą listę (`lib/push-endpoint.ts`) — `push.example.com`
 * nie jest usługą push, więc zostałby pominięty przed wysyłką i żaden test
 * „czy wysłano” nie miałby czego sprawdzić.
 */
const subskrypcja = (id: number) => ({
  id,
  endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
  p256dh: `p256dh-${id}`,
  auth: `auth-${id}`,
});

beforeEach(() => {
  vi.clearAllMocks();
  stan.subskrypcje = [];
  stan.bladOdczytu = null;
  stan.odczyty = [];
  stan.zaktualizowane = [];
  stan.usuniete = [];
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'testowy-klucz-publiczny');
  vi.stubEnv('VAPID_PRIVATE_KEY', 'testowy-klucz-prywatny');
  vi.stubEnv('VAPID_SUBJECT', '');
  push.sendNotification.mockResolvedValue({ statusCode: 201, body: '', headers: {} });
});

describe('pushSkonfigurowany', () => {
  it('bez pary kluczy VAPID zwraca false', () => {
    vi.stubEnv('VAPID_PRIVATE_KEY', '');
    expect(pushSkonfigurowany()).toBe(false);
  });

  it('z parą kluczy zwraca true', () => {
    expect(pushSkonfigurowany()).toBe(true);
  });
});

describe('wyslijPush', () => {
  it('bez kluczy VAPID nic nie wysyła i nie pyta bazy', async () => {
    vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', '');
    const dostarczone = await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    expect(dostarczone).toBe(0);
    expect(push.sendNotification).not.toHaveBeenCalled();
    expect(stan.odczyty).toHaveLength(0);
  });

  it('bez użytkowników kończy pracę przed jakimkolwiek zapytaniem', async () => {
    expect(await wyslijPush([], { title: 'T', body: 'B' })).toBe(0);
    expect(await wyslijPush([null, undefined], { title: 'T', body: 'B' })).toBe(0);
    expect(stan.odczyty).toHaveLength(0);
  });

  it('pyta bazę raz i tylko o unikalnych użytkowników', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    await wyslijPush(['user-1', 'user-1', 'user-2', null], { title: 'T', body: 'B' });

    expect(stan.odczyty).toHaveLength(1);
    expect(stan.odczyty[0].wartosci).toEqual(['user-1', 'user-2']);
  });

  it('wysyła na każde urządzenie i zwraca liczbę dostarczonych', async () => {
    stan.subskrypcje = [subskrypcja(1), subskrypcja(2)];
    const dostarczone = await wyslijPush(['user-1'], {
      title: 'Nieobecność zgłoszona',
      body: 'Jan Barański · 12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.',
      url: '/kalendarz/42/obecnosc',
      tag: 'nieobecnosc-7-2026-12-12',
    });

    expect(dostarczone).toBe(2);
    expect(push.sendNotification).toHaveBeenCalledTimes(2);
  });

  it('pomija subskrypcje spoza białej listy i nie usuwa ich z bazy', async () => {
    stan.subskrypcje = [
      { ...subskrypcja(1), endpoint: 'https://evil.example.com/fcm/send/1' },
      subskrypcja(2),
    ];
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const dostarczone = await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    // Obcy endpoint to nie „martwe urządzenie” (404/410) — nie kasujemy go,
    // bo wiersz mógł paść ofiarą podmiany, a nie wygaśnięcia zgody.
    expect(dostarczone).toBe(1);
    expect(stan.usuniete).toHaveLength(0);
    expect(push.sendNotification).toHaveBeenCalledTimes(1);
    expect(push.sendNotification.mock.calls[0][0]).toMatchObject({
      endpoint: 'https://fcm.googleapis.com/fcm/send/2',
    });
  });

  it('same niedozwolone endpointy kończą pracę bez wysyłki', async () => {
    stan.subskrypcje = [
      { ...subskrypcja(1), endpoint: 'https://evil.example.com/1' },
      { ...subskrypcja(2), endpoint: 'http://fcm.googleapis.com/fcm/send/2' },
    ];
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(await wyslijPush(['user-1'], { title: 'T', body: 'B' })).toBe(0);
    expect(push.sendNotification).not.toHaveBeenCalled();
    expect(stan.zaktualizowane).toHaveLength(0);
    expect(stan.usuniete).toHaveLength(0);
  });

  it('payload niesie cel kliknięcia, tag i ikony', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    await wyslijPush(['user-1'], {
      title: 'Nieobecność zgłoszona',
      body: 'Jan Barański · 12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.',
      url: '/kalendarz/42/obecnosc',
      tag: 'nieobecnosc-7-2026-12-12',
    });

    const [, payload] = push.sendNotification.mock.calls[0];
    expect(JSON.parse(String(payload))).toEqual({
      title: 'Nieobecność zgłoszona',
      body: 'Jan Barański · 12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.',
      url: '/kalendarz/42/obecnosc',
      tag: 'nieobecnosc-7-2026-12-12',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
    });
  });

  it('trzyma wiadomość 12 godzin — trener odbiera ją dopiero rano', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    const [, , opcje] = push.sendNotification.mock.calls[0];
    expect(opcje).toMatchObject({ TTL: 43200 });
  });

  it('domyślnie prowadzi na pulpit, gdy nie podano adresu', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    const [, payload] = push.sendNotification.mock.calls[0];
    expect(JSON.parse(String(payload)).url).toBe('/');
  });

  it('404/410 usuwa martwą subskrypcję i nie liczy jej jako dostarczonej', async () => {
    stan.subskrypcje = [subskrypcja(1), subskrypcja(2)];
    push.sendNotification
      .mockResolvedValueOnce({ statusCode: 201, body: '', headers: {} })
      .mockRejectedValueOnce(Object.assign(new Error('Gone'), { statusCode: 410 }));

    const dostarczone = await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    expect(dostarczone).toBe(1);
    expect(stan.usuniete).toEqual([2]);
    expect(stan.zaktualizowane).toEqual([1]);
    // Martwa subskrypcja to normalne życie, nie awaria — bez alarmu w Sentry.
    expect(captureException).not.toHaveBeenCalled();
  });

  it('inny błąd zostawia subskrypcję i trafia do Sentry', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    push.sendNotification.mockRejectedValueOnce(
      Object.assign(new Error('Unauthorized'), { statusCode: 401 }),
    );

    const dostarczone = await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    expect(dostarczone).toBe(0);
    expect(stan.usuniete).toHaveLength(0);
    expect(captureException).toHaveBeenCalledTimes(1);
  });

  it('błąd odczytu subskrypcji kończy się zerem, ale nie po cichu', async () => {
    stan.bladOdczytu = { message: 'permission denied' };

    const dostarczone = await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    expect(dostarczone).toBe(0);
    expect(push.sendNotification).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledTimes(1);
  });

  it('nie aktualizuje `last_used_at`, gdy nic nie dotarło', async () => {
    stan.subskrypcje = [subskrypcja(1)];
    push.sendNotification.mockRejectedValueOnce(
      Object.assign(new Error('server error'), { statusCode: 500 }),
    );

    await wyslijPush(['user-1'], { title: 'T', body: 'B' });

    expect(stan.zaktualizowane).toHaveLength(0);
  });
});
