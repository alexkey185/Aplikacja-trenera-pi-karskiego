import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { daneProfilu } from './profil';
import type { WydarzenieStat, WpisStat, ZawodnikStat } from './statystyki-obliczenia';

type Klient = SupabaseClient<Database>;

/** PostgREST ma limit długości URL — listy `in(...)` dzielimy na porcje. */
const ROZMIAR_STRONY = 100;
/** Domyślny limit wierszy PostgREST — stronicujemy, żeby nic nie ucięło. */
const ROZMIAR_STRONY_WIERSZY = 1000;

function podziel<T>(lista: readonly T[], rozmiar = ROZMIAR_STRONY): T[][] {
  const strony: T[][] = [];
  for (let i = 0; i < lista.length; i += rozmiar) strony.push(lista.slice(i, i + rozmiar));
  return strony;
}

export type DaneStatystyk = {
  zawodnicy: ZawodnikStat[];
  wydarzenia: WydarzenieStat[];
  obecnosci: WpisStat[];
  /** ID zawodników, którzy mają choć jednego opiekuna w `zawodnik_opiekunowie`. */
  zawodnicyZKontem: number[];
  /** Najstarsze wydarzenie w bazie (dowolny typ) — granica nawigacji okresów. */
  najstarszaData: string | null;
};

async function pobierzZawodnikow(
  supabase: Klient,
  druzynaIds: readonly string[],
): Promise<ZawodnikStat[]> {
  const wynik: ZawodnikStat[] = [];
  for (const strona of podziel(druzynaIds)) {
    const { data, error } = await supabase
      .from('zawodnicy')
      .select('id, imie, nazwisko, druzyna_id')
      .in('druzyna_id', strona)
      .order('nazwisko', { ascending: true });
    if (error) throw new Error(`Nie udało się pobrać zawodników: ${error.message}`);
    wynik.push(...(data ?? []));
  }
  return wynik;
}

async function pobierzWydarzenia(
  supabase: Klient,
  druzynaIds: readonly string[],
  odDnia: string,
  doDnia: string,
): Promise<WydarzenieStat[]> {
  const wynik: WydarzenieStat[] = [];
  for (const strona of podziel(druzynaIds)) {
    const { data, error } = await supabase
      .from('treningi')
      .select('id, druzyna_id, data, godzina, typ')
      .in('druzyna_id', strona)
      .gte('data', odDnia)
      .lte('data', doDnia)
      .order('data', { ascending: true })
      .order('godzina', { ascending: true });
    if (error) throw new Error(`Nie udało się pobrać wydarzeń: ${error.message}`);
    wynik.push(...(data ?? []));
  }
  return wynik;
}

