import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { podsumujDeklaracje, type PodsumowanieDeklaracji } from '@/lib/deklaracje';

/**
 * Zapytania o deklaracje obecności po stronie kadry.
 *
 * Kadra nie widzi pojedynczych deklaracji — rodzic może je zmieniać aż do
 * godziny rozpoczęcia zajęć, więc lista imion byłaby myląca. Trener dostaje
 * tylko liczniki („X obecnych · Y nieobecnych”), a obecność i tak odhacza sam.
 */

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
