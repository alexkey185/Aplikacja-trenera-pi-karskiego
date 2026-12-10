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

/** Wiersz `deklaracje_obecnosci` z kluczem wydarzenia — wejście dla pigułki. */
type WierszDeklaracji = {
  trening_id: number;
  zawodnik_id: number;
  status: string;
  updated_at?: string | null;
};

/** Wiersz `obecnosc` bez `updated_at` (baza sprzed migracji). */
type WierszObecnosci = {
  trening_id?: number;
  zawodnik_id: number;
  status: string;
  updated_at?: string | null;
};

/** Wpis listy obecności wraz z czasem ostatniego zapisu trenera. */
export type WpisObecnosci = WpisFrekwencji & { zapisano: string | null };

/** Deklaracja rodzica wraz z powodem i czasem ostatniego zapisu. */
export type WpisDeklaracji = WpisFrekwencji & {
  powod: string | null;
  zapisano: string | null;
};

/**
 * Surowce pigułki per wydarzenie: obie tabele, po jednym wierszu na zawodnika.
 * `deklaracje` to odpowiedzi rodziców, `obecnosci` — odhaczenia trenera.
 */
export type WpisyWydarzen = {
  deklaracje: Record<number, WpisFrekwencji[]>;
  obecnosci: Record<number, WpisFrekwencji[]>;
};

/**
 * Lista obecności trenera z czasem ostatniego zapisu.
 *
 * `obecnosc.updated_at` dochodzi migracją `20261210120000` i to on rozstrzyga
 * z deklaracją rodzica, kto zapisał ostatni (`ostatniZapis`). Gdy baza jeszcze
 * tej kolumny nie ma (deploy przed wgraniem migracji), czytamy bez czasu —
 * wtedy działa dawna reguła „wpis trenera wygrywa”, a nie żadna.
 */
async function pobierzObecnosci(treningIds: number[]): Promise<WierszObecnosci[]> {
  const supabase = await createClient();

  const pelne = await supabase
    .from('obecnosc')
    .select('trening_id, zawodnik_id, status, updated_at')
    .in('trening_id', treningIds);

  if (!pelne.error) return (pelne.data ?? []) as WierszObecnosci[];

  console.error(
    `[frekwencja] Brak kolumny obecnosc.updated_at — odczyt bez czasu zapisu: ${pelne.error.message}`,
  );

  const bezCzasu = await supabase
    .from('obecnosc')
    .select('trening_id, zawodnik_id, status')
    .in('trening_id', treningIds);

  if (bezCzasu.error) {
    throw new Error(`Nie udało się pobrać listy obecności: ${bezCzasu.error.message}`);
  }
  return (bezCzasu.data ?? []) as WierszObecnosci[];
}

/**
 * Wpisy obu źródeł frekwencji dla wielu wydarzeń naraz.
 *
 * Pigułka przy wydarzeniu musi widzieć OBA źródła i ich czasy zapisu, bo
 * widoczny jest status z OSTATNIEGO zapisu (`scalFrekwencje` w
 * `lib/deklaracje.ts`): dziecko zgłoszone przez rodzica jako nieobecne,
 * a potem odhaczone na treningu, liczy się raz i na zielono — i odwrotnie,
 * jeśli rodzic poprawi deklarację po trenerze. Wcześniej pulpit pobierał
 * wyłącznie `deklaracje_obecnosci`, a frekwencję brał z RPC jako dwie osobne
 * liczby — per zawodnik nie dało się ich scalić.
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

  const [deklaracjeRes, wierszeObecnosci] = await Promise.all([
    supabase
      .from('deklaracje_obecnosci')
      .select('trening_id, zawodnik_id, status, updated_at')
      .in('trening_id', treningIds),
    pobierzObecnosci(treningIds),
  ]);

  if (deklaracjeRes.error) {
    throw new Error(
      `Nie udało się pobrać deklaracji obecności: ${deklaracjeRes.error.message}`,
    );
  }

  for (const wiersz of (deklaracjeRes.data ?? []) as WierszDeklaracji[]) {
    wynik.deklaracje[wiersz.trening_id]?.push({
      zawodnik_id: wiersz.zawodnik_id,
      status: wiersz.status,
      zapisano: wiersz.updated_at ?? null,
    });
  }
  for (const wiersz of wierszeObecnosci) {
    // Wiersz bez wydarzenia nie ma gdzie trafić — pomijamy zamiast wysypać listę.
    if (typeof wiersz.trening_id !== 'number') continue;
    wynik.obecnosci[wiersz.trening_id]?.push({
      zawodnik_id: wiersz.zawodnik_id,
      status: wiersz.status,
      zapisano: wiersz.updated_at ?? null,
    });
  }

  return wynik;
}

/** Lista obecności JEDNEGO wydarzenia — ekran obecności trenera. */
export async function getWpisyObecnosciWydarzenia(treningId: number): Promise<WpisObecnosci[]> {
  const wiersze = await pobierzObecnosci([treningId]);
  return wiersze.map((wiersz) => ({
    zawodnik_id: wiersz.zawodnik_id,
    status: wiersz.status,
    zapisano: wiersz.updated_at ?? null,
  }));
}

/** Deklaracje rodziców JEDNEGO wydarzenia — z powodem i czasem zapisu. */
export async function getDeklaracjeWydarzenia(treningId: number): Promise<WpisDeklaracji[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('deklaracje_obecnosci')
    .select('zawodnik_id, status, powod, updated_at')
    .eq('trening_id', treningId);

  if (error) {
    throw new Error(`Nie udało się pobrać deklaracji obecności: ${error.message}`);
  }

  return (data ?? []).map((wiersz) => ({
    zawodnik_id: wiersz.zawodnik_id,
    status: wiersz.status,
    powod: wiersz.powod ?? null,
    zapisano: wiersz.updated_at ?? null,
  }));
}

/** Wpis listy obecności z kluczem wydarzenia — panel rodzica czyta wiele wydarzeń. */
export type WpisObecnosciWydarzenia = WpisObecnosci & { trening_id: number };

/**
 * Lista obecności wielu wydarzeń naraz — z czasem ostatniego zapisu trenera.
 *
 * Potrzebuje jej panel rodzica: musi wiedzieć, czy na liście obecności widać
 * jeszcze deklarację rodzica, czy nowszy wpis trenera (`ostatniZapis`).
 * Zapytanie jest wspólne, żeby odczyt z fallbackiem na bazę bez kolumny
 * `obecnosc.updated_at` (deploy przed migracją) działał w jednym miejscu.
 */
export async function getWpisyObecnosci(treningIds: number[]): Promise<WpisObecnosciWydarzenia[]> {
  if (treningIds.length === 0) return [];

  const wiersze = await pobierzObecnosci(treningIds);
  return wiersze
    .filter(
      (wiersz): wiersz is WierszObecnosci & { trening_id: number } =>
        typeof wiersz.trening_id === 'number',
    )
    .map((wiersz) => ({
      trening_id: wiersz.trening_id,
      zawodnik_id: wiersz.zawodnik_id,
      status: wiersz.status,
      zapisano: wiersz.updated_at ?? null,
    }));
}