async function pobierzNajstarszaDate(
  supabase: Klient,
  druzynaIds: readonly string[],
): Promise<string | null> {
  if (druzynaIds.length === 0) return null;
  let najstarsza: string | null = null;
  for (const strona of podziel(druzynaIds)) {
    const { data, error } = await supabase
      .from('treningi')
      .select('data')
      .in('druzyna_id', strona)
      .order('data', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Nie udało się sprawdzić historii wydarzeń: ${error.message}`);
    if (data?.data && (!najstarsza || data.data < najstarsza)) najstarsza = data.data;
  }
  return najstarsza;
}

/**
 * Obecności dla listy wydarzeń — z paginacją po `id` (porcje po 100 zajęć,
 * każda strona po 1000 wierszy). Bez tego roczny zestaw klubu (kilka drużyn ×
 * kilkudziesięciu zawodników) cicho ucinałby się na limicie PostgREST i
 * procenty wyszłyby zaniżone.
 */
async function pobierzObecnosci(
  supabase: Klient,
  wydarzenieIds: readonly number[],
): Promise<WpisStat[]> {
  if (wydarzenieIds.length === 0) return [];
  const wynik: WpisStat[] = [];
  for (const paczka of podziel(wydarzenieIds)) {
    let odIndeksu = 0;
    for (;;) {
      const { data, error } = await supabase
        .from('obecnosc')
        .select('trening_id, zawodnik_id, status')
        .in('trening_id', paczka)
        .order('id', { ascending: true })
        .range(odIndeksu, odIndeksu + ROZMIAR_STRONY_WIERSZY - 1);
      if (error) throw new Error(`Nie udało się pobrać obecności: ${error.message}`);
      const wiersze = data ?? [];
      wynik.push(...wiersze);
      if (wiersze.length < ROZMIAR_STRONY_WIERSZY) break;
      odIndeksu += ROZMIAR_STRONY_WIERSZY;
    }
  }
  return wynik;
}

async function pobierzZawodnikowZKontem(
  supabase: Klient,
  zawodnikIds: readonly number[],
): Promise<number[]> {
  if (zawodnikIds.length === 0) return [];
  const znalezione = new Set<number>();
  for (const paczka of podziel(zawodnikIds)) {
    let odIndeksu = 0;
    for (;;) {
      const { data, error } = await supabase
        .from('zawodnik_opiekunowie')
        .select('zawodnik_id, id')
        .in('zawodnik_id', paczka)
        .order('id', { ascending: true })
        .range(odIndeksu, odIndeksu + ROZMIAR_STRONY_WIERSZY - 1);
      if (error) throw new Error(`Nie udało się pobrać kont rodziców: ${error.message}`);
      const wiersze = data ?? [];
      for (const wiersz of wiersze) znalezione.add(wiersz.zawodnik_id);
      if (wiersze.length < ROZMIAR_STRONY_WIERSZY) break;
      odIndeksu += ROZMIAR_STRONY_WIERSZY;
    }
  }
  return [...znalezione];
}

/**
 * Jedno pobranie danych dla całego ekranu / wydruku (zakres drużyn + zakres dat).
 * Zapytania idą równolegle i bez N+1: zawodnicy, wydarzenia i najstarsza data
 * startują razem, potem obecności i konta rodziców.
 */
export async function pobierzDaneStatystyk({
  druzynaIds,
  od,
  doDnia,
}: {
  druzynaIds: readonly string[];
  od: string;
  doDnia: string;
}): Promise<DaneStatystyk> {
  if (druzynaIds.length === 0) {
    return {
      zawodnicy: [],
      wydarzenia: [],
      obecnosci: [],
      zawodnicyZKontem: [],
      najstarszaData: null,
    };
  }
  const supabase = await createClient();

  const [zawodnicy, wydarzenia, najstarszaData] = await Promise.all([
    pobierzZawodnikow(supabase, druzynaIds),
    pobierzWydarzenia(supabase, druzynaIds, od, doDnia),
    pobierzNajstarszaDate(supabase, druzynaIds),
  ]);

  const [obecnosci, zawodnicyZKontem] = await Promise.all([
    pobierzObecnosci(
      supabase,
      wydarzenia.map((w) => w.id),
    ),
    pobierzZawodnikowZKontem(
      supabase,
      zawodnicy.map((z) => z.id),
    ),
  ]);

  return { zawodnicy, wydarzenia, obecnosci, zawodnicyZKontem, najstarszaData };
}

/**
 * Imiona i nazwiska trenerów zarządzanych drużyn (owner + zaproszeni
 * `trener`/`admin`). Metadane kont są tylko w Auth, dlatego idziemy przez
 * Admin API — tak samo jak ustawienia drużyny i moduł Klubu. Błąd nie może
 * wywalić statystyk: wtedy trener zostaje pusty („—” w tabeli i PDF).
 */
export async function pobierzTrenerowDruzyn(
  druzyny: readonly { id: string }[],
): Promise<Record<string, string | null>> {
  if (druzyny.length === 0) return {};
  try {
    const admin = createAdminClient();
    const ids = druzyny.map((druzyna) => druzyna.id);

    const [{ data: wlasciciele, error: bladWlascicieli }, { data: czlonkowie, error: bladCzlonkow }] =
      await Promise.all([
        admin.from('druzyny').select('id, user_id').in('id', ids),
        admin
          .from('druzyna_czlonkowie')
          .select('druzyna_id, rola, user_id, email')
          .in('druzyna_id', ids)
          .in('rola', ['admin', 'trener']),
      ]);
    if (bladWlascicieli) throw new Error(bladWlascicieli.message);
    if (bladCzlonkow) throw new Error(bladCzlonkow.message);

    const userIds = new Set<string>();
    for (const wiersz of wlasciciele ?? []) if (wiersz.user_id) userIds.add(wiersz.user_id);
    for (const wiersz of czlonkowie ?? []) if (wiersz.user_id) userIds.add(wiersz.user_id);

    const nazwy = new Map<string, string | null>();
    await Promise.all(
      [...userIds].map(async (userId) => {
        try {
          const { data, error } = await admin.auth.admin.getUserById(userId);
          if (error || !data.user) {
            nazwy.set(userId, null);
            return;
          }
          const profil = daneProfilu(data.user.user_metadata as Record<string, unknown>);
          const pelne = [profil.imie, profil.nazwisko].filter(Boolean).join(' ');
          nazwy.set(userId, pelne || data.user.email || null);
        } catch {
          nazwy.set(userId, null);
        }
      }),
    );

    const wynik: Record<string, string | null> = {};
    for (const druzyna of druzyny) {
      const wlasciciel = (wlasciciele ?? []).find((w) => w.id === druzyna.id);
      const sklad = (czlonkowie ?? []).filter((c) => c.druzyna_id === druzyna.id);
      const trenerzy = sklad
        .filter((c) => c.rola === 'trener' && c.user_id && c.user_id !== wlasciciel?.user_id)
        .map((c) => (c.user_id ? nazwy.get(c.user_id) : null))
        .filter((nazwa): nazwa is string => Boolean(nazwa));
      const nazwaWlasciciela = wlasciciel?.user_id ? nazwy.get(wlasciciel.user_id) : null;
      const kandydaci = [...new Set([...trenerzy, ...(nazwaWlasciciela ? [nazwaWlasciciela] : [])])];
      const zEmaila = sklad.map((c) => c.email).find((email): email is string => Boolean(email));
      wynik[druzyna.id] = kandydaci.length > 0 ? kandydaci.join(', ') : (zEmaila ?? null);
    }
    return wynik;
  } catch (blad) {
    console.error('[statystyki] trenerzy drużyn:', blad);
    return {};
  }
}