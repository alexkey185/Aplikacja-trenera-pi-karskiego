import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { createClient } from '@/lib/supabase/server';
import { posortujObiekty, type ObiektWiersz } from '@/lib/obiekty';

type Klient = Awaited<ReturnType<typeof createClient>>;

/**
 * `public.obiekty` i `treningi.obiekt_id` wchodzą do bazy migracją
 * `20270101140000_obiekty.sql`, a `lib/supabase/database.types.ts` generuje się
 * z bazy **po** wgraniu migracji (`npm run types:db`). Do tego czasu typujemy
 * klienta bez schematu, a wynik zawężamy jawnie do `ObiektWiersz` — do UI nie
 * trafia nic, czego nie znamy.
 *
 * Po wgraniu migracji i `npm run types:db` tę jedną funkcję można usunąć
 * i wołać `supabase.from('obiekty')` bezpośrednio.
 */
function klientObiektow(supabase: Klient) {
  return supabase as unknown as SupabaseClient;
}

const KOLUMNY_OBIEKTU = 'id, druzyna_id, nazwa, adres, maps_url, notatki, czy_domowy';

/** Wszystkie obiekty drużyny — obiekt domowy na górze, potem alfabetycznie. */
export async function pobierzObiektyDruzyny(
  supabase: Klient,
  druzynaId: string,
): Promise<ObiektWiersz[]> {
  const { data, error } = await klientObiektow(supabase)
    .from('obiekty')
    .select(KOLUMNY_OBIEKTU)
    .eq('druzyna_id', druzynaId);

  if (error) {
    console.error('[obiekty] odczyt listy:', error.message);
    return [];
  }

  return posortujObiekty((data ?? []) as unknown as ObiektWiersz[]);
}

/** Jeden obiekt po id (RLS zawęża wynik do drużyn, do których mamy dostęp). */
export async function pobierzObiektPoId(
  supabase: Klient,
  id: string,
): Promise<ObiektWiersz | null> {
  const { data, error } = await klientObiektow(supabase)
    .from('obiekty')
    .select(KOLUMNY_OBIEKTU)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[obiekty] odczyt obiektu:', error.message);
    return null;
  }

  return (data ?? null) as unknown as ObiektWiersz | null;
}

/**
 * `obiekt_id` jednego wydarzenia. Osobny odczyt, bo `treningi.obiekt_id`
 * nie ma jeszcze w `database.types.ts` — po `npm run types:db` można to
 * wciągnąć z powrotem do `select(...)` na stronie edycji.
 */
export async function pobierzObiektIdWydarzenia(
  supabase: Klient,
  treningId: number,
): Promise<string | null> {
  const { data, error } = await klientObiektow(supabase)
    .from('treningi')
    .select('obiekt_id')
    .eq('id', treningId)
    .maybeSingle();

  if (error) {
    console.error('[obiekty] odczyt obiekt_id wydarzenia:', error.message);
    return null;
  }

  return (data as unknown as { obiekt_id: string | null } | null)?.obiekt_id ?? null;
}

/** Pola obiektu, które wolno zapisać z formularza kierownika. */
export type ObiektDoZapisu = {
  nazwa: string;
  adres: string | null;
  maps_url: string | null;
  notatki: string | null;
  czy_domowy: boolean;
};

type BladZapisu = { message?: string; code?: string } | null;

export async function wstawObiekt(
  supabase: Klient,
  druzynaId: string,
  obiekt: ObiektDoZapisu,
): Promise<{ id: string | null; error: BladZapisu }> {
  const { data, error } = await klientObiektow(supabase)
    .from('obiekty')
    .insert({ druzyna_id: druzynaId, ...obiekt })
    .select('id')
    .maybeSingle();

  return {
    id: (data as unknown as { id: string } | null)?.id ?? null,
    error: (error as unknown as BladZapisu) ?? null,
  };
}

export async function zapiszObiekt(
  supabase: Klient,
  id: string,
  druzynaId: string,
  obiekt: ObiektDoZapisu,
): Promise<{ error: BladZapisu }> {
  const { error } = await klientObiektow(supabase)
    .from('obiekty')
    .update(obiekt)
    .eq('id', id)
    .eq('druzyna_id', druzynaId);

  return { error: (error as unknown as BladZapisu) ?? null };
}

export async function skasujObiekt(
  supabase: Klient,
  id: string,
  druzynaId: string,
): Promise<{ error: BladZapisu }> {
  const { error } = await klientObiektow(supabase)
    .from('obiekty')
    .delete()
    .eq('id', id)
    .eq('druzyna_id', druzynaId);

  return { error: (error as unknown as BladZapisu) ?? null };
}
