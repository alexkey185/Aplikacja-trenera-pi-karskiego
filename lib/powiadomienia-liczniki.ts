import 'server-only';

import { cache } from 'react';
import { getAuthUserId } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { jestStatusemNieobecnosci, type StatusNieobecnosci } from '@/lib/nieobecnosci';

/**
 * Liczniki i listy powiadomień w aplikacji (poziom 1).
 *
 * „Nowe” = rozpatrzone po ostatnim otwarciu panelu rodzica
 * (`panel_odczyty.rodzic_panel_at`). Bez wiersza w tej tabeli wszystko jest
 * nowe — czyli po pierwszym wejściu rodzic widzi plakietkę z pełną historią
 * decyzji i sam ją zeruje, otwierając panel.
 */

const STATUSY_DECYZJI: StatusNieobecnosci[] = ['zaakceptowane', 'odrzucone'];

export type DecyzjaWidokRodzica = {
  id: string;
  zawodnikId: number;
  zawodnik: string;
  powod: string;
  status: 'zaakceptowane' | 'odrzucone';
  dataOd: string;
  dataDo: string;
  rozpatrzonoAt: string;
  /** Rozpatrzona po ostatnim otwarciu panelu. */
  nowa: boolean;
};

type WierszDecyzji = {
  id: string;
  zawodnik_id: number;
  data_od: string;
  data_do: string;
  powod: string;
  status: string;
  rozpatrzono_at: string | null;
  zawodnicy: { imie: string; nazwisko: string } | null;
};

const KOLUMNY_DECYZJI =
  'id, zawodnik_id, data_od, data_do, powod, status, rozpatrzono_at, ' +
  'zawodnicy!inner(imie, nazwisko)';

/** Znacznik ostatniego otwarcia panelu rodzica (współdzielony w jednym renderze). */
export const getOdczytRodzica = cache(async (): Promise<string | null> => {
  const userId = await getAuthUserId();
  if (!userId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('panel_odczyty')
    .select('rodzic_panel_at')
    .eq('user_id', userId)
    .maybeSingle();

  // Brak tabeli (migracja jeszcze nie wgrana) nie może wywalić panelu —
  // traktujemy to jak „nic nie odczytano”.
  if (error) return null;
  return (data?.rodzic_panel_at as string | null) ?? null;
});

/**
 * Decyzje trenera dla dzieci zalogowanego rodzica — zasila sekcję
 * „Decyzje trenera” na `/rodzic`.
 */
export async function getDecyzjeRodzica(
  limit = 8,
): Promise<{ decyzje: DecyzjaWidokRodzica[]; nowe: number }> {
  const userId = await getAuthUserId();
  if (!userId) return { decyzje: [], nowe: 0 };

  const odczyt = await getOdczytRodzica();
  const supabase = await createClient();

  let licznik = supabase
    .from('zgloszenia_nieobecnosci')
    .select('id', { count: 'exact', head: true })
    .in('status', STATUSY_DECYZJI);
  if (odczyt) licznik = licznik.gt('rozpatrzono_at', odczyt);

  const [{ data, error }, { count }] = await Promise.all([
    supabase
      .from('zgloszenia_nieobecnosci')
      .select(KOLUMNY_DECYZJI)
      .in('status', STATUSY_DECYZJI)
      .not('rozpatrzono_at', 'is', null)
      .order('rozpatrzono_at', { ascending: false })
      .limit(limit),
    licznik,
  ]);

  if (error) {
    console.error('[powiadomienia] decyzje rodzica:', error.message);
    return { decyzje: [], nowe: 0 };
  }

  const wiersze = (data ?? []) as unknown as WierszDecyzji[];
  const decyzje = wiersze
    .filter((wiersz): wiersz is WierszDecyzji & { rozpatrzono_at: string } =>
      Boolean(wiersz.rozpatrzono_at),
    )
    .map((wiersz) => ({
      id: wiersz.id,
      zawodnikId: wiersz.zawodnik_id,
      zawodnik: wiersz.zawodnicy
        ? `${wiersz.zawodnicy.imie} ${wiersz.zawodnicy.nazwisko}`
        : `Zawodnik #${wiersz.zawodnik_id}`,
      powod: wiersz.powod,
      status: (jestStatusemNieobecnosci(wiersz.status) && wiersz.status !== 'zgloszone'
        ? wiersz.status
        : 'odrzucone') as 'zaakceptowane' | 'odrzucone',
      dataOd: wiersz.data_od,
      dataDo: wiersz.data_do,
      rozpatrzonoAt: wiersz.rozpatrzono_at,
      nowa: !odczyt || wiersz.rozpatrzono_at > odczyt,
    }));

  return { decyzje, nowe: count ?? decyzje.filter((decyzja) => decyzja.nowa).length };
}

/** Tylko liczba nowych decyzji — plakietka w dolnej nawigacji rodzica. */
export async function getNoweDecyzjeCount(): Promise<number> {
  const userId = await getAuthUserId();
  if (!userId) return 0;

  const odczyt = await getOdczytRodzica();
  const supabase = await createClient();

  let zapytanie = supabase
    .from('zgloszenia_nieobecnosci')
    .select('id', { count: 'exact', head: true })
    .in('status', STATUSY_DECYZJI);
  if (odczyt) zapytanie = zapytanie.gt('rozpatrzono_at', odczyt);

  const { count, error } = await zapytanie;
  if (error) return 0;
  return count ?? 0;
}

/**
 * Liczba zgłoszeń czekających na decyzję w drużynie — plakietka na pulpicie.
 * Tu nie ma „odczytów”: zgłoszenie znika z licznika dopiero po decyzji.
 */
export async function getZgloszeniaDoDecyzjiCount(druzynaId: string | null): Promise<number> {
  if (!druzynaId) return 0;

  const supabase = await createClient();
  const { count, error } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select('id, zawodnicy!inner(druzyna_id)', { count: 'exact', head: true })
    .eq('status', 'zgloszone')
    .eq('zawodnicy.druzyna_id', druzynaId);

  if (error) return 0;
  return count ?? 0;
}
