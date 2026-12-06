import 'server-only';

import { createClient } from '@/lib/supabase/server';
import {
  jestStatusemNieobecnosci,
  type StatusNieobecnosci,
  type ZgloszenieWidokTrenera,
} from '@/lib/nieobecnosci';

/**
 * Zapytania o zgłoszenia nieobecności po stronie kadry.
 *
 * RLS `absence_reports_select` przepuszcza wyłącznie opiekunów i kadrę drużyny,
 * więc filtry `druzyna_id` poniżej są tylko uszczelnieniem zapytania.
 */

type Wiersz = {
  id: string;
  zawodnik_id: number;
  data_od: string;
  data_do: string;
  powod: string;
  komentarz: string | null;
  status: string;
  created_at: string;
  zawodnicy: { imie: string; nazwisko: string; druzyna_id: string } | null;
  treningi?: { id: number; data: string; godzina: string; typ: string } | null;
};

const KOLUMNY =
  'id, zawodnik_id, data_od, data_do, powod, komentarz, status, created_at, ' +
  'zawodnicy!inner(imie, nazwisko, druzyna_id)';

const KOLUMNY_Z_WYDARZENIEM = `${KOLUMNY}, treningi(id, data, godzina, typ)`;

function doWidoku(wiersz: Wiersz): ZgloszenieWidokTrenera {
  return {
    id: wiersz.id,
    zawodnikId: wiersz.zawodnik_id,
    zawodnik: wiersz.zawodnicy
      ? `${wiersz.zawodnicy.imie} ${wiersz.zawodnicy.nazwisko}`
      : `Zawodnik #${wiersz.zawodnik_id}`,
    powod: wiersz.powod,
    komentarz: wiersz.komentarz,
    status: jestStatusemNieobecnosci(wiersz.status) ? wiersz.status : 'zgloszone',
    dataOd: wiersz.data_od,
    dataDo: wiersz.data_do,
    zgloszonoAt: wiersz.created_at,
    wydarzenie: wiersz.treningi
      ? {
          id: wiersz.treningi.id,
          data: wiersz.treningi.data,
          godzina: wiersz.treningi.godzina,
          typ: wiersz.treningi.typ,
        }
      : null,
  };
}

/** Oczekujące na decyzję zawsze na górze, dalej po dacie zgłoszenia. */
function sortuj(wynik: ZgloszenieWidokTrenera[]): ZgloszenieWidokTrenera[] {
  const waga = (status: StatusNieobecnosci) => (status === 'zgloszone' ? 0 : 1);
  return wynik.sort(
    (a, b) => waga(a.status) - waga(b.status) || a.zgloszonoAt.localeCompare(b.zgloszonoAt),
  );
}

/**
 * Zgłoszenia dotyczące jednego wydarzenia:
 *  • przypięte do tego treningu (`trening_id = id`),
 *  • albo wielodniowe (`trening_id IS NULL`), których zakres obejmuje datę zajęć.
 */
export async function getZgloszeniaDlaTreningu(
  treningId: number,
  druzynaId: string,
  data: string,
): Promise<ZgloszenieWidokTrenera[]> {
  const supabase = await createClient();

  const [naTrening, naZakres] = await Promise.all([
    supabase
      .from('zgloszenia_nieobecnosci')
      .select(KOLUMNY)
      .eq('trening_id', treningId)
      .eq('zawodnicy.druzyna_id', druzynaId),
    supabase
      .from('zgloszenia_nieobecnosci')
      .select(KOLUMNY)
      .is('trening_id', null)
      .eq('zawodnicy.druzyna_id', druzynaId)
      .lte('data_od', data)
      .gte('data_do', data),
  ]);

  const blad = naTrening.error ?? naZakres.error;
  if (blad) {
    throw new Error(`Nie udało się pobrać zgłoszeń nieobecności: ${blad.message}`);
  }

  const wiersze = [...(naTrening.data ?? []), ...(naZakres.data ?? [])] as unknown as Wiersz[];
  const widziane = new Set<string>();
  const wynik: ZgloszenieWidokTrenera[] = [];

  for (const wiersz of wiersze) {
    if (widziane.has(wiersz.id)) continue;
    widziane.add(wiersz.id);
    wynik.push(doWidoku(wiersz));
  }

  return sortuj(wynik);
}

/**
 * Wszystkie zgłoszenia czekające na decyzję w danej drużynie — zasila
 * sekcję „Zgłoszenia nieobecności" na pulpicie trenera.
 */
export async function getZgloszeniaDoDecyzji(
  druzynaId: string,
  limit = 15,
): Promise<ZgloszenieWidokTrenera[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select(KOLUMNY_Z_WYDARZENIEM)
    .eq('status', 'zgloszone')
    .eq('zawodnicy.druzyna_id', druzynaId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`Nie udało się pobrać zgłoszeń nieobecności: ${error.message}`);
  }

  return ((data ?? []) as unknown as Wiersz[]).map(doWidoku);
}

/**
 * Ostatnio rozpatrzone zgłoszenia w drużynie — sekcja „Ostatnio rozpatrzone”
 * na pulpicie. Bez niej decyzja znika z ekranu razem z kartą, a trener nie ma
 * jak jej cofnąć (zgłoszenia wielodniowe nie mają strony wydarzenia, na której
 * dałoby się je odnaleźć).
 */
export async function getOstatnieDecyzje(
  druzynaId: string,
  limit = 5,
): Promise<ZgloszenieWidokTrenera[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select(`${KOLUMNY_Z_WYDARZENIEM}, rozpatrzono_at`)
    .in('status', ['zaakceptowane', 'odrzucone'])
    .eq('zawodnicy.druzyna_id', druzynaId)
    .order('rozpatrzono_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Nie udało się pobrać rozpatrzonych zgłoszeń: ${error.message}`);
  }

  return ((data ?? []) as unknown as Wiersz[]).map(doWidoku);
}
