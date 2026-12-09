import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type { WpisFrekwencji } from '@/lib/deklaracje';

/**
 * Zapytania o frekwencję wydarzeń po stronie kadry.
 *
 * Kadra nie widzi pojedynczych deklaracji — rodzic może je zmieniać aż do
 * godziny rozpoczęcia zajęć, więc lista imion byłaby myląca. Trener dostaje
 * tylko liczniki („X obecnych · Y nieobecnych”), a obecność i tak odhacza sam.
 */

/** Wiersz z bazy z kluczem wydarzenia — wejście dla pigułki. */
type WpisWydarzenia = WpisFrekwencji & { trening_id: number };

/**
 * Surowce pigułki per wydarzenie: obie tabele, po jednym wierszu na zawodnika.
 * `deklaracje` to odpowiedzi rodziców, `obecnosci` — odhaczenia trenera.
 */
export type WpisyWydarzen = {
  deklaracje: Record<number, WpisFrekwencji[]>;
  obecnosci: Record<number, WpisFrekwencji[]>;
};

/**
 * Wpisy obu źródeł frekwencji dla wielu wydarzeń naraz.
 *
 * Pigułka przy wydarzeniu musi widzieć OBA źródła, bo wpis trenera wygrywa
 * z deklaracją rodzica (`scalFrekwencje` w `lib/deklaracje.ts`): dziecko
 * zgłoszone jako nieobecne, a potem odhaczone na treningu, liczy się raz
 * i na zielono. Wcześniej pulpit pobierał wyłącznie `deklaracje_obecnosci`,
 * a frekwencję brał z RPC jako dwie osobne liczby — per zawodnik nie dało się
 * ich scalić, więc ta sama osoba mogła być policzona dwa razy.
 *
 * Zwraca wpis dla każdego pytanego id (pusta tablica, gdy nic nie ma), żeby
 * `page.tsx` nie musiał rozróżniać „brak danych” od „nikt nic nie zapisał”.
 */
export async function getWpisyFrekwencji(treningIds: number[]): Promise<WpisyWydarzen> {
  const wynik: WpisyWydarzen = { deklaracje: {}, obecnosci: {} };
  for (const id of treningIds) {
    wynik.deklaracje[id] = [];
    wynik.obecnosci[id] = [];
  }
  if (treningIds.length === 0) return wynik;

  const supabase = await createClient();

  const [deklaracjeRes, obecnosciRes] = await Promise.all([
    supabase
      .from('deklaracje_obecnosci')
      .select('trening_id, zawodnik_id, status')
      .in('trening_id', treningIds),
    supabase
      .from('obecnosc')
      .select('trening_id, zawodnik_id, status')
      .in('trening_id', treningIds),
  ]);

  if (deklaracjeRes.error) {
    throw new Error(
      `Nie udało się pobrać deklaracji obecności: ${deklaracjeRes.error.message}`,
    );
  }
  if (obecnosciRes.error) {
    throw new Error(`Nie udało się pobrać listy obecności: ${obecnosciRes.error.message}`);
  }

  for (const wiersz of (deklaracjeRes.data ?? []) as WpisWydarzenia[]) {
    wynik.deklaracje[wiersz.trening_id]?.push({
      zawodnik_id: wiersz.zawodnik_id,
      status: wiersz.status,
    });
  }
  for (const wiersz of (obecnosciRes.data ?? []) as WpisWydarzenia[]) {
    wynik.obecnosci[wiersz.trening_id]?.push({
      zawodnik_id: wiersz.zawodnik_id,
      status: wiersz.status,
    });
  }

  return wynik;
}
