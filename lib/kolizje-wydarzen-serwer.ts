/**
 * Wersja serwerowa strażnika kolizji — pobiera z bazy wydarzenia drużyny
 * w dniach, których dotyczy zapis, i oddaje je czystej funkcji
 * `znajdzKolizje` z `lib/kolizje-wydarzen.ts`.
 *
 * Plik jest osobny, bo `lib/supabase/server.ts` importuje `server-only` —
 * testy jednostkowe (vitest, środowisko node) nie mogą go wciągnąć.
 */

import type { createClient } from '@/lib/supabase/server';
import {
  znajdzKolizje,
  type KolizjaWydarzenia,
  type WydarzenieDoSprawdzenia,
} from './kolizje-wydarzen';

type KlientSupabase = Awaited<ReturnType<typeof createClient>>;

export async function sprawdzKolizje(
  supabase: KlientSupabase,
  druzynaId: string,
  kandydaci: readonly WydarzenieDoSprawdzenia[],
  opcje: {
    /** Edytowane wydarzenie — nie koliduje samo ze sobą. */
    pominId?: number;
    /** Edytowana seria — jej własne terminy nie są kolizją. */
    pominCyklId?: string | null;
  } = {},
): Promise<KolizjaWydarzenia | null> {
  if (kandydaci.length === 0) return null;

  const dni = [...new Set(kandydaci.map((kandydat) => kandydat.data))];

  const { data, error } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, przeciwnik, cykl_id')
    .eq('druzyna_id', druzynaId)
    .in('data', dni)
    // Kolejność rosnąca: przy duplikatach z przeszłości komunikat wskaże to
    // wydarzenie, które w kalendarzu było pierwsze.
    .order('id');

  if (error) {
    // Awaria odczytu nie może blokować zapisu — trener straciłby możliwość
    // dodania wydarzenia z powodu problemu z bazą. Wolny duplikat jest mniejszym
    // złem niż brak zapisu, a błąd idzie do logów.
    console.error('Nie udało się sprawdzić kolizji w kalendarzu:', error.message);
    return null;
  }

  const istniejace = (data ?? []).filter((wydarzenie) => {
    if (opcje.pominId !== undefined && wydarzenie.id === opcje.pominId) return false;
    if (opcje.pominCyklId && wydarzenie.cykl_id === opcje.pominCyklId) return false;
    return true;
  });

  return znajdzKolizje(kandydaci, istniejace);
}
