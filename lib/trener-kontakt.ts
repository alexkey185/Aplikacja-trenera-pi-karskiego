import 'server-only';

import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * E-mail trenera/kierownika drużyny — „kontakt do trenera” na karcie dziecka.
 *
 * Dlaczego `service_role`, a nie zwykły klient: polityka RLS na
 * `druzyna_czlonkowie` wpuszcza użytkownika wyłącznie do **własnego** wiersza
 * (`user_id = auth.uid() OR team_role_is_manager(...)`). Rodzic nie ma więc
 * jak odczytać adresu trenera swojej drużyny. Tutaj wolno obejść RLS, bo:
 *   • funkcja jest wołana tylko z karty dziecka, po sprawdzeniu własności
 *     dziecka przez `getDzieckoSzczegoly` (zapytanie pod RLS rodzica),
 *   • zwraca jeden adres członka kadry tej konkretnej drużyny, nic więcej,
 *   • w bazie nie ma kolumny z telefonem trenera, więc e-mail jest jedynym
 *     kontaktem, jaki da się pokazać.
 *
 * Brak klucza service-role albo błąd zapytania nie może wywalić karty
 * dziecka — wtedy po prostu nie pokazujemy sekcji kontaktu.
 */
export const getKontaktTrenera = cache(async (druzynaId: string): Promise<string | null> => {
  try {
    const admin = createAdminClient();

    // 1. Członek kadry z zapisanym adresem (kierownik przed trenerem — `rola`
    //    sortuje się alfabetycznie, a 'admin' < 'trener').
    const { data: kadra, error: bladKadry } = await admin
      .from('druzyna_czlonkowie')
      .select('email, rola')
      .eq('druzyna_id', druzynaId)
      .in('rola', ['admin', 'trener'])
      .not('email', 'is', null)
      .order('rola', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (bladKadry) {
      console.error('[rodzic] kontakt trenera:', bladKadry.message);
    }

    const zKadry = kadra?.email?.trim();
    if (zKadry) return zKadry;

    // 2. Właściciel drużyny — zakładający drużynę nie ma wiersza w
    //    `druzyna_czlonkowie`, więc bez tego kroku trener prowadzący drużynę
    //    sam (najczęstszy przypadek) byłby dla rodzica „nie do znalezienia”.
    const { data: druzyna, error: bladDruzyny } = await admin
      .from('druzyny')
      .select('user_id')
      .eq('id', druzynaId)
      .maybeSingle();

    if (bladDruzyny || !druzyna?.user_id) return null;

    const { data: wlasciciel, error: bladWlasciciela } = await admin.auth.admin.getUserById(
      druzyna.user_id,
    );
    if (bladWlasciciela) return null;

    return wlasciciel.user?.email?.trim() || null;
  } catch (err) {
    console.error('[rodzic] kontakt trenera — wyjątek:', err);
    return null;
  }
});
