import 'server-only';

import { createClient } from '@/lib/supabase/server';
import {
  jestStatusemDeklaracji,
  podsumujDeklaracje,
  type DeklaracjaNaTreningu,
  type PodsumowanieDeklaracji,
} from '@/lib/deklaracje';

/**
 * Zapytania o deklaracje obecności po stronie kadry.
 *
 * RLS `deklaracje_select` przepuszcza opiekunów i kadrę drużyny zawodnika,
 * więc filtr `druzyna_id` poniżej jest tylko uszczelnieniem zapytania.
 * Kadra nigdy nie zapisuje deklaracji — robi to wyłącznie rodzic.
 */

type Wiersz = {
  id: string;
  zawodnik_id: number;
  status: string;
  powod: string | null;
  zawodnicy: { imie: string; nazwisko: string; druzyna_id: string } | null;
};

const KOLUMNY = 'id, zawodnik_id, status, powod, zawodnicy!inner(imie, nazwisko, druzyna_id)';

function doWidoku(wiersz: Wiersz): DeklaracjaNaTreningu {
  return {
    id: wiersz.id,
    zawodnikId: wiersz.zawodnik_id,
    zawodnik: wiersz.zawodnicy
      ? `${wiersz.zawodnicy.imie} ${wiersz.zawodnicy.nazwisko}`
      : `Zawodnik #${wiersz.zawodnik_id}`,
    status: jestStatusemDeklaracji(wiersz.status) ? wiersz.status : 'obecny',
    powod: wiersz.powod,
  };
}

/** Nieobecności na górze — to one wymagają reakcji trenera na zajęciach. */
function sortuj(wynik: DeklaracjaNaTreningu[]): DeklaracjaNaTreningu[] {
  return wynik.sort(
    (a, b) => Number(b.status === 'nieobecny') - Number(a.status === 'nieobecny'),
  );
}

/** Deklaracje rodziców dotyczące jednego wydarzenia. */
export async function getDeklaracjeDlaTreningu(
  treningId: number,
  druzynaId: string,
): Promise<DeklaracjaNaTreningu[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('deklaracje_obecnosci')
    .select(KOLUMNY)
    .eq('trening_id', treningId)
    .eq('zawodnicy.druzyna_id', druzynaId);

  if (error) {
    throw new Error(`Nie udało się pobrać deklaracji obecności: ${error.message}`);
  }

  return sortuj(((data ?? []) as unknown as Wiersz[]).map(doWidoku));
}

/**
 * Liczniki deklaracji dla wielu wydarzeń naraz — zasila podgląd
 * „X obecnych · Y nieobecnych” na pulpicie trenera.
 *
 * Zwraca wpis dla każdego pytanego id (zera, gdy nikt nie odpowiedział),
 * żeby komponent nie musiał rozróżniać „brak danych” od „zero zgłoszeń”.
 */
export async function getPodsumowaniaDeklaracji(
  treningIds: number[],
): Promise<Record<number, PodsumowanieDeklaracji>> {
  const wynik: Record<number, PodsumowanieDeklaracji> = {};
  for (const id of treningIds) wynik[id] = { obecni: 0, nieobecni: 0 };
  if (treningIds.length === 0) return wynik;

  const supabase = await createClient();

  const { data, error } = await supabase
    .from('deklaracje_obecnosci')
    .select('trening_id, status')
    .in('trening_id', treningIds);

  if (error) {
    throw new Error(`Nie udało się pobrać liczników deklaracji: ${error.message}`);
  }

  for (const id of treningIds) {
    const statusy = (data ?? [])
      .filter((wiersz) => wiersz.trening_id === id)
      .map((wiersz) => wiersz.status);
    wynik[id] = podsumujDeklaracje(statusy);
  }

  return wynik;
}
