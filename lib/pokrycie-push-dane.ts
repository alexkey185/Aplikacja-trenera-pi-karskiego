import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import type { PokryciePush } from '@/lib/pokrycie-push';

/**
 * Odczyt liczb do kafla `PokryciePush` na `/kadra`.
 *
 * Klient `service_role`, bo polityki `push_subscriptions_*_own` puszczają
 * użytkownika wyłącznie do jego własnych wierszy — trener nie zobaczyłby
 * subskrypcji rodziców swojej drużyny. Czytamy przy tym tylko `user_id`
 * (nigdy `endpoint` ani kluczy), więc z bazy nie wychodzi nic, co dałoby się
 * użyć do wysłania powiadomienia.
 *
 * Funkcja „best effort”: brak `SUPABASE_SERVICE_ROLE_KEY` albo błąd bazy
 * zwraca `null` i kafel po prostu się nie pokazuje. Kafel jest podpowiedzią,
 * nie danymi operacyjnymi — nie może wywalić całej kadry.
 */
export async function pobierzPokryciePush(druzynaId: string): Promise<PokryciePush | null> {
  try {
    const admin = createAdminClient();

    const { data: zawodnicy, error: zawodnicyError } = await admin
      .from('zawodnicy')
      .select('id')
      .eq('druzyna_id', druzynaId);

    if (zawodnicyError) {
      console.warn('[pokrycie-push] zawodnicy drużyny:', zawodnicyError.message);
      return null;
    }

    const zawodnikIds = (zawodnicy ?? [])
      .map((zawodnik) => zawodnik.id)
      .filter((id): id is number => typeof id === 'number');
    if (zawodnikIds.length === 0) return { rodzicow: 0, zPowiadomieniami: 0 };

    const { data: opiekunowie, error: opiekunowieError } = await admin
      .from('zawodnik_opiekunowie')
      .select('user_id')
      .in('zawodnik_id', zawodnikIds);

    if (opiekunowieError) {
      console.warn('[pokrycie-push] opiekunowie drużyny:', opiekunowieError.message);
      return null;
    }

    // Rodzeństwo w jednej drużynie to dwa wiersze z tym samym `user_id` —
    // liczymy ludzi, nie powiązania.
    const rodzice = new Set<string>();
    for (const opiekun of opiekunowie ?? []) {
      const id = opiekun.user_id as string | null;
      if (id) rodzice.add(id);
    }
    if (rodzice.size === 0) return { rodzicow: 0, zPowiadomieniami: 0 };

    const { data: subskrypcje, error: subskrypcjeError } = await admin
      .from('push_subscriptions')
      .select('user_id')
      .in('user_id', [...rodzice]);

    if (subskrypcjeError) {
      console.warn('[pokrycie-push] subskrypcje push:', subskrypcjeError.message);
      return null;
    }

    const zPush = new Set<string>();
    for (const subskrypcja of subskrypcje ?? []) {
      const id = subskrypcja.user_id as string | null;
      if (id) zPush.add(id);
    }

    return { rodzicow: rodzice.size, zPowiadomieniami: zPush.size };
  } catch (err) {
    console.warn('[pokrycie-push] odczyt:', err);
    return null;
  }
}
