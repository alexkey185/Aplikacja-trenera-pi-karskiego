import 'server-only';
import { createClient } from '@/lib/supabase/server';

/**
 * Minimalne zapytanie budzące połączenie z bazą w trybie warmup.
 *
 * `supabase-js` nie umie surowego `SELECT 1`, więc idziemy istniejącym,
 * najtańszym odczytem: `head: true` (bez wierszy w odpowiedzi) + `limit(1)`.
 * Zapytanie leci do Postgresa, ale nie zwraca żadnych danych osobowych ani
 * klubowych — przy braku sesji RLS zwraca pusty zbiór, a my i tak nie
 * przekazujemy wyniku dalej (strona oddaje `<div data-warmup="ok">ok</div>`).
 *
 * Błąd nie może wywalić warmupu: cron ma dostać 200, żeby nie retry-ować
 * w pętli, a przyczyna (np. brak zmiennych Supabase) trafia do logów.
 */
export async function obudzBazeWarmup(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from('druzyny').select('id', { head: true }).limit(1);
    if (error) {
      console.error('[warmup] zapytanie do bazy nie powiodło się:', error.message);
      return false;
    }
    return true;
  } catch (blad) {
    console.error('[warmup] nie udało się obudzić bazy:', blad);
    return false;
  }
}
