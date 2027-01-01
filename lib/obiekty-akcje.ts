'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { obiektSchema } from '@/lib/schemas';
import {
  pobierzObiektPoId,
  skasujObiekt,
  wstawObiekt,
  zapiszObiekt,
  type ObiektDoZapisu,
} from '@/lib/obiekty-dane';

export type WynikObiektu = { ok: true; message: string } | { error: string };

const KOMUNIKAT_DUPLIKATU = 'Obiekt o takiej nazwie już istnieje w tej drużynie.';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Unikalny indeks `(druzyna_id, lower(trim(nazwa)))` zwraca 23505. */
function komunikatZapisu(blad: { code?: string; message?: string } | null): string {
  if (blad?.code === '23505') return KOMUNIKAT_DUPLIKATU;
  return getErrorMessage(blad);
}

/** Pola obiektu z formularza — bez `czy_domowy`, które jest przełącznikiem. */
function doZapisu(dane: ReturnType<typeof obiektSchema.parse>): ObiektDoZapisu {
  return {
    nazwa: dane.nazwa,
    adres: dane.adres ?? null,
    maps_url: dane.maps_url ?? null,
    notatki: dane.notatki ?? null,
    czy_domowy: dane.czy_domowy,
  };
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

function odswiezWidoki(druzynaId: string) {
  revalidatePath(`/druzyny/${druzynaId}/obiekty`);
  revalidatePath(`/druzyny/${druzynaId}/edytuj`);
  // Lista obiektów jest podpowiedzią w formularzach wydarzeń i adresem
  // w kalendarzu rodzica — po zmianie nazwy obiektu te widoki muszą się odświeżyć.
  revalidatePath('/kalendarz');
  revalidatePath('/rodzic');
}

export async function dodajObiekt(wejscie: {
  druzynaId: string;
  nazwa: string;
  adres?: string | null;
  maps_url?: string | null;
  notatki?: string | null;
  czy_domowy?: boolean;
}): Promise<WynikObiektu> {
  if (!UUID.test(wejscie?.druzynaId ?? '')) return { error: 'Nieprawidłowa drużyna.' };

  const parsed = obiektSchema.safeParse(wejscie);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const dostep = await sprawdzDostep(wejscie.druzynaId, 'dodajObiekt');
  if (dostep.blad) return { error: dostep.blad };

  const { id, error } = await wstawObiekt(dostep.supabase, wejscie.druzynaId, doZapisu(parsed.data));

  if (error) {
    console.error('[dodajObiekt] zapis:', error.message);
    return { error: komunikatZapisu(error) };
  }
  if (!id) return { error: 'Nie udało się zapisać obiektu. Spróbuj ponownie.' };

  odswiezWidoki(wejscie.druzynaId);
  return { ok: true, message: 'Obiekt dodany.' };
}

export async function aktualizujObiekt(wejscie: {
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

  const dostep = await sprawdzDostep(obiekt.druzyna_id, 'aktualizujObiekt');
  if (dostep.blad) return { error: dostep.blad };

  const { error } = await zapiszObiekt(
    dostep.supabase,
    wejscie.id,
    obiekt.druzyna_id,
    doZapisu(parsed.data),
  );

  if (error) {
    console.error('[aktualizujObiekt] zapis:', error.message);
    return { error: komunikatZapisu(error) };
  }

  odswiezWidoki(obiekt.druzyna_id);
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

  odswiezWidoki(obiekt.druzyna_id);
  return { ok: true, message: 'Obiekt usunięty.' };
}
