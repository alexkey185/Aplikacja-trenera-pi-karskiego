'use server';

import { revalidatePath } from 'next/cache';

import type { Json } from '@/lib/supabase/database.types';
import { createClient } from '@/lib/supabase/server';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { obiektDodajSchema, obiektSchema } from '@/lib/schemas';
import {
  KOMUNIKAT_DUPLIKATU_OBIEKTU,
  podsumujDodawanieObiektu,
} from '@/lib/obiekty';
import {
  pobierzObiektPoId,
  skasujObiekt,
  wstawObiekt,
  zapiszObiekt,
  type ObiektDoZapisu,
} from '@/lib/obiekty-dane';

export type WynikObiektu = { ok: true; message: string } | { error: string };
export type WynikDodaniaObiektow =
  | { ok: true; message: string; dodano: number; pominieto: number }
  | { error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Unikalny indeks `(druzyna_id, lower(trim(nazwa)))` zwraca 23505. */
function komunikatZapisu(blad: { code?: string; message?: string } | null): string {
  if (blad?.code === '23505') return KOMUNIKAT_DUPLIKATU_OBIEKTU;
  return getErrorMessage(blad);
}

/** Pola obiektu z formularza — bez `czy_domowy`, które jest przełącznikiem. */
function doZapisu(dane: {
  nazwa: string;
  adres?: string | null;
  maps_url?: string | null;
  notatki?: string | null;
  czy_domowy?: boolean;
}): ObiektDoZapisu {
  return {
    nazwa: dane.nazwa,
    adres: dane.adres ?? null,
    maps_url: dane.maps_url ?? null,
    notatki: dane.notatki ?? null,
    czy_domowy: dane.czy_domowy ?? false,
  };
}

/**
 * Wpis do dziennika zmian (`audit_log`) z `druzyna_id` w `details` — po tym
 * kluczu filtruje RPC `get_club_audit_log`, więc bez niego zdarzenie nie
 * pojawiłoby się w zakładce „Dziennik zmian”.
 */
async function zapiszAudyt(action: string, entityId: string, details: Record<string, Json>) {
  try {
    const supabase = await createClient();
    await supabase.rpc('log_audit', {
      p_action: action,
      p_entity_type: 'obiekt',
      p_entity_id: entityId,
      p_details: details,
    });
  } catch (blad) {
    // Dziennik zmian nie może blokować operacji, która się już udała.
    console.error('[obiekty] log_audit:', blad);
  }
}

/**
 * Wspólny strażnik zapisu obiektów: rola `admin` (właściciel drużyny albo
 * zaproszony kierownik) + limit 30 zapisów na godzinę na użytkownika.
 *
 * `requireTeamRole` przy nieodpowiedniej roli robi `redirect`, więc trener
 * i rodzic nie mają tu żadnego wejścia — RLS (`team_role_is_manager`) jest
 * drugą linią obrony.
 */
async function sprawdzDostep(druzynaId: string, akcja: string) {
  await requireTeamRole(druzynaId, ['admin']);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, blad: 'Musisz być zalogowany.' as const };

  try {
    await enforceRateLimit(`user:${user.id}`, akcja, 30, 3600);
  } catch (err) {
    return {
      supabase,
      blad: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.',
    };
  }

  return { supabase, blad: null };
}

function odswiezWidoki() {
  // Lista obiektów żyje w zakładce Klubu, a te same obiekty są podpowiedzią
  // w formularzach wydarzeń i adresem w kalendarzu rodzica.
  revalidatePath('/klub');
  revalidatePath('/kalendarz');
  revalidatePath('/rodzic');
}

/**
 * Dodanie obiektu do jednej lub wielu drużyn naraz.
 *
 * Rola `admin` jest sprawdzana dla **każdej** drużyny z listy — dołożenie
 * obcej drużyny do `druzyna_ids` kończy akcję przekierowaniem z
 * `requireTeamRole`, a nie zapisem. Duplikat nazwy (indeks `23505`) przy
 * wielu drużynach nie przerywa akcji: obiekt trafia do pozostałych drużyn,
 * a odpowiedź niesie podsumowanie (ile dodano, ile pominięto).
 */
