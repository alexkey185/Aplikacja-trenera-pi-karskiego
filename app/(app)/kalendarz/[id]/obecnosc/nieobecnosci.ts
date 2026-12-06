import 'server-only';

import { createClient } from '@/lib/supabase/server';
import {
  jestStatusemNieobecnosci,
  type StatusNieobecnosci,
  type ZgloszenieWidokTrenera,
} from '@/lib/nieobecnosci';

/** Zgłoszenie widziane przez trenera — typ współdzielony z komponentem klienta. */
export type ZgloszenieNieobecnosci = ZgloszenieWidokTrenera;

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
};

const KOLUMNY =
  'id, zawodnik_id, data_od, data_do, powod, komentarz, status, created_at, zawodnicy!inner(imie, nazwisko, druzyna_id)';

/**
 * Zgłoszenia dotyczące jednego wydarzenia:
 *  • przypięte do tego treningu (`trening_id = id`),
 *  • albo wielodniowe (`trening_id IS NULL`), których zakres obejmuje datę zajęć.
 *
 * RLS `absence_reports_select` przepuszcza wyłącznie opiekunów i kadrę drużyny,
 * więc dodatkowy filtr `druzyna_id` jest tylko zabezpieczeniem zapytania.
 */
export async function getZgloszeniaNieobecnosci(
  treningId: number,
  druzynaId: string,
  data: string,
): Promise<ZgloszenieNieobecnosci[]> {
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
  const wynik: ZgloszenieNieobecnosci[] = [];

  for (const wiersz of wiersze) {
    if (widziane.has(wiersz.id)) continue;
    widziane.add(wiersz.id);
    wynik.push({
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
    });
  }

  // Oczekujące na decyzję zawsze na górze, dalej po dacie zgłoszenia.
  const waga = (status: StatusNieobecnosci) => (status === 'zgloszone' ? 0 : 1);
  wynik.sort(
    (a, b) => waga(a.status) - waga(b.status) || a.zgloszonoAt.localeCompare(b.zgloszonoAt),
  );

  return wynik;
}
