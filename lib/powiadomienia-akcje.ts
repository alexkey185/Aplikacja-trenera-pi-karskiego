'use server';

import { z } from 'zod';
import { getAuthUser, getAuthUserId } from '@/lib/auth';
import { czyKontoDemo } from '@/lib/demo-guard';
import { isParentOnly } from '@/lib/druzyny';
import { czyEndpointPushDozwolony } from '@/lib/push-endpoint';
import { enforceRateLimit } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { pushSkonfigurowany, wyslijPush } from '@/lib/push';
import { urlTestowegoPusha } from '@/lib/powiadomienia-tresci';

/**
 * Akcje powiadomień wywoływane z przeglądarki: zapis/usunięcie subskrypcji
 * push i powiadomienie testowe.
 *
 * Subskrypcja jest zapisywana zwykłym klientem (RLS pilnuje, że wiersz
 * należy do zalogowanego użytkownika) — service_role jest potrzebny tylko
 * przy wysyłce, w `lib/push.ts`.
 *
 * Akcje nie sprawdzają roli: od etapu 1 Web Pusha dla rodzica (2026-12-25)
 * subskrypcję może zapisać także konto, które jest wyłącznie rodzicem —
 * polityki `push_subscriptions_*_own` wiążą wiersz z `auth.uid()`, więc
 * rodzic zapisuje wyłącznie swoją subskrypcję. Jedyna blokada to konto demo
 * (`kontoDemo()`), bo jest wspólne dla wszystkich odwiedzających.
 */

export type WynikPowiadomien = { ok: boolean; message: string };

const KOMUNIKAT_DEMO =
  'Konto demo jest wspólne — powiadomienia push włączysz na własnym koncie.';

/**
 * Czy akcję wykonuje konto demo.
 *
 * Demo loguje każdego odwiedzającego na ten sam `user_id` (`lib/demo.ts`), więc
 * subskrypcja zapisana na koncie demo zbierałaby powiadomienia o zgłoszeniach
 * innych osób — na prywatnym telefonie. Dlatego push jest dla demo wyłączony,
 * mimo że RLS poprawnie przypisałby wiersz do „właściciela”.
 *
 * Rozpoznanie konta jest wspólne (`lib/demo-guard.ts`) — ta sama definicja
 * pilnuje zaproszeń i logo w panelu trenera.
 */
async function kontoDemo(): Promise<boolean> {
  return czyKontoDemo(await getAuthUser());
}

const subskrypcjaSchema = z.object({
  // Biała lista hostów (S1): `endpoint` jest wywoływany przez serwer przy
  // każdej wysyłce, więc subskrypcja z obcym adresem zamieniłaby push
  // w żądanie do dowolnego hosta z naszej infrastruktury.
  endpoint: z
    .string()
    .url()
    .max(2000)
    .refine(czyEndpointPushDozwolony, {
      message: 'Nieobsługiwana usługa powiadomień push.',
    }),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
  }),
});

