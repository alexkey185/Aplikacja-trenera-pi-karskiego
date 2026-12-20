import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthUser } from '@/lib/auth';
import { getDruzyny } from '@/lib/druzyny';
import {
  druzynyZarzadzane,
  graniceMiesiaca,
  obliczPrzegladKlubu,
  tabelaRaportu,
  zbudujRaportFrekwencji,
  zbudujRaportZajec,
  zakresRaportu,
  type DruzynaKlubu,
  type OkresRaportu,
  type PrzegladKlubu,
  type RaportKlubu,
  type RodzajRaportu,
  type WpisAudytu,
  type WydarzenieKlubu,
  type WpisObecnosciKlubu,
  type ZawodnikKlubu,
} from '@/lib/klub';

type Klient = SupabaseClient<Database>;

/** PostgREST ma limit długości URL — listy `in(...)` dzielimy na porcje. */
const ROZMIAR_STRONY = 100;

export function podzielNaStrony<T>(lista: readonly T[], rozmiar = ROZMIAR_STRONY): T[][] {
  const strony: T[][] = [];
  for (let i = 0; i < lista.length; i += rozmiar) {
    strony.push(lista.slice(i, i + rozmiar));
  }
  return strony;
}

/**
 * Kontekst użytkownika w module Klubu: kto to jest i którymi drużynami
 * zarządza (właściciel albo zaproszony `admin`). Funkcje stron i route
 * handlerów sprawdzają `czyKierownik` same — layout `(app)` nie wystarcza,
 * bo rodzic jest z niego przekierowywany, ale trener już nie.
 */
export async function getKontekstKlubu() {
  const [user, druzyny] = await Promise.all([getAuthUser(), getDruzyny()]);
  const zarzadzane = druzynyZarzadzane(druzyny);
  return {
    user,
    druzyny,
    zarzadzane,
    czyKierownik: zarzadzane.length > 0,
  };
}

