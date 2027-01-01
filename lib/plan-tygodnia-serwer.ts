import { cache } from 'react';

import { createClient } from '@/lib/supabase/server';
import { getDruzyny } from '@/lib/druzyny';
import { getDzieciRodzica } from '@/lib/rodzic';
import {
  dniTygodnia,
  etykietaTygodnia,
  normalizujTydzien,
  przesunTydzien,
  type PlanTygodnia,
  type PlanWydarzenie,
} from '@/lib/plan-tygodnia';

/**
 * Dane planu tygodnia dla dwóch ról — po stronie serwera.
 *
 * Ten sam zestaw kolumn i ta sama mapa `druzyna_id → nazwa` dla trenera
 * i rodzica, więc arkusz A4 nie może się rozjechać między rolami.
 *
 * Zawężenie danych rodzica wynika z RLS (`players_select_parent` +
 * członkostwo `rodzic`): pytamy WYŁĄCZNIE o drużyny dzieci z
 * `getDzieciRodzica()`, a baza i tak nie odda obcej drużyny. Trener widzi
 * drużyny, w których jest kadrą (`admin` / `trener`), z opcjonalnym filtrem
 * jednej drużyny („Wszystkie” / konkretny rocznik).
 */

/** Kolumny `treningi`, których potrzebuje arkusz i wiadomość na WhatsApp. */
const KOLUMNY_TRENINGU =
  'id, data, godzina, typ, przeciwnik, miejsce, notatki, odwolany, powod_odwolania, czas_trwania_min, druzyna_id';

type WierszTreningu = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  notatki: string | null;
  odwolany: boolean | null;
  powod_odwolania: string | null;
  czas_trwania_min: number | null;
  druzyna_id: string;
};

function doWydarzeniaPlanu(
  wiersz: WierszTreningu,
  nazwyDruzyn: ReadonlyMap<string, string>,
): PlanWydarzenie {
  return {
    id: wiersz.id,
    data: wiersz.data,
    godzina: wiersz.godzina,
    typ: wiersz.typ,
    przeciwnik: wiersz.przeciwnik,
    miejsce: wiersz.miejsce,
    notatki: wiersz.notatki,
    odwolany: wiersz.odwolany ?? false,
    powodOdwolania: wiersz.powod_odwolania,
    czasTrwaniaMin: wiersz.czas_trwania_min,
    druzynaId: wiersz.druzyna_id,
    druzynaNazwa: nazwyDruzyn.get(wiersz.druzyna_id) ?? 'Drużyna',
  };
}

/** Szkielet planu dla tygodnia — wspólny dla obu ról. */
function szkieletTygodnia(
  poniedzialek: string,
): Pick<PlanTygodnia, 'tydzien' | 'dni' | 'etykieta' | 'poprzedni' | 'nastepny'> {
  return {
    tydzien: poniedzialek,
    dni: dniTygodnia(poniedzialek),
    etykieta: etykietaTygodnia(poniedzialek),
    poprzedni: przesunTydzien(poniedzialek, -1),
    nastepny: przesunTydzien(poniedzialek, 1),
  };
}

/**
 * Plan tygodnia trenera (kadra: `admin` / `trener`).
 * `null` = użytkownik nie prowadzi żadnej drużyny (strona przekierowuje).
 */
export const pobierzPlanTygodniaTrenera = cache(
  async ({
    tydzien,
    druzyna,
  }: {
    tydzien?: string | null;
    /** `null` / brak = wszystkie drużyny trenera. */
    druzyna?: string | null;
  }): Promise<PlanTygodnia | null> => {
    const kadra = (await getDruzyny()).filter(
      (druzynaUzytkownika) =>
        druzynaUzytkownika.rola === 'admin' || druzynaUzytkownika.rola === 'trener',
    );
    if (kadra.length === 0) return null;

    // Filtr z adresu musi należeć do drużyn trenera — śmieć w URL nie może
    // ani wyciec obcej drużyny, ani wywalić ekranu.
    const wybrana = druzyna && kadra.some((d) => d.id === druzyna) ? druzyna : null;
    const ids = wybrana ? [wybrana] : kadra.map((d) => d.id);
    const nazwyDruzyn = new Map(kadra.map((d) => [d.id, d.nazwa]));

    const poniedzialek = normalizujTydzien(tydzien);
    const szkielet = szkieletTygodnia(poniedzialek);
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('treningi')
      .select(KOLUMNY_TRENINGU)
      .in('druzyna_id', ids)
      .gte('data', szkielet.dni[0])
      .lte('data', szkielet.dni[szkielet.dni.length - 1])
      .order('data', { ascending: true })
      .order('godzina', { ascending: true });

    if (error) throw new Error(`Nie udało się pobrać planu tygodnia: ${error.message}`);

    const wydarzenia = ((data ?? []) as WierszTreningu[]).map((wiersz) =>
      doWydarzeniaPlanu(wiersz, nazwyDruzyn),
    );

    const nazwaWybranej = wybrana ? (nazwyDruzyn.get(wybrana) ?? null) : null;
    const herbUrl =
      (wybrana ? kadra.find((d) => d.id === wybrana)?.logo_url : kadra.find((d) => d.logo_url)?.logo_url) ??
      null;

    return {
      ...szkielet,
      wydarzenia,
      opisZakresu: nazwaWybranej ?? (kadra.length === 1 ? kadra[0].nazwa : 'Wszystkie drużyny'),
      herbUrl,
      druzyny: kadra.map((d) => ({ id: d.id, nazwa: d.nazwa })),
      wybranaDruzynaId: wybrana,
    };
  },
);

/**
 * Plan tygodnia rodzica — WYŁĄCZNIE drużyny jego dzieci.
 * `null` = brak powiązanych dzieci (strona przekierowuje do kalendarza).
 */
export const pobierzPlanTygodniaRodzica = cache(
  async ({ tydzien }: { tydzien?: string | null }): Promise<PlanTygodnia | null> => {
    const dzieci = await getDzieciRodzica();
    if (dzieci.length === 0) return null;

    const nazwyDruzyn = new Map<string, string>();
    for (const dziecko of dzieci) nazwyDruzyn.set(dziecko.druzynaId, dziecko.druzynaNazwa);
    const ids = [...nazwyDruzyn.keys()];

    const poniedzialek = normalizujTydzien(tydzien);
    const szkielet = szkieletTygodnia(poniedzialek);
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('treningi')
      .select(KOLUMNY_TRENINGU)
      .in('druzyna_id', ids)
      .gte('data', szkielet.dni[0])
      .lte('data', szkielet.dni[szkielet.dni.length - 1])
      .order('data', { ascending: true })
      .order('godzina', { ascending: true });

    if (error) throw new Error(`Nie udało się pobrać planu tygodnia: ${error.message}`);

    const wydarzenia = ((data ?? []) as WierszTreningu[]).map((wiersz) =>
      doWydarzeniaPlanu(wiersz, nazwyDruzyn),
    );
    const nazwy = [...nazwyDruzyn.values()];

    return {
      ...szkielet,
      wydarzenia,
      opisZakresu: nazwy.length === 1 ? nazwy[0] : `Drużyny: ${nazwy.join(', ')}`,
      herbUrl: dzieci.find((dziecko) => dziecko.druzynaLogoUrl)?.druzynaLogoUrl ?? null,
      // Rodzic nie filtruje drużyn — widzi plan wszystkich drużyn swoich dzieci.
      druzyny: [],
      wybranaDruzynaId: null,
    };
  },
);
