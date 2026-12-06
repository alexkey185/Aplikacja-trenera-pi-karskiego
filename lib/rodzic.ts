import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { getDzisISO } from '@/lib/dates';

// ═══════════════════════════════════════════════════════════════
// Panel rodzica — dane widoczne dla zalogowanego opiekuna.
// Rodzic widzi wyłącznie swoje dzieci (RLS: players_select_parent)
// i treningi drużyn, do których ma członkostwo 'rodzic'.
// ═══════════════════════════════════════════════════════════════

export type Frekwencja = {
  obecny: number;
  spozniony: number;
  nieobecny: number;
  usprawiedliwiony: number;
  total: number;
  procent: number;
};

export type MojeDziecko = {
  id: number;
  imie: string;
  nazwisko: string;
  numer: number | null;
  pozycja: string | null;
  rocznik: number | null;
  druzynaId: string;
  druzynaNazwa: string;
  druzynaKolor: string;
  frekwencja: Frekwencja;
};

export type NadchodzaceWydarzenie = {
  id: number;
  data: string;
  godzina: string;
  miejsce: string | null;
  typ: string;
  przeciwnik: string | null;
  druzynaId: string;
  druzynaNazwa: string;
};

const PUSTA_FREKWENCJA: Frekwencja = {
  obecny: 0,
  spozniony: 0,
  nieobecny: 0,
  usprawiedliwiony: 0,
  total: 0,
  procent: 0,
};

export const getRodzicPanel = cache(
  async (): Promise<{ dzieci: MojeDziecko[]; wydarzenia: NadchodzaceWydarzenie[] }> => {
    const userId = await getAuthUserId();
    if (!userId) return { dzieci: [], wydarzenia: [] };

    const supabase = await createClient();

    const { data: opieki, error: opiekiError } = await supabase
      .from('zawodnik_opiekunowie')
      .select('zawodnik_id')
      .eq('user_id', userId);

    if (opiekiError) {
      throw new Error(`Nie udało się pobrać powiązań z dziećmi: ${opiekiError.message}`);
    }

    const zawodnikIds = Array.from(new Set((opieki ?? []).map((op) => op.zawodnik_id)));
    if (zawodnikIds.length === 0) return { dzieci: [], wydarzenia: [] };

    const { data: zawodnicy, error: zawodnicyError } = await supabase
      .from('zawodnicy')
      .select('id, imie, nazwisko, numer, pozycja, rocznik, druzyna_id')
      .in('id', zawodnikIds)
      .order('nazwisko', { ascending: true });

    if (zawodnicyError) {
      throw new Error(`Nie udało się pobrać danych dzieci: ${zawodnicyError.message}`);
    }

    const lista = zawodnicy ?? [];
    if (lista.length === 0) return { dzieci: [], wydarzenia: [] };

    const druzynaIds = Array.from(new Set(lista.map((z) => z.druzyna_id)));

    const [{ data: druzyny, error: druzynyError }, { data: wpisy, error: wpisyError }] =
      await Promise.all([
        supabase.from('druzyny').select('id, nazwa, kolor').in('id', druzynaIds),
        supabase
          .from('obecnosc')
          .select('zawodnik_id, status')
          .in('zawodnik_id', zawodnikIds),
      ]);

    if (druzynyError) {
      throw new Error(`Nie udało się pobrać drużyn: ${druzynyError.message}`);
    }
    if (wpisyError) {
      throw new Error(`Nie udało się pobrać frekwencji: ${wpisyError.message}`);
    }

    const druzynyMap = new Map((druzyny ?? []).map((druzyna) => [druzyna.id, druzyna]));
    const statystykiMap = new Map<number, Frekwencja>();
    (wpisy ?? []).forEach((wpis) => {
      const stat = statystykiMap.get(wpis.zawodnik_id) ?? { ...PUSTA_FREKWENCJA };
      stat.total += 1;
      if (wpis.status === 'obecny') stat.obecny += 1;
      else if (wpis.status === 'spozniony') stat.spozniony += 1;
      else if (wpis.status === 'usprawiedliwiony') stat.usprawiedliwiony += 1;
      else stat.nieobecny += 1;
      statystykiMap.set(wpis.zawodnik_id, stat);
    });

    const dzieci: MojeDziecko[] = lista.map((zawodnik) => {
      const stat = statystykiMap.get(zawodnik.id) ?? { ...PUSTA_FREKWENCJA };
      const obecniRazem = stat.obecny + stat.spozniony;
      const druzyna = druzynyMap.get(zawodnik.druzyna_id);
      return {
        id: zawodnik.id,
        imie: zawodnik.imie,
        nazwisko: zawodnik.nazwisko,
        numer: zawodnik.numer,
        pozycja: zawodnik.pozycja,
        rocznik: zawodnik.rocznik,
        druzynaId: zawodnik.druzyna_id,
        druzynaNazwa: druzyna?.nazwa ?? 'Drużyna',
        druzynaKolor: druzyna?.kolor ?? 'green',
        frekwencja: {
          ...stat,
          procent: stat.total > 0 ? Math.round((obecniRazem / stat.total) * 100) : 0,
        },
      };
    });

    const { data: treningi, error: treningiError } = await supabase
      .from('treningi')
      .select('id, data, godzina, miejsce, typ, przeciwnik, druzyna_id')
      .in('druzyna_id', druzynaIds)
      .gte('data', getDzisISO())
      .order('data', { ascending: true })
      .order('godzina', { ascending: true })
      .limit(5);

    if (treningiError) {
      throw new Error(`Nie udało się pobrać wydarzeń: ${treningiError.message}`);
    }

    const wydarzenia: NadchodzaceWydarzenie[] = (treningi ?? []).map((trening) => ({
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      miejsce: trening.miejsce,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      druzynaId: trening.druzyna_id,
      druzynaNazwa: druzynyMap.get(trening.druzyna_id)?.nazwa ?? 'Drużyna',
    }));

    return { dzieci, wydarzenia };
  },
);
