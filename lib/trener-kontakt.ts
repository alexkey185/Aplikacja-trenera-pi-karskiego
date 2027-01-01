import 'server-only';

import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizujNumer } from '@/lib/whatsapp';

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

/** Jedna osoba kadry widziana przez rodzica („Trener” albo „Kierownik”). */
export type KontaktOsoby = {
  rola: 'trener' | 'kierownik';
  email: string | null;
  /**
   * Numer widoczny dla rodzica WYŁĄCZNIE przy zgodzie
   * (`pokazuj_telefon_rodzicow === true` w metadanych konta). Domyślnie zgody
   * nie ma — nikt nie ujawnia numeru bez świadomej decyzji.
   */
  telefon: string | null;
};

/**
 * Kontakt do kadry drużyny z podziałem na role: **Trener** (sprawy bieżące)
 * i **Kierownik** (formalności). Numer telefonu pochodzi z metadanych konta
 * (`telefon_kontaktowy` + `pokazuj_telefon_rodzicow`) i jest pokazywany tylko
 * przy włączonej zgodzie. Brak danych = `null`, nigdy wyjątek.
 */
export const getKontaktKadry = cache(async (druzynaId: string): Promise<KontaktOsoby[]> => {
  try {
    const admin = createAdminClient();

    const { data: czlonkowie, error } = await admin
      .from('druzyna_czlonkowie')
      .select('user_id, email, rola')
      .eq('druzyna_id', druzynaId)
      .in('rola', ['admin', 'trener'])
      .order('rola', { ascending: true });

    if (error) console.error('[rodzic] kontakt kadry:', error.message);

    const osoby: { userId: string; email: string | null; rola: 'trener' | 'kierownik' }[] = [];
    const widziani = new Set<string>();

    for (const czlonek of czlonkowie ?? []) {
      if (!czlonek.user_id || widziani.has(czlonek.user_id)) continue;
      widziani.add(czlonek.user_id);
      osoby.push({
        userId: czlonek.user_id,
        email: czlonek.email?.trim() || null,
        rola: czlonek.rola === 'admin' ? 'kierownik' : 'trener',
      });
    }

    // Właściciel drużyny nie ma wiersza w `druzyna_czlonkowie` — dokładamy go
    // jako kierownika, tak jak przy `getKontaktTrenera()`.
    const { data: druzyna } = await admin
      .from('druzyny')
      .select('user_id')
      .eq('id', druzynaId)
      .maybeSingle();

    if (druzyna?.user_id && !widziani.has(druzyna.user_id)) {
      osoby.unshift({ userId: druzyna.user_id, email: null, rola: 'kierownik' });
    }

    const wynik: KontaktOsoby[] = [];
    for (const osoba of osoby) {
      const { data: konto, error: bladKonta } = await admin.auth.admin.getUserById(osoba.userId);
      if (bladKonta) continue;
      const metadane = (konto.user?.user_metadata ?? {}) as {
        telefon_kontaktowy?: unknown;
        pokazuj_telefon_rodzicow?: unknown;
      };
      const zgoda = metadane.pokazuj_telefon_rodzicow === true;
      const numer = zgoda && typeof metadane.telefon_kontaktowy === 'string'
        ? normalizujNumer(metadane.telefon_kontaktowy)
        : null;

      const email = osoba.email ?? konto.user?.email?.trim() ?? null;
      if (!email && !numer) continue;
      wynik.push({ rola: osoba.rola, email, telefon: numer });
    }

    return wynik;
  } catch (err) {
    console.error('[rodzic] kontakt kadry — wyjątek:', err);
    return [];
  }
});
