'use server';

import { z } from 'zod';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { pushSkonfigurowany, wyslijPush } from '@/lib/push';

/**
 * Akcje powiadomień wywoływane z przeglądarki: zapis/usunięcie subskrypcji
 * push, powiadomienie testowe i zerowanie plakietki „nowe decyzje”.
 *
 * Subskrypcja jest zapisywana zwykłym klientem (RLS pilnuje, że wiersz
 * należy do zalogowanego użytkownika) — service_role jest potrzebny tylko
 * przy wysyłce, w `lib/push.ts`.
 */

export type WynikPowiadomien = { ok: boolean; message: string };

const subskrypcjaSchema = z.object({
  endpoint: z.string().url().max(2000),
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

  const parsed = subskrypcjaSchema.safeParse(subskrypcja);
  if (!parsed.success) {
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

/** Wysyła powiadomienie tylko do siebie — sposób na sprawdzenie konfiguracji. */
export async function wyslijPowiadomienieTestowe(): Promise<WynikPowiadomien> {
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Musisz być zalogowany.' };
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
    url: '/',
    tag: 'test',
  });

  return dostarczone > 0
    ? { ok: true, message: 'Wysłane. Sprawdź powiadomienia systemowe.' }
    : { ok: false, message: 'Nie udało się dostarczyć powiadomienia na żadne urządzenie.' };
}

/**
 * Zeruje plakietkę „nowe decyzje trenera” po wejściu w panel.
 * Najpierw UPDATE, a INSERT tylko gdy wiersza jeszcze nie ma — dzięki temu
 * nie zależymy od składni `ON CONFLICT` i polityk dla UPSERT.
 */
export async function oznaczPanelOdczytany(obszar: 'rodzic' | 'trener'): Promise<void> {
  const userId = await getAuthUserId();
  if (!userId) return;

  const kolumna = obszar === 'rodzic' ? 'rodzic_panel_at' : 'trener_panel_at';
  const teraz = new Date().toISOString();
  const supabase = await createClient();

  // Klucz kolumny jest dynamiczny, więc budujemy jawny wariant zamiast
  // obiektu z index signature — dzięki temu generowane typy z bazy pilnują,
  // że obie nazwy kolumn nadal istnieją w `panel_odczyty`.
  const znacznikOdczytu =
    kolumna === 'rodzic_panel_at'
      ? { rodzic_panel_at: teraz }
      : { trener_panel_at: teraz };

  const { data, error } = await supabase
    .from('panel_odczyty')
    .update(znacznikOdczytu)
    .eq('user_id', userId)
    .select('user_id');

  if (error) {
    console.error('[powiadomienia] znacznik odczytu:', error.message);
    return;
  }

  if (data && data.length > 0) return;

  const { error: insertError } = await supabase
    .from('panel_odczyty')
    .insert({ user_id: userId, ...znacznikOdczytu });

  // Wyścig dwóch kart przeglądarki: drugi INSERT trafi w PK i to jest OK.
  if (insertError && insertError.code !== '23505') {
    console.error('[powiadomienia] insert znacznika odczytu:', insertError.message);
  }
}
