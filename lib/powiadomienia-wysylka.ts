import 'server-only';

import * as Sentry from '@sentry/nextjs';
import { createAdminClient } from '@/lib/supabase/admin';
import { wyslijPush } from '@/lib/push';
import { tagNieobecnosci, trescNowejNieobecnosci, urlObecnosci } from '@/lib/powiadomienia-tresci';

/**
 * Rozsyłanie powiadomień: kadra dostaje push, gdy rodzic zadeklaruje
 * nieobecność dziecka.
 *
 * Funkcja działa „best effort” i nie rzuca wyjątków: deklaracja jest już
 * zapisana w bazie, więc awaria pusha nie może jej cofnąć ani pokazać
 * użytkownikowi błędu.
 *
 * E-maila tu celowo nie ma — przy kilkunastu zgłoszeniach w tygodniu
 * skrzynka trenera zamieniłaby się w szum.
 */

export type NieobecnoscDoPowiadomienia = {
  druzynaId: string;
  /** Id wydarzenia — z niego budujemy cel kliknięcia w powiadomienie. */
  treningId: number;
  /** Id zawodnika — tylko po to, żeby tag powiadomienia był unikalny. */
  zawodnikId: number;
  zawodnik: string;
  powod: string;
  dataOd: string;
  dataDo: string;
  /**
   * Kto zgłosił nieobecność. Ten użytkownik nie dostaje własnego powiadomienia:
   * gdy rodzic jest jednocześnie trenerem drużyny, push o jego własnym
   * zgłoszeniu byłby tylko szumem (wie, co kliknął).
   */
  zglaszajacyId?: string | null;
};

/** Kadra drużyny: właściciel + członkowie z rolą trenera lub admina. */
async function kadraDruzyny(druzynaId: string): Promise<string[]> {
  const admin = createAdminClient();

  const [{ data: druzyna }, { data: czlonkowie }] = await Promise.all([
    admin.from('druzyny').select('user_id').eq('id', druzynaId).maybeSingle(),
    admin
      .from('druzyna_czlonkowie')
      .select('user_id, rola')
      .eq('druzyna_id', druzynaId)
      .in('rola', ['trener', 'admin']),
  ]);

  const ids = new Set<string>();
  if (druzyna?.user_id) ids.add(druzyna.user_id as string);
  for (const czlonek of czlonkowie ?? []) {
    if (czlonek.user_id) ids.add(czlonek.user_id as string);
  }
  return [...ids];
}

export async function powiadomKadreOZgloszeniu(
  zgloszenie: NieobecnoscDoPowiadomienia,
): Promise<number> {
  try {
    const kadra = await kadraDruzyny(zgloszenie.druzynaId);
    const userIds = zgloszenie.zglaszajacyId
      ? kadra.filter((id) => id !== zgloszenie.zglaszajacyId)
      : kadra;
    if (userIds.length === 0) return 0;

    return await wyslijPush(userIds, {
      ...trescNowejNieobecnosci(zgloszenie),
      // Klik prowadzi na listę obecności tego wydarzenia, nie na pulpit:
      // trener po powiadomieniu chce od razu odhaczyć nieobecnego.
      url: urlObecnosci(zgloszenie.treningId),
      tag: tagNieobecnosci(zgloszenie.zawodnikId, zgloszenie.dataOd),
    });
  } catch (err) {
    console.error('[powiadomienia] zgłoszenie:', err);
    // Push jest funkcją poboczną deklaracji — jego awaria nie może zniknąć
    // w logach funkcji Vercela, bo nikt ich nie przegląda.
    Sentry.captureException(err, { tags: { obszar: 'powiadomienia', etap: 'zgloszenie' } });
    return 0;
  }
}
