import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { policzWyswietlenia, type LicznikWyswietlen, type Ogloszenie } from '@/lib/ogloszenia';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';

/**
 * Liczniki pod aktywnymi ogłoszeniami u kadry (`Wyświetlone: X / Y rodziców`).
 *
 * Skąd dane bez zmian w bazie:
 *  - `Y` = rodzice drużyny — ta sama, kanoniczna lista odbiorców co przy pushu
 *    (`rodziceDruzyny()`, opiekunowie zawodników drużyny, bez duplikatów),
 *  - `X` = rodzice z tej listy, którzy otworzyli panel rodzica **po publikacji**
 *    ogłoszenia (`panel_odczyty.rodzic_panel_at` ≥ `created_at`).
 *
 * To nie jest rejestr „kto kliknął w ogłoszenie” — takiej tabeli nie ma
 * (patrz raport: brakująca tabela odczytów ogłoszeń). Jest to najbliższa
 * prawdziwa miara bez migracji i bez budowania czatu.
 *
 * Odczyt idzie klientem `service_role`, bo `panel_odczyty` i
 * `zawodnik_opiekunowie` mają RLS „tylko własne wiersze”. Błąd któregokolwiek
 * kroku nie może wywalić pulpitu — wtedy po prostu nie pokazujemy licznika.
 */
export async function licznikiWyswietlen(
  lista: readonly Pick<Ogloszenie, 'id' | 'druzynaId' | 'createdAt'>[],
): Promise<Record<string, LicznikWyswietlen>> {
  const wynik: Record<string, LicznikWyswietlen> = {};
  if (lista.length === 0) return wynik;

  try {
    const druzyny = [...new Set(lista.map((ogloszenie) => ogloszenie.druzynaId))];
    const pary = await Promise.all(
      druzyny.map(async (druzynaId) => [druzynaId, await rodziceDruzyny(druzynaId)] as const),
    );
    const rodziceWgDruzyny = new Map<string, string[]>(pary);

    const wszyscyRodzice = [...new Set(pary.flatMap(([, rodzice]) => rodzice))];
    const odczyty = new Map<string, string | null>();

    if (wszyscyRodzice.length > 0) {
      const admin = createAdminClient();
      const { data, error } = await admin
        .from('panel_odczyty')
        .select('user_id, rodzic_panel_at')
        .in('user_id', wszyscyRodzice);

      if (error) {
        console.error('[ogloszenia] panel_odczyty:', error.message);
      }
      for (const wiersz of data ?? []) {
        odczyty.set(wiersz.user_id, wiersz.rodzic_panel_at ?? null);
      }
    }

    for (const ogloszenie of lista) {
      wynik[ogloszenie.id] = policzWyswietlenia({
        rodzice: rodziceWgDruzyny.get(ogloszenie.druzynaId) ?? [],
        odczyty,
        createdAt: ogloszenie.createdAt,
      });
    }
  } catch (err) {
    console.error('[ogloszenia] liczniki wyświetleń:', err);
  }

  return wynik;
}