export async function pobierzZawodnikowKlubu(
  supabase: Klient,
  druzynaIds: readonly string[],
): Promise<ZawodnikKlubu[]> {
  const wynik: ZawodnikKlubu[] = [];
  for (const strona of podzielNaStrony(druzynaIds)) {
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

export async function pobierzWydarzeniaKlubu(
  supabase: Klient,
  druzynaIds: readonly string[],
  odDnia: string,
  doDnia: string,
): Promise<WydarzenieKlubu[]> {
  const wynik: WydarzenieKlubu[] = [];
  for (const strona of podzielNaStrony(druzynaIds)) {
    const { data, error } = await supabase
      .from('treningi')
      .select('id, druzyna_id, data, godzina, typ')
      .in('druzyna_id', strona)
      .gte('data', odDnia)
      .lte('data', doDnia)
      .order('data', { ascending: true });
    if (error) throw new Error(`Nie udało się pobrać wydarzeń: ${error.message}`);
    wynik.push(...(data ?? []));
  }
  return wynik;
}

export async function pobierzObecnosciKlubu(
  supabase: Klient,
  wydarzenieIds: readonly number[],
): Promise<WpisObecnosciKlubu[]> {
  if (wydarzenieIds.length === 0) return [];
  const wynik: WpisObecnosciKlubu[] = [];
  for (const strona of podzielNaStrony(wydarzenieIds)) {
    const { data, error } = await supabase
      .from('obecnosc')
      .select('trening_id, zawodnik_id, status')
      .in('trening_id', strona);
    if (error) throw new Error(`Nie udało się pobrać obecności: ${error.message}`);
    wynik.push(...(data ?? []));
  }
  return wynik;
}

export async function pobierzZawodnikowZKontem(
  supabase: Klient,
  zawodnikIds: readonly number[],
): Promise<number[]> {
  if (zawodnikIds.length === 0) return [];
  const znalezione = new Set<number>();
  for (const strona of podzielNaStrony(zawodnikIds)) {
    const { data, error } = await supabase
      .from('zawodnik_opiekunowie')
      .select('zawodnik_id')
      .in('zawodnik_id', strona);
    if (error) throw new Error(`Nie udało się pobrać kont rodziców: ${error.message}`);
    for (const wiersz of data ?? []) znalezione.add(wiersz.zawodnik_id);
  }
  return [...znalezione];
}

/** Przegląd klubu za wybrany miesiąc (KPI + tabela roczników + braki). */
export async function pobierzPrzegladKlubu({
  zarzadzane,
  miesiac,
  dzis,
}: {
  zarzadzane: readonly DruzynaKlubu[];
  miesiac: string;
  dzis: string;
}): Promise<PrzegladKlubu> {
  const supabase = await createClient();
  const druzynaIds = zarzadzane.map((druzyna) => druzyna.id);
  const granice = graniceMiesiaca(miesiac);
  const od = granice.od;
  const gornaGranica = granice.do < dzis ? granice.do : dzis;

  const [zawodnicy, wydarzenia] = await Promise.all([
    pobierzZawodnikowKlubu(supabase, druzynaIds),
    pobierzWydarzeniaKlubu(supabase, druzynaIds, od, gornaGranica),
  ]);

  const [obecnosci, zawodnicyZKontem] = await Promise.all([
    pobierzObecnosciKlubu(
      supabase,
      wydarzenia.map((w) => w.id),
    ),
    pobierzZawodnikowZKontem(
      supabase,
      zawodnicy.map((z) => z.id),
    ),
  ]);

  return obliczPrzegladKlubu({
    druzyny: zarzadzane,
    zawodnicy,
    wydarzenia,
    obecnosci,
    zawodnicyZKontem,
    miesiac,
    dzis,
  });
}

/**
 * Raport klubu (frekwencja albo zajęcia) dla wybranych filtrów.
 *
 * `druzynaId` musi należeć do `druzyny` (lista zarządzanych) — sprawdzenie
 * robi wywołujący (strona/route), tutaj traktujemy je jako filtr zakresu.
 * RLS i tak nie wpuściłoby danych obcej drużyny, ale jawny filtr daje
 * czytelny błąd zamiast pustej tabeli.
 */
export async function pobierzRaportKlubu({
  druzyny,
  druzynaId,
  okres,
  miesiac,
  rodzaj,
  dzis,
}: {
  druzyny: readonly DruzynaKlubu[];
  druzynaId: string | null;
  okres: OkresRaportu;
  miesiac: string | null;
  rodzaj: RodzajRaportu;
  dzis: string;
}): Promise<RaportKlubu> {
  const wybrane = druzynaId
    ? druzyny.filter((druzyna) => druzyna.id === druzynaId)
    : druzyny;
  if (druzynaId && wybrane.length === 0) {
    throw new Error('Brak dostępu do wybranej drużyny.');
  }

  const supabase = await createClient();
  const zakres = zakresRaportu(okres, miesiac, dzis);
  const gornaGranica = zakres.do < dzis ? zakres.do : dzis;
  const druzynaIds = wybrane.map((druzyna) => druzyna.id);

  const [zawodnicy, wydarzenia] = await Promise.all([
    pobierzZawodnikowKlubu(supabase, druzynaIds),
    pobierzWydarzeniaKlubu(supabase, druzynaIds, zakres.od, gornaGranica),
  ]);
  const obecnosci = await pobierzObecnosciKlubu(
    supabase,
    wydarzenia.map((w) => w.id),
  );

  const filtr = { druzynaId, od: zakres.od, do: zakres.do, dzis };
  const dane = { druzyny: wybrane, zawodnicy, wydarzenia, obecnosci };
  const frekwencja = rodzaj === 'frekwencja' ? zbudujRaportFrekwencji(dane, filtr) : [];
  const zajecia = rodzaj === 'zajecia' ? zbudujRaportZajec(dane, filtr) : [];

  return {
    rodzaj,
    etykietaOkresu: zakres.etykieta,
    od: zakres.od,
    do: zakres.do,
    tabela: tabelaRaportu(rodzaj, frekwencja, zajecia),
  };
}

/** Ostatnie zdarzenia z dziennika zmian — tylko dla zarządzanych drużyn (RPC). */
export async function pobierzDziennikZmian(
  druzynaIds: readonly string[],
  limit = 100,
): Promise<WpisAudytu[]> {
  if (druzynaIds.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_club_audit_log', {
    p_druzyna_ids: [...druzynaIds],
    p_limit: limit,
  });
  if (error) throw new Error(`Nie udało się pobrać dziennika zmian: ${error.message}`);

  return (data ?? []).map((wpis) => ({
    id: wpis.id,
    user_id: wpis.user_id,
    action: wpis.action,
    entity_type: wpis.entity_type,
    entity_id: wpis.entity_id,
    details: (wpis.details ?? null) as Record<string, unknown> | null,
    created_at: wpis.created_at,
  }));
}

export type KierownikDruzyny = {
  userId: string;
  email: string | null;
  name: string | null;
};

export type DruzynaDoPrzekazania = {
  id: string;
  nazwa: string;
  kierownicy: KierownikDruzyny[];
};

/**
 * Drużyny, których użytkownik jest WŁAŚCICIELEM i które mają co najmniej
 * jednego aktywnego kierownika (zaproszonego `admina`) — tylko takie można
 * przekazać. `getDruzyny()` celowo nie zwraca `user_id`, więc ownership
 * czytamy osobnym lekkim zapytaniem po ID zarządzanych drużyn.
 */
export async function pobierzDruzynyDoPrzekazania(
  userId: string,
  zarzadzane: readonly DruzynaKlubu[],
): Promise<DruzynaDoPrzekazania[]> {
  const ids = zarzadzane.map((druzyna) => druzyna.id);
  if (ids.length === 0) return [];
  const supabase = await createClient();

  const { data: wlascicielstwa, error: bladWlascicielstw } = await supabase
    .from('druzyny')
    .select('id, user_id')
    .in('id', ids);
  if (bladWlascicielstw) {
    throw new Error(`Nie udało się sprawdzić właścicieli drużyn: ${bladWlascicielstw.message}`);
  }
  const wlasneIds = new Set(
    (wlascicielstwa ?? []).filter((d) => d.user_id === userId).map((d) => d.id),
  );
  if (wlasneIds.size === 0) return [];

  const { data: czlonkowie, error: bladCzlonkow } = await supabase
    .from('druzyna_czlonkowie')
    .select('druzyna_id, user_id, email, rola')
    .in('druzyna_id', [...wlasneIds])
    .eq('rola', 'admin')
    .not('user_id', 'is', null);
  if (bladCzlonkow) {
    throw new Error(`Nie udało się pobrać kierowników drużyn: ${bladCzlonkow.message}`);
  }

  const admin = createAdminClient();
  const daneUzytkownikow = new Map<string, { email: string | null; name: string | null }>();
  const unikalneId = [
    ...new Set(
      (czlonkowie ?? [])
        .map((czlonek) => czlonek.user_id)
        .filter((id): id is string => typeof id === 'string' && id !== userId),
    ),
  ];
  await Promise.all(
    unikalneId.map(async (id) => {
      const { data, error } = await admin.auth.admin.getUserById(id);
      if (error || !data.user) {
        daneUzytkownikow.set(id, { email: null, name: null });
        return;
      }
      const metadata = data.user.user_metadata as Record<string, unknown>;
      const imie = typeof metadata.imie === 'string' ? metadata.imie.trim() : '';
      const nazwisko = typeof metadata.nazwisko === 'string' ? metadata.nazwisko.trim() : '';
      const pelne = typeof metadata.full_name === 'string' ? metadata.full_name.trim() : '';
      daneUzytkownikow.set(id, {
        email: data.user.email ?? null,
        name: [imie, nazwisko].filter(Boolean).join(' ') || pelne || null,
      });
    }),
  );

  return zarzadzane
    .filter((druzyna) => wlasneIds.has(druzyna.id))
    .map((druzyna) => {
      const kierownicy = (czlonkowie ?? [])
        .filter(
          (czlonek) =>
            czlonek.druzyna_id === druzyna.id &&
            typeof czlonek.user_id === 'string' &&
            czlonek.user_id !== userId,
        )
        .map((czlonek) => {
          const userIdCzlonka = czlonek.user_id as string;
          const dane = daneUzytkownikow.get(userIdCzlonka);
          return {
            userId: userIdCzlonka,
            email: dane?.email ?? czlonek.email ?? null,
            name: dane?.name ?? null,
          };
        });
      return { id: druzyna.id, nazwa: druzyna.nazwa, kierownicy };
    })
    .filter((druzyna) => druzyna.kierownicy.length > 0);
}