export async function dodajObiekt(wejscie: {
  druzyna_ids: string[];
  nazwa: string;
  adres?: string | null;
  maps_url?: string | null;
  notatki?: string | null;
  czy_domowy?: boolean;
}): Promise<WynikDodaniaObiektow> {
  const parsed = obiektDodajSchema.safeParse(wejscie);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { druzyna_ids: druzyny } = parsed.data;
  for (const druzynaId of druzyny) {
    await requireTeamRole(druzynaId, ['admin']);
  }

  const dostep = await sprawdzDostep(druzyny[0], 'dodajObiekt');
  if (dostep.blad) return { error: dostep.blad };

  const zapis = doZapisu(parsed.data);
  let dodano = 0;
  let pominieto = 0;

  for (const druzynaId of druzyny) {
    const { id, error } = await wstawObiekt(dostep.supabase, druzynaId, zapis);

    if (error?.code === '23505') {
      pominieto += 1;
      continue;
    }
    if (error) {
      console.error('[dodajObiekt] zapis:', error.message);
      return { error: komunikatZapisu(error) };
    }
    if (!id) return { error: 'Nie udało się zapisać obiektu. Spróbuj ponownie.' };

    dodano += 1;
    await zapiszAudyt('create_obiekt', id, {
      druzyna_id: druzynaId,
      nazwa: zapis.nazwa,
      czy_domowy: zapis.czy_domowy,
      liczba_druzyn: druzyny.length,
    });
  }

  const wynik = podsumujDodawanieObiektu({ dodano, pominieto });
  if (!wynik.ok) return { error: wynik.error };

  odswiezWidoki();
  return wynik;
}

export async function edytujObiekt(wejscie: {
  id: string;
  nazwa: string;
  adres?: string | null;
  maps_url?: string | null;
  notatki?: string | null;
  czy_domowy?: boolean;
}): Promise<WynikObiektu> {
  if (!UUID.test(wejscie?.id ?? '')) return { error: 'Nieprawidłowy obiekt.' };

  const parsed = obiektSchema.safeParse(wejscie);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const obiekt = await pobierzObiektPoId(supabase, wejscie.id);
  if (!obiekt) return { error: 'Nie znaleziono obiektu lub brak do niego dostępu.' };

  const dostep = await sprawdzDostep(obiekt.druzyna_id, 'edytujObiekt');
  if (dostep.blad) return { error: dostep.blad };

  const zapis = doZapisu(parsed.data);
  const { error } = await zapiszObiekt(dostep.supabase, wejscie.id, obiekt.druzyna_id, zapis);

  if (error) {
    console.error('[edytujObiekt] zapis:', error.message);
    return { error: komunikatZapisu(error) };
  }

  await zapiszAudyt('update_obiekt', wejscie.id, {
    druzyna_id: obiekt.druzyna_id,
    nazwa: zapis.nazwa,
    czy_domowy: zapis.czy_domowy,
  });

  odswiezWidoki();
  return { ok: true, message: 'Obiekt zapisany.' };
}

/**
 * Usunięcie obiektu. Historyczne wydarzenia zachowują zapisaną nazwę miejsca:
 * `treningi.obiekt_id` ma `ON DELETE SET NULL`, a `treningi.miejsce` nie jest
 * ruszane. Rodzic nie traci więc adresu z opisem treningu.
 */
export async function usunObiekt(id: string): Promise<WynikObiektu> {
  if (!UUID.test(id ?? '')) return { error: 'Nieprawidłowy obiekt.' };

  const supabase = await createClient();
  const obiekt = await pobierzObiektPoId(supabase, id);
  if (!obiekt) return { error: 'Nie znaleziono obiektu lub brak do niego dostępu.' };

  const dostep = await sprawdzDostep(obiekt.druzyna_id, 'usunObiekt');
  if (dostep.blad) return { error: dostep.blad };

  const { error } = await skasujObiekt(dostep.supabase, id, obiekt.druzyna_id);

  if (error) {
    console.error('[usunObiekt] usuwanie:', error.message);
    return { error: komunikatZapisu(error) };
  }

  await zapiszAudyt('delete_obiekt', id, {
    druzyna_id: obiekt.druzyna_id,
    nazwa: obiekt.nazwa,
  });

  odswiezWidoki();
  return { ok: true, message: 'Obiekt usunięty.' };
}
