import 'server-only';
import * as Sentry from '@sentry/nextjs';
import webpush from 'web-push';
import { createAdminClient } from '@/lib/supabase/admin';
import { czyEndpointPushDozwolony } from '@/lib/push-endpoint';

/**
 * Wysyłka powiadomień systemowych (Web Push) na wszystkie urządzenia
 * użytkownika.
 *
 * Wszystko jest „best effort”: brak kluczy VAPID albo martwa subskrypcja
 * nie może wywalić akcji, która i tak zapisała już dane do bazy.
 * Subskrypcje czytamy service_role — zwykły RLS widzi tylko własne wiersze.
 */

export type PowiadomieniePush = {
  title: string;
  body: string;
  /** Ścieżka otwierana po kliknięciu powiadomienia. */
  url?: string;
  /** Ten sam tag = nowe powiadomienie zastępuje poprzednie (bez spamu). */
  tag?: string;
};

type Vapid = { publicKey: string; privateKey: string; subject: string };

function vapid(): Vapid | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return {
    publicKey,
    privateKey,
    subject: process.env.VAPID_SUBJECT?.trim() || 'mailto:kontakt@talentapp.pl',
  };
}

export function pushSkonfigurowany(): boolean {
  return vapid() !== null;
}

/**
 * Jak długo usługa push trzyma wiadomość dla wyłączonego telefonu.
 *
 * Godzina (dawniej `TTL: 3600`) wystarczała tylko wtedy, gdy kadra miała
 * telefon pod ręką. Zgłoszenie nieobecności pojawia się często wieczorem,
 * a trener odbiera je rano — 12 godzin obejmuje całą noc i poranek, a po
 * tym czasie i tak nie ma czego odhaczać (trening minął).
 */
const TTL_SEKUNDY = 12 * 60 * 60;

let vapidUstawiony = false;

function przygotujVapid(): boolean {
  const klucze = vapid();
  if (!klucze) return false;
  if (!vapidUstawiony) {
    webpush.setVapidDetails(klucze.subject, klucze.publicKey, klucze.privateKey);
    vapidUstawiony = true;
  }
  return true;
}

/**
 * Wysyła powiadomienie do wszystkich urządzeń podanych użytkowników.
 * @returns liczba urządzeń, do których udało się dostarczyć wiadomość
 */
export async function wyslijPush(
  userIds: (string | null | undefined)[],
  powiadomienie: PowiadomieniePush,
): Promise<number> {
  const unikalne = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (unikalne.length === 0) return 0;

  if (!przygotujVapid()) {
    console.info('[push] pominięto — brak NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY');
    return 0;
  }

  const admin = createAdminClient();

  const { data: subskrypcje, error } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .in('user_id', unikalne);

  if (error) {
    // Błąd bazy przy wysyłce push to cicha awaria funkcji pobocznej — nikt
    // nie zgłosi jej jako „nie działa”, bo deklaracja i tak się zapisała.
    // Dlatego trafia do Sentry, a nie tylko do logów funkcji.
    console.error('[push] nie udało się pobrać subskrypcji:', error.message);
    Sentry.captureException(new Error(`[push] odczyt subskrypcji: ${error.message}`), {
      tags: { obszar: 'push', etap: 'odczyt-subskrypcji' },
    });
    return 0;
  }
  if (!subskrypcje || subskrypcje.length === 0) return 0;

  // Druga strona białej listy (S1). Zapis pilnuje `czyEndpointPushDozwolony`
  // w `lib/powiadomienia-akcje.ts`, ale wiersze mogły trafić do bazy wcześniej
  // albo inną drogą (`app/api/push/subskrypcja`) — dlatego filtrujemy też
  // tutaj, przed wysyłką. Bez tego stary, podmieniony endpoint zamieniał
  // każdą wysyłkę w żądanie do dowolnego hosta.
  const dozwolone = subskrypcje.filter((subskrypcja) =>
    czyEndpointPushDozwolony(subskrypcja.endpoint),
  );
  const odrzucone = subskrypcje.length - dozwolone.length;
  if (odrzucone > 0) {
    console.warn(`[push] pominięto ${odrzucone} subskrypcji z niedozwolonym endpointem`);
  }
  if (dozwolone.length === 0) return 0;

  const payload = JSON.stringify({
    title: powiadomienie.title,
    body: powiadomienie.body,
    url: powiadomienie.url ?? '/',
    tag: powiadomienie.tag,
    icon: '/icons/icon-192.png',
    // `badge` to mała ikona monochromatyczna (Android przycina ją do sylwetki
    // i pokazuje w pasku stanu). Kolorowa ikona 192 px była tam tylko plamą.
    badge: '/icons/badge-72.png',
  });

  const dostarczone: number[] = [];
  const martwe: number[] = [];

  await Promise.all(
    dozwolone.map(async (subskrypcja) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subskrypcja.endpoint,
            keys: { p256dh: subskrypcja.p256dh, auth: subskrypcja.auth },
          },
          payload,
          { TTL: TTL_SEKUNDY },
        );
        dostarczone.push(subskrypcja.id as number);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // Przeglądarka unieważniła subskrypcję — sprzątamy, żeby nie
          // próbować jej w kółko przy każdym zgłoszeniu.
          martwe.push(subskrypcja.id as number);
        } else {
          console.error('[push] błąd wysyłki:', status ?? err);
          // 401/403 (zły klucz VAPID) i 413/429 (zbyt duży payload, limit
          // usługi push) to awarie konfiguracji albo usługi zewnętrznej —
          // z logów funkcji nikt ich nie odczyta, więc idą do Sentry.
          Sentry.captureException(err, {
            tags: { obszar: 'push', etap: 'wysylka' },
            extra: { statusCode: status ?? null, subskrypcjaId: subskrypcja.id },
          });
        }
      }
    }),
  );

  if (dostarczone.length > 0) {
    await admin
      .from('push_subscriptions')
      .update({ last_used_at: new Date().toISOString() })
      .in('id', dostarczone);
  }
  if (martwe.length > 0) {
    await admin.from('push_subscriptions').delete().in('id', martwe);
    console.info(`[push] usunięto ${martwe.length} nieaktywnych subskrypcji`);
  }

  return dostarczone.length;
}
