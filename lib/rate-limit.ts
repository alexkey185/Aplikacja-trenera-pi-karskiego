import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Zachowanie limitera, gdy sam limiter zawiedzie (RPC zwróci błąd albo rzuci).
 *
 * `fail-closed` jest domyślne, bo limiter stoi na akcjach, które wysyłają maile
 * i push do rodziców (zaproszenia) albo zapisują dane. „Przepuść wszystko,
 * gdy baza nie odpowiada” zamienia chwilową awarię w otwarte drzwi: w tym oknie
 * da się wysłać dowolną liczbę zaproszeń bez żadnego limitu.
 *
 * `fail-open` zostaje dla odczytów i miejsc, w których zablokowanie użytkownika
 * byłoby gorsze niż brak ochrony.
 */
export type TrybAwarii = 'fail-open' | 'fail-closed';

type RateLimitResult =
  | { allowed: true; count: number; max: number }
  | { allowed: false; count: number; max: number; retryAfter: number; awaria?: boolean };

/** Wynik, gdy nie udało się zapytać limitera — zależny od trybu. */
function poAwarii(tryb: TrybAwarii, max: number, windowSeconds: number): RateLimitResult {
  if (tryb === 'fail-open') return { allowed: true, count: 0, max };
  return { allowed: false, count: 0, max, retryAfter: windowSeconds, awaria: true };
}

/**
 * Sprawdza rate limit dla danego identyfikatora i akcji.
 *
 * @param identifier - np. `user:${userId}` albo `ip:1.2.3.4`
 * @param action - nazwa akcji np. 'dodajTrening'
 * @param max - maksymalna liczba w oknie
 * @param windowSeconds - rozmiar okna w sekundach
 * @param trybAwarii - co zrobić, gdy limiter nie odpowiada (domyślnie blokujemy)
 */
/**
 * Limiter chodzi na `service_role` (S3).
 *
 * `check_rate_limit` liczy wpisy w tabeli, której klient nie powinien widzieć:
 * przy sesji użytkownika licznik był dostępny dla każdego, kto ma `anon key`
 * (klucz jest publiczny), a jego poprawne działanie zależało od uprawnień
 * roli `authenticated` nadanych w migracji. Dodatkowo `loginAsDemo` woła
 * limiter PRZED zalogowaniem, więc klient bez sesji nie miał czego liczyć —
 * licznik dzielił się na „zalogowanych” i „IP”, zależnie od trasy.
 *
 * Tutaj nie ma danych użytkownika: przychodzi sam `identifier` i nazwa akcji.
 * Klucz serwisowy nie wycieka do przeglądarki (moduł jest `server-only`).
 * Rewokacja `EXECUTE` dla `anon`/`authenticated` (żeby nikt nie mógł sam
 * dopisywać sobie wpisów przez PostgREST) to osobna migracja — celowo poza tą
 * zmianą, bo porządek wdrożenia: najpierw kod na service_role, potem REVOKE.
 */
export async function checkRateLimit(
  identifier: string,
  action: string,
  max: number,
  windowSeconds: number,
  trybAwarii: TrybAwarii = 'fail-closed'
): Promise<RateLimitResult> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('check_rate_limit', {
      p_identifier: identifier,
      p_action: action,
      p_max: max,
      p_window_seconds: windowSeconds,
    });

    if (error || !data) {
      console.error('Rate limit RPC error:', error);
      return poAwarii(trybAwarii, max, windowSeconds);
    }

    const result = data as {
      allowed: boolean;
      count: number;
      max: number;
      retry_after?: number;
    };

    if (!result.allowed) {
      return {
        allowed: false,
        count: result.count,
        max: result.max,
        retryAfter: result.retry_after ?? windowSeconds,
      };
    }

    return { allowed: true, count: result.count, max: result.max };
  } catch (err) {
    console.error('Rate limit exception:', err);
    return poAwarii(trybAwarii, max, windowSeconds);
  }
}

/**
 * Wygodny wrapper: sprawdza rate limit i rzuca błąd jeśli przekroczony.
 * Używać w server actions:
 *
 *   await enforceRateLimit(`user:${user.id}`, 'dodajTrening', 60, 3600);
 */
export async function enforceRateLimit(
  identifier: string,
  action: string,
  max: number,
  windowSeconds: number,
  trybAwarii: TrybAwarii = 'fail-closed'
): Promise<void> {
  const result = await checkRateLimit(identifier, action, max, windowSeconds, trybAwarii);
  if (!result.allowed) {
    // Awaria limitera to nie to samo, co przekroczenie limitu — komunikat musi
    // mówić prawdę, inaczej trener czeka „za dużo operacji”, choć o niego tu nie chodzi.
    if (result.awaria) {
      throw new Error(
        'Nie udało się sprawdzić limitu operacji. Spróbuj ponownie za chwilę.'
      );
    }
    const minuty = Math.ceil(result.retryAfter / 60);
    const jednostka = minuty === 1 ? 'minutę' : minuty < 5 ? 'minuty' : 'minut';
    throw new Error(
      `Za dużo operacji. Spróbuj ponownie za ${minuty} ${jednostka}.`
    );
  }
}