export async function zapiszSubskrypcje(
  subskrypcja: unknown,
  userAgent?: string,
): Promise<WynikPowiadomien> {
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Musisz być zalogowany.' };
  if (await kontoDemo()) return { ok: false, message: KOMUNIKAT_DEMO };

  const parsed = subskrypcjaSchema.safeParse(subskrypcja);
  if (!parsed.success) {
    // Komunikat mówi prawdę o przyczynie: „nieprawidłowa subskrypcja” przy
    // poprawnym JSON-ie z obcym hostem wysyłałaby użytkownika w slepą uliczkę
    // (odświeżanie zgody nic nie da, jeśli przeglądarka używa usługi, której
    // nie znamy).
    const endpoint = (subskrypcja as { endpoint?: unknown } | null)?.endpoint;
    if (typeof endpoint === 'string' && !czyEndpointPushDozwolony(endpoint)) {
      return {
        ok: false,
        message:
          'Ta przeglądarka korzysta z nieobsługiwanej usługi powiadomień. Spróbuj w Chrome, Firefoxie lub Safari.',
      };
    }
    return { ok: false, message: 'Przeglądarka przysłała nieprawidłową subskrypcję.' };
  }

  try {
    await enforceRateLimit(`user:${userId}`, 'pushSubskrypcja', 20, 3600);
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }

  const supabase = await createClient();
  const { endpoint, keys } = parsed.data;

  // `endpoint` jest unikalny globalnie (URL usługi push przeglądarki), więc
  // najpierw usuwamy własny wiersz dla tego urządzenia, a potem wstawiamy
  // świeży. Świadomie bez UPSERT-u: mniej zależności od składni ON CONFLICT
  // i czytelniejszy błąd, gdy to urządzenie ma już zgodę na innym koncie.
  const { error: deleteError } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', endpoint);

  if (deleteError) {
    console.error('[push] czyszczenie subskrypcji:', deleteError.message);
  }

  const { error } = await supabase.from('push_subscriptions').insert({
    user_id: userId,
    endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    user_agent: userAgent?.slice(0, 300) ?? null,
  });

  if (error) {
    if (error.code === '23505') {
      return {
        ok: false,
        message:
          'To urządzenie ma już włączone powiadomienia dla innego konta. Wyłącz je tam albo użyj innej przeglądarki.',
      };
    }
    console.error('[push] zapis subskrypcji:', error.message);
    return { ok: false, message: 'Nie udało się zapisać zgody na powiadomienia.' };
  }

  return { ok: true, message: 'Powiadomienia włączone na tym urządzeniu.' };
}

export async function usunSubskrypcje(endpoint: string): Promise<WynikPowiadomien> {
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Musisz być zalogowany.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', endpoint);

  if (error) {
    console.error('[push] usuwanie subskrypcji:', error.message);
    return { ok: false, message: 'Nie udało się wyłączyć powiadomień.' };
  }

  return { ok: true, message: 'Powiadomienia wyłączone na tym urządzeniu.' };
}

/**
 * Dokąd ma prowadzić kliknięcie testowego powiadomienia.
 *
 * Rodzic bez kadry nie ma pulpitu trenera, więc `/` przekierowywałoby go do
 * `/rodzic` dopiero po pełnym wejściu — lepiej celować od razu w jego panel
 * (`urlTestowegoPusha`). Rola jest tylko dodatkiem do treści: gdy `getDruzyny()`
 * padnie (baza, brak sesji w widoku), zostajemy przy `/`, bo nieudany test pusha
 * nie może wywalić akcji.
 */
async function celTestowegoPusha(): Promise<string> {
  try {
    return urlTestowegoPusha(await isParentOnly());
  } catch (err) {
    console.warn('[push] nie udało się ustalić roli dla testowego powiadomienia:', err);
    return urlTestowegoPusha(false);
  }
}

/** Wysyła powiadomienie tylko do siebie — sposób na sprawdzenie konfiguracji. */
export async function wyslijPowiadomienieTestowe(): Promise<WynikPowiadomien> {
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Musisz być zalogowany.' };
  if (await kontoDemo()) return { ok: false, message: KOMUNIKAT_DEMO };
  if (!pushSkonfigurowany()) {
    return { ok: false, message: 'Serwer nie ma kluczy VAPID — powiadomienia są wyłączone.' };
  }

  try {
    await enforceRateLimit(`user:${userId}`, 'pushTest', 5, 3600);
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }

  const dostarczone = await wyslijPush([userId], {
    title: 'Test powiadomień',
    body: 'Jeśli to widzisz, powiadomienia działają poprawnie.',
    url: await celTestowegoPusha(),
    tag: 'test',
  });

  return dostarczone > 0
    ? { ok: true, message: 'Wysłane. Sprawdź powiadomienia systemowe.' }
    : { ok: false, message: 'Nie udało się dostarczyć powiadomienia na żadne urządzenie.' };
}
