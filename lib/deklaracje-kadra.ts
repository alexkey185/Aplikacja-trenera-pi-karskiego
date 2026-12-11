// lib/deklaracje-kadra.ts
import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Usunięcie zgłoszenia RODZICA ręką kadry.
 *
 * Zgłoszenie trenera (grudzień 2026): rodzic bywa, że zgłosi nieobecność
 * „na zapas" albo po prostu się pomyli, a trener nie miał czym tego zdjąć —
 * tapnięcie w zaznaczony status zdejmowało wyłącznie JEGO wpis, więc
 * deklaracja rodzica wracała na wierzch (ostatni zapis wygrywa). Wiersz
 * zostawał zajęty na zawsze.
 *
 * Dlaczego `service_role`, a nie polityka RLS: polityki `deklaracje_obecnosci`
 * pozwalają pisać wyłącznie rodzicowi dziecka (`is_parent_of`), a kadra ma
 * tylko odczyt. Dodanie polityki DELETE dla kadry wymagałoby migracji, którą
 * trzeba wdrożyć OSOBNO i PRZED aplikacją — do tego czasu kasowanie po cichu
 * zwracałoby 0 wierszy. Zamiast tego sprawdzamy uprawnienie jawnie i tak samo
 * jak RLS:
 *   • `is_player_team_coach(zawodnik)` — właściciel drużyny albo członek
 *     z rolą `admin`/`trener` (dokładnie ta funkcja stoi w polityce SELECT),
 *   • `player_in_event_team(zawodnik, trening)` — para naprawdę do siebie
 *     należy, więc kadra drużyny A nie wyczyści wpisu przy wydarzeniu
 *     drużyny B.
 * Dopiero potem klucz serwisowy kasuje JEDEN wiersz po (trening, zawodnik).
 *
 * Zwraca `false` przy każdym problemie (brak uprawnień, brak klucza
 * serwisowego, błąd bazy) — akcja zamienia to na komunikat w UI, zamiast
 * udawać, że wpis zniknął.
 */
export async function wyczyscDeklaracjeRodzica(
  treningId: number,
  zawodnikId: number,
): Promise<boolean> {
  if (!Number.isInteger(treningId) || treningId <= 0) return false;
  if (!Number.isInteger(zawodnikId) || zawodnikId <= 0) return false;

  const supabase = await createClient();

  // 1) Czy to kadra drużyny tego zawodnika? (ta sama reguła, co w RLS)
  const { data: czyKadra, error: errKadra } = await supabase.rpc('is_player_team_coach', {
    p_zawodnik_id: zawodnikId,
  });
  if (errKadra) {
    console.error('[wyczyscDeklaracjeRodzica] is_player_team_coach:', errKadra);
    return false;
  }
  if (czyKadra !== true) return false;

  // 2) Czy zawodnik należy do drużyny TEGO wydarzenia?
  const { data: wDruzynieWydarzenia, error: errPary } = await supabase.rpc(
    'player_in_event_team',
    { p_zawodnik_id: zawodnikId, p_trening_id: treningId },
  );
  if (errPary) {
    console.error('[wyczyscDeklaracjeRodzica] player_in_event_team:', errPary);
    return false;
  }
  if (wDruzynieWydarzenia !== true) return false;

  // 3) Kasowanie idzie kluczem serwisowym — RLS kadry nie dopuszcza DELETE.
  //    Brak klucza sprawdzamy jawnie: `createAdminClient` czyta zmienne
  //    środowiskowe w locie, więc bez tego warunku błąd wyleciałby dopiero
  //    z wnętrza biblioteki, z komunikatem po angielsku i bez kontekstu.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      '[wyczyscDeklaracjeRodzica] brak NEXT_PUBLIC_SUPABASE_URL lub SUPABASE_SERVICE_ROLE_KEY — kasowanie zgłoszeń kadry nie działa',
    );
    return false;
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error('[wyczyscDeklaracjeRodzica] brak klucza serwisowego:', err);
    return false;
  }

  // Brak wiersza to nie błąd: celem jest „rodzic nie ma zgłoszenia”, a przy
  // dwóch telefonach trenerów druga osoba mogła skasować je pierwsza.
  const { error } = await admin
    .from('deklaracje_obecnosci')
    .delete()
    .eq('trening_id', treningId)
    .eq('zawodnik_id', zawodnikId);

  if (error) {
    console.error('[wyczyscDeklaracjeRodzica] delete error:', error);
    return false;
  }

  return true;
}
