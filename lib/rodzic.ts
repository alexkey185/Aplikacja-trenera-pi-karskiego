import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { buildISO, daysInMonth, getDzisISO } from '@/lib/dates';
import {
  jestStatusemDeklaracji,
  ostatniZapis,
  type RozstrzygniecieFrekwencji,
  type StatusDeklaracji,
} from '@/lib/deklaracje';
import { getWpisyObecnosci, type WpisObecnosciWydarzenia } from '@/lib/deklaracje-trener';
import { sortujOkresy, type OkresWolny } from '@/lib/okresy-wolne';
import { naStatusObecnosci } from '@/lib/statusy-obecnosci';
import type { Ogloszenie } from '@/lib/ogloszenia';

// ═══════════════════════════════════════════════════════════════
// Panel rodzica — dane widoczne dla zalogowanego opiekuna.
// Rodzic widzi wyłącznie swoje dzieci (RLS: players_select_parent)
// i treningi drużyn, do których ma członkostwo 'rodzic'.
// ═══════════════════════════════════════════════════════════════

export type Frekwencja = {
  /** Tylko dwa stany — patrz `lib/statusy-obecnosci`. */
  obecny: number;
  nieobecny: number;
  total: number;
  procent: number;
};

/**
 * Dziecko opiekuna wraz z drużyną. Wspólny, cache'owany w obrębie żądania
 * zestaw danych dla layoutu `(rodzic)`, kalendarza i panelu — dzięki temu
 * `zawodnik_opiekunowie` i `druzyny` są odpytywane tylko raz na żądanie HTTP.
 */
export type DzieckoRodzica = {
  id: number;
  imie: string;
  nazwisko: string;
  numer: number | null;
  pozycja: string | null;
  rocznik: number | null;
  druzynaId: string;
  druzynaNazwa: string;
  druzynaKolor: string;
  /** Herb drużyny z publicznego bucketa `club-logos` — `null`, gdy klub go nie wgrał. */
  druzynaLogoUrl: string | null;
};

export type MojeDziecko = DzieckoRodzica & {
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
  /**
   * Notatka trenera do wydarzenia (`treningi.notatki`). W formularzu trenera
   * podpisana „Informacja dla rodziców / notatka”, bo od 2026-12-25 rodzic
   * naprawdę ją widzi (panel, karta dziecka, kalendarz). Wcześniej kolumna nie
   * była czytana w `app/(rodzic)/**` — „Zbiórka 17:30” nie docierało do rodzica.
   */
  notatki: string | null;
  /**
   * Trener odwołał zajęcia. Wydarzenie zostaje na liście (rodzic musi wiedzieć,
   * że trening się nie odbędzie), ale z plakietką ODWOŁANE, bez przycisków
   * deklaracji — patrz `PlakietkaOdwolane` i `app/(rodzic)/rodzic/page.tsx`.
   */
  odwolany: boolean;
  /** Powód odwołania podany przez trenera (opcjonalny). */
  powodOdwolania: string | null;
  /**
   * Opcjonalny czas trwania w minutach (`treningi.czas_trwania_min`).
   * `null` = brak — rodzic widzi wtedy samą godzinę startu (`17:00`), a przy
   * ustawionej wartości przedział (`17:00–18:30`) przez
   * `formatujPrzedzialGodzin()`. W bazie trzymamy minuty, nie godzinę końca,
   * więc zmiana godziny startu sama przelicza przedział.
   */
  czasTrwaniaMin: number | null;
};

/** Stan obecności jednego dziecka na jednym wydarzeniu (panel rodzica). */
export type DzieckoNaWydarzeniu = {
  zawodnikId: number;
  imie: string;
  /** Id deklaracji rodzica (`deklaracje_obecnosci`) albo `null`, gdy brak odpowiedzi. */
  deklaracjaId: string | null;
  status: StatusDeklaracji | null;
  /** Powód nieobecności — tylko przy `status = 'nieobecny'`. */
  powod: string | null;
  /**
   * Widoczny status = ostatni zapis, obojętnie kto go zrobił (`ostatniZapis`).
   * Bez tego panel pokazywał samą deklarację rodzica, choć trener mógł już
   * zapisać coś innego na liście obecności — i rodzic nie miał o tym pojęcia.
   */
  widoczny: RozstrzygniecieFrekwencji | null;
};

/**
 * Wydarzenie z listy „Najbliższe wydarzenia” razem z dziećmi opiekuna, których
 * dotyczy (ta sama drużyna).
 *
 * Bez tego rodzic musiałby wejść w kartę zawodnika, żeby odpowiedzieć na
 * pytanie „będzie czy nie” — a robi to w biegu, przed treningiem. Panel dostaje
 * więc komplet danych do deklaracji jednym kliknięciem.
 */
export type WydarzenieRodzica = NadchodzaceWydarzenie & {
  dzieci: DzieckoNaWydarzeniu[];
};

const PUSTA_FREKWENCJA: Frekwencja = {
  obecny: 0,
  nieobecny: 0,
  total: 0,
  procent: 0,
};

/**
 * Runda 1 dla całego panelu rodzica: opieka + zawodnik + drużyna w JEDNYM
 * zapytaniu PostgREST. Funkcja jest `cache()`-owana per żądanie HTTP, więc
 * layout `(rodzic)`, `getRodzicPanel` i `getRodzicKalendarz` korzystają z tego
 * samego wyniku — `zawodnik_opiekunowie` i `druzyny` pytamy tylko raz.
 */
export const getDzieciRodzica = cache(async (): Promise<DzieckoRodzica[]> => {
  const userId = await getAuthUserId();
  if (!userId) return [];

  const supabase = await createClient();

  const { data: opieki, error: opiekiError } = await supabase
    .from('zawodnik_opiekunowie')
    .select(
      'zawodnik:zawodnicy!inner(id, imie, nazwisko, numer, pozycja, rocznik, druzyna_id, druzyna:druzyny(id, nazwa, rocznik, kolor, logo_url))',
    )
    .eq('user_id', userId);

  if (opiekiError) {
    throw new Error(`Nie udało się pobrać powiązań z dziećmi: ${opiekiError.message}`);
  }

  type ZawodnikZDruzyna = {
    id: number;
    imie: string;
    nazwisko: string;
    numer: number | null;
    pozycja: string | null;
    rocznik: number | null;
    druzyna_id: string;
    druzyna: {
      id: string;
      nazwa: string;
      rocznik: number | null;
      kolor: string;
      logo_url: string | null;
    } | null;
  };

  // Ten sam zawodnik nie może trafić na listę dwa razy (klucz tabeli to
  // `(zawodnik_id, user_id)`, ale deduplikacja jest tańsza niż zaufanie).
  const wedlugId = new Map<number, ZawodnikZDruzyna>();
  for (const opieka of (opieki ?? []) as unknown as Array<{ zawodnik: ZawodnikZDruzyna | null }>) {
    if (opieka.zawodnik) wedlugId.set(opieka.zawodnik.id, opieka.zawodnik);
  }

  // Kolejność jak wcześniej (`order nazwisko`), tylko sortowana lokalnie —
  // PostgREST nie sortuje po zagnieżdżonym zasobie.
  const lista = [...wedlugId.values()].sort((a, b) =>
    a.nazwisko.localeCompare(b.nazwisko, 'pl'),
  );

  return lista.map((zawodnik) => {
    const druzyna = zawodnik.druzyna;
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
      druzynaLogoUrl: druzyna?.logo_url ?? null,
    };
  });
});

export const getRodzicPanel = cache(
  async (): Promise<{
    dzieci: MojeDziecko[];
    wydarzenia: WydarzenieRodzica[];
    ogloszenia: Ogloszenie[];
  }> => {
    const lista = await getDzieciRodzica();
    if (lista.length === 0) return { dzieci: [], wydarzenia: [], ogloszenia: [] };

    const supabase = await createClient();

    const zawodnikIds = lista.map((zawodnik) => zawodnik.id);
    const druzynaIds = Array.from(new Set(lista.map((zawodnik) => zawodnik.druzynaId)));

    // Drużyny są już w wyniku `getDzieciRodzica()` — nie ma po co pytać o nie
    // drugi raz. Mapa zachowuje kształt używany przez resztę funkcji.
    const druzynyMap = new Map<
      string,
      { id: string; nazwa: string; kolor: string; logo_url: string | null }
    >();
    for (const zawodnik of lista) {
      druzynyMap.set(zawodnik.druzynaId, {
        id: zawodnik.druzynaId,
        nazwa: zawodnik.druzynaNazwa,
        kolor: zawodnik.druzynaKolor,
        logo_url: zawodnik.druzynaLogoUrl,
      });
    }

    // „Najbliższe zajęcia” to zajęcia, które jeszcze się nie zaczęły.
    // Wcześniej filtr brał `.gte('data', dziś)`, więc po 18:00 nadal pojawiały
    // się dzisiejsze treningi z 18:00 — i zajmowały miejsca w limicie,
    // wypychając z listy to, co rzeczywiście jest przed nami.
    const terazGodzina = new Date().toTimeString().slice(0, 5);

    // Trzy niezależne odczyty (frekwencja, wydarzenia, ogłoszenia) potrzebują
    // wyłącznie `zawodnikIds`/`druzynaIds` z rundy 1, więc lecą jednym `Promise.all`.
    const [
      { data: wpisy, error: wpisyError },
      { data: treningi, error: treningiError },
      { data: ogloszeniaWiersze, error: ogloszeniaError },
    ] = await Promise.all([
      supabase.from('obecnosc').select('zawodnik_id, status').in('zawodnik_id', zawodnikIds),
      supabase
        .from('treningi')
        .select('id, data, godzina, miejsce, typ, przeciwnik, notatki, druzyna_id, odwolany, powod_odwolania, czas_trwania_min')
        .in('druzyna_id', druzynaIds)
        .or(`data.gt.${getDzisISO()},and(data.eq.${getDzisISO()},godzina.gte.${terazGodzina})`)
        .order('data', { ascending: true })
        .order('godzina', { ascending: true })
        // Panel rodzica pokazuje ZAWSZE 3 najbliższe wydarzenia — limit
        // zapytania równa się liczbie kart, więc nie pobieramy (ani nie
        // dociągamy deklaracji i wpisów trenera) dla pozycji spoza listy.
        .limit(3),
      // Ogłoszenia drużyn dzieci — maks. 3 aktywne na panelu, ale pobieramy
      // zapas na wypadek, gdy rodzic ma dzieci w kilku drużynach.
      supabase
        .from('ogloszenia')
        .select('id, druzyna_id, autor_id, tresc, wygasa_at, created_at')
        .in('druzyna_id', druzynaIds)
        .or(`wygasa_at.is.null,wygasa_at.gt.${new Date().toISOString()}`)
        .order('created_at', { ascending: false })
        .limit(9),
    ]);

    if (wpisyError) {
      throw new Error(`Nie udało się pobrać frekwencji: ${wpisyError.message}`);
    }
    if (treningiError) {
      throw new Error(`Nie udało się pobrać wydarzeń: ${treningiError.message}`);
    }
    // Ogłoszenia są dodatkiem — brak dostępu (np. stara baza) nie może wywalić
    // całego panelu rodzica.
    if (ogloszeniaError) {
      console.error('[getRodzicPanel] ogłoszenia:', ogloszeniaError.message);
    }

    const ogloszenia: Ogloszenie[] = (ogloszeniaWiersze ?? []).map((wiersz) => ({
      id: wiersz.id,
      druzynaId: wiersz.druzyna_id,
      druzynaNazwa: druzynyMap.get(wiersz.druzyna_id)?.nazwa ?? 'Drużyna',
      tresc: wiersz.tresc,
      wygasaAt: wiersz.wygasa_at,
      createdAt: wiersz.created_at,
      autorId: wiersz.autor_id,
    }));

    const statystykiMap = new Map<number, Frekwencja>();
    (wpisy ?? []).forEach((wpis) => {
      const stat = statystykiMap.get(wpis.zawodnik_id) ?? { ...PUSTA_FREKWENCJA };
      stat.total += 1;
      if (naStatusObecnosci(wpis.status) === 'obecny') stat.obecny += 1;
      else stat.nieobecny += 1;
      statystykiMap.set(wpis.zawodnik_id, stat);
    });

    const dzieci: MojeDziecko[] = lista.map((zawodnik) => {
      const stat = statystykiMap.get(zawodnik.id) ?? { ...PUSTA_FREKWENCJA };
      const druzyna = druzynyMap.get(zawodnik.druzynaId);
      return {
        id: zawodnik.id,
        imie: zawodnik.imie,
        nazwisko: zawodnik.nazwisko,
        numer: zawodnik.numer,
        pozycja: zawodnik.pozycja,
        rocznik: zawodnik.rocznik,
        druzynaId: zawodnik.druzynaId,
        druzynaNazwa: druzyna?.nazwa ?? 'Drużyna',
        druzynaKolor: druzyna?.kolor ?? 'green',
        druzynaLogoUrl: druzyna?.logo_url ?? null,
        frekwencja: {
          ...stat,
          procent: stat.total > 0 ? Math.round((stat.obecny / stat.total) * 100) : 0,
        },
      };
    });

    // Deklaracje dotyczą wyłącznie wydarzeń z listy — bez tego panel nie wie,
    // że rodzic już odpowiedział, i pokazywałby neutralne przyciski drugi raz.
    //
    // Wpisy trenera dla tych samych zajęć są potrzebne równie natychmiast:
    // rodzic musi wiedzieć, kiedy na liście obecności widać już nowszy zapis
    // trenera, a nie jego zgłoszenie (widoczny jest zawsze ostatni zapis,
    // niezależnie od autora). Oba odczyty są niezależne, więc idą równolegle —
    // wcześniej drugi czekał na pierwszy i dokładał kolejny round-trip.
    const idsWydarzen = (treningi ?? []).map((trening) => trening.id);

    const [{ data: deklaracje, error: deklaracjeError }, wpisyTrenera] = await Promise.all([
      idsWydarzen.length
        ? supabase
            .from('deklaracje_obecnosci')
            .select('id, zawodnik_id, trening_id, status, powod, updated_at')
            .in('trening_id', idsWydarzen)
            .in('zawodnik_id', zawodnikIds)
        : Promise.resolve({ data: [], error: null }),
      getWpisyObecnosci(idsWydarzen),
    ]);

    if (deklaracjeError) {
      throw new Error(`Nie udało się pobrać deklaracji obecności: ${deklaracjeError.message}`);
    }

    const wydarzenia: WydarzenieRodzica[] = (treningi ?? []).map((trening) => ({
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      miejsce: trening.miejsce,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      notatki: trening.notatki,
      odwolany: trening.odwolany,
      powodOdwolania: trening.powod_odwolania,
      czasTrwaniaMin: trening.czas_trwania_min,
      druzynaId: trening.druzyna_id,
      druzynaNazwa: druzynyMap.get(trening.druzyna_id)?.nazwa ?? 'Drużyna',
      dzieci: lista
        .filter((zawodnik) => zawodnik.druzynaId === trening.druzyna_id)
        .map((zawodnik) => {
          const deklaracja = (deklaracje ?? []).find(
            (wpis) => wpis.zawodnik_id === zawodnik.id && wpis.trening_id === trening.id,
          );
          const wpisTrenera = wpisyTrenera.find(
            (wpis) => wpis.zawodnik_id === zawodnik.id && wpis.trening_id === trening.id,
          );
          // Kolejność zapisu rozstrzyga, co widać: deklaracja rodzica albo
          // nowszy wpis trenera. Ten sam zawodnik liczy się raz.
          const widoczny = ostatniZapis({
            trenera: wpisTrenera ?? null,
            rodzica: deklaracja
              ? { status: deklaracja.status, zapisano: deklaracja.updated_at }
              : null,
          });
          return {
            zawodnikId: zawodnik.id,
            imie: zawodnik.imie,
            deklaracjaId: deklaracja?.id ?? null,
            status:
              deklaracja && jestStatusemDeklaracji(deklaracja.status) ? deklaracja.status : null,
            powod: deklaracja?.powod ?? null,
            widoczny,
          };
        }),
    }));

    return { dzieci, wydarzenia, ogloszenia };
  },
);

// ═══════════════════════════════════════════════════════════════
// F2 — karta dziecka (/rodzic/dziecko/[id])
// F3 — odczyt zgłoszeń nieobecności
// ═══════════════════════════════════════════════════════════════

export type WpisHistorii = {
  treningId: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  status: string;
  /** Opcjonalny czas trwania w minutach (`null` = brak) — patrz `NadchodzaceWydarzenie`. */
  czasTrwaniaMin: number | null;
};

/** Deklaracja rodzica widziana na karcie dziecka. */
export type DeklaracjaDziecka = {
  id: string;
  treningId: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  /** Opcjonalny czas trwania w minutach (`null` = brak) — patrz `NadchodzaceWydarzenie`. */
  czasTrwaniaMin: number | null;
  status: StatusDeklaracji;
  powod: string | null;
  zgloszonoAt: string;
  /** ISO ostatniego zapisu rodzica — rozstrzyga z wpisem trenera, kto jest nowszy. */
  zapisanoAt: string;
  /**
   * Widoczny status = ostatni zapis (`ostatniZapis`), czyli to samo, co stoi na
   * liście obecności trenera. Trener może poprawić zgłoszenie rodzica po
   * fakcie — bez tego pola karta dziecka pokazywała samo zgłoszenie i rodzic
   * widział „Obecny”, gdy u trenera było już „Nieobecny”.
   */
  widoczny: RozstrzygniecieFrekwencji | null;
};

/** Najbliższe zajęcia dziecka z widocznym statusem (ostatni zapis: trener lub rodzic). */
export type NadchodzaceDziecka = NadchodzaceWydarzenie & {
  /**
   * Status z ostatniego zapisu. Trener mógł odhaczyć obecność po deklaracji
   * rodzica — karta dziecka musi pokazać jego wpis, bo to on jest widoczny
   * na liście obecności.
   */
  widoczny: RozstrzygniecieFrekwencji | null;
};

export type DzieckoSzczegoly = {
  dziecko: MojeDziecko;
  historia: WpisHistorii[];
  deklaracje: DeklaracjaDziecka[];
  nadchodzace: NadchodzaceDziecka[];
};

type TreningRow = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  czas_trwania_min: number | null;
};

/** Wiersz joinu `obecnosc -> treningi` (join `!inner` w runtime to pojedynczy obiekt). */
type WpisZTreningiem = { status: string; trening_id: number; trening: TreningRow | null };

/** Klucz sortowania wydarzeń: ISO data + godzina (HH:MM). */
export function kluczWydarzenia(data: string, godzina: string): string {
  return `${data}T${godzina.slice(0, 5)}`;
}

/**
 * Pełne dane jednego dziecka: karta + historia obecności + zgłoszenia
 * nieobecności + najbliższe zajęcia.
 *
 * Zwraca `null`, gdy zawodnik nie jest dzieckiem zalogowanego opiekuna —
 * `getRodzicPanel()` widzi wyłącznie własne dzieci (RLS `players_select_parent`),
 * więc sprawdzenie listy wystarcza za kontrolę dostępu.
 */
export const getDzieckoSzczegoly = cache(
  async (zawodnikId: number): Promise<DzieckoSzczegoly | null> => {
    const { dzieci } = await getRodzicPanel();
    const dziecko = dzieci.find((d) => d.id === zawodnikId);
    if (!dziecko) return null;

    const supabase = await createClient();

    // Granica „już się zaczęło” dla dzisiejszych zajęć (HH:MM).
    const terazGodzina = new Date().toTimeString().slice(0, 5);

    const [
      { data: wpisy, error: wpisyError },
      { data: wierszeDeklaracji, error: deklaracjeError },
      { data: nadchodzace, error: nadchodzaceError },
    ] = await Promise.all([
      supabase
        .from('obecnosc')
        .select(
          'status, trening_id, trening:treningi!inner (id, data, godzina, typ, przeciwnik, miejsce, czas_trwania_min)',
        )
        .eq('zawodnik_id', zawodnikId),
      supabase
        .from('deklaracje_obecnosci')
        .select(
          'id, status, powod, created_at, updated_at, treningi!inner(id, data, godzina, typ, przeciwnik, czas_trwania_min)',
        )
        .eq('zawodnik_id', zawodnikId)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('treningi')
        .select('id, data, godzina, miejsce, typ, przeciwnik, notatki, druzyna_id, odwolany, powod_odwolania, czas_trwania_min')
        .eq('druzyna_id', dziecko.druzynaId)
        // Tylko zajęcia, które jeszcze się nie zaczęły — inaczej po 18:00
        // lista „Najbliższe zajęcia” pokazuje dzisiejszy trening z 18:00
        // i zjada miejsca w limicie (ten sam filtr co w getRodzicPanel,
        // gdzie limit to 3 najbliższe wydarzenia; karta dziecka ma własne 5).
        .or(`data.gt.${getDzisISO()},and(data.eq.${getDzisISO()},godzina.gte.${terazGodzina})`)
        .order('data', { ascending: true })
        .order('godzina', { ascending: true })
        .limit(5),
    ]);

    if (wpisyError) {
      throw new Error(`Nie udało się pobrać historii obecności: ${wpisyError.message}`);
    }
    if (deklaracjeError) {
      throw new Error(`Nie udało się pobrać deklaracji obecności: ${deklaracjeError.message}`);
    }
    if (nadchodzaceError) {
      throw new Error(`Nie udało się pobrać wydarzeń: ${nadchodzaceError.message}`);
    }

    const historia: WpisHistorii[] = ((wpisy ?? []) as unknown as WpisZTreningiem[])
      .filter((wpis): wpis is WpisZTreningiem & { trening: TreningRow } => wpis.trening !== null)
      .map((wpis) => ({
        treningId: wpis.trening_id,
        data: wpis.trening.data,
        godzina: wpis.trening.godzina,
        typ: wpis.trening.typ,
        przeciwnik: wpis.trening.przeciwnik,
        miejsce: wpis.trening.miejsce,
        status: wpis.status,
        czasTrwaniaMin: wpis.trening.czas_trwania_min,
      }))
      .sort((a, b) =>
        kluczWydarzenia(b.data, b.godzina).localeCompare(kluczWydarzenia(a.data, a.godzina)),
      );

    const deklaracje: Omit<DeklaracjaDziecka, 'widoczny'>[] = (wierszeDeklaracji ?? []).map(
      (wiersz) => ({
        id: wiersz.id,
        treningId: wiersz.treningi.id,
        data: wiersz.treningi.data,
        godzina: wiersz.treningi.godzina,
        typ: wiersz.treningi.typ,
        przeciwnik: wiersz.treningi.przeciwnik,
        czasTrwaniaMin: wiersz.treningi.czas_trwania_min,
        status: jestStatusemDeklaracji(wiersz.status) ? wiersz.status : 'obecny',
        powod: wiersz.powod,
        zgloszonoAt: wiersz.created_at,
        zapisanoAt: wiersz.updated_at,
      }),
    );

    // Lista obecności trenera dla WSZYSTKICH wydarzeń, których dotyczy karta:
    // najbliższych zajęć ORAZ własnych deklaracji rodzica. Bez tego sekcja
    // „Twoje deklaracje obecności” pokazywała samo zgłoszenie, choć trener mógł
    // je później poprawić — i rodzic widział „Obecny”, gdy na liście obecności
    // stało już „Nieobecny”. Jedno zapytanie obsługuje obie listy.
    const wpisyTrenera = await getWpisyObecnosci([
      ...new Set([
        ...(nadchodzace ?? []).map((trening) => trening.id),
        ...deklaracje.map((wpis) => wpis.treningId),
      ]),
    ]);
    const trenerWgTreningu = new Map(
      wpisyTrenera
        .filter((wpis) => wpis.zawodnik_id === zawodnikId)
        .map((wpis) => [wpis.trening_id, wpis]),
    );

    /** Ostatni zapis dla wydarzenia: wpis trenera kontra deklaracja rodzica. */
    const widocznyDla = (
      treningId: number,
      deklaracja: { status: StatusDeklaracji; zapisano: string | null } | null,
    ) =>
      ostatniZapis({
        trenera: trenerWgTreningu.get(treningId) ?? null,
        rodzica: deklaracja,
      });

    return {
      dziecko,
      historia,
      deklaracje: deklaracje.map((wpis) => ({
        ...wpis,
        widoczny: widocznyDla(wpis.treningId, {
          status: wpis.status,
          zapisano: wpis.zapisanoAt,
        }),
      })),
      nadchodzace: (nadchodzace ?? []).map((trening) => {
        const deklaracja = deklaracje.find((wpis) => wpis.treningId === trening.id) ?? null;
        return {
          id: trening.id,
          data: trening.data,
          godzina: trening.godzina,
          miejsce: trening.miejsce,
          typ: trening.typ,
          przeciwnik: trening.przeciwnik,
          notatki: trening.notatki,
          odwolany: trening.odwolany,
          powodOdwolania: trening.powod_odwolania,
          czasTrwaniaMin: trening.czas_trwania_min,
          druzynaId: trening.druzyna_id,
          druzynaNazwa: dziecko.druzynaNazwa,
          widoczny: widocznyDla(
            trening.id,
            deklaracja ? { status: deklaracja.status, zapisano: deklaracja.zapisanoAt } : null,
          ),
        };
      }),
    };
  },
);

// ═══════════════════════════════════════════════════════════════
// F2b — kalendarz rodzica (/rodzic/kalendarz)
// ═══════════════════════════════════════════════════════════════

export type StatusDziecka = {
  zawodnikId: number;
  imie: string;
  status: string;
  /**
   * ISO czasu ostatniego zapisu (trener: `obecnosc.updated_at`,
   * rodzic: `deklaracje_obecnosci.updated_at`). Dopiero zestawienie obu
   * znaczników mówi, który status jest widoczny — wcześniej kalendarz
   * pokazywał wpis trenera bezwarunkowo, nawet gdy rodzic zapisał później.
   */
  zapisano: string | null;
};

export type WydarzenieKalendarza = NadchodzaceWydarzenie & {
  /** Kolor drużyny — kropka w siatce miesiąca, ta sama paleta co u trenera. */
  druzynaKolor: string;
  /** Obecność zapisana przez trenera (wydarzenia z przeszłości). */
  statusy: StatusDziecka[];
  /** Deklaracje rodziców („obecny” / „nieobecny”). */
  deklaracje: StatusDziecka[];
};

export type RodzicKalendarz = {
  rok: number;
  miesiacIdx: number;
  od: string;
  do: string;
  dzieci: DzieckoRodzica[];
  wydarzenia: WydarzenieKalendarza[];
  /**
   * Przerwy świąteczne i ferie drużyn dzieci — kalendarz maluje je na
   * bursztynowo, tak samo jak kalendarz trenera. Wcześniej rodzic widział
   * „pusty” miesiąc i nie wiedział, że przerwa jest zaplanowana.
   */
  okresyWolne: OkresWolny[];
};

/**
 * Zakres miesiąca z parametru `?miesiac=YYYY-MM`.
 * Nieprawidłowa lub brakująca wartość = bieżący miesiąc (bez wyjątku w renderze).
 */
export function zakresMiesiaca(miesiac: string | undefined): {
  rok: number;
  miesiacIdx: number;
  od: string;
  do: string;
} {
  const [rokDzis, miesiacDzis] = getDzisISO().split('-').map(Number);
  let rok = rokDzis;
  let miesiacIdx = miesiacDzis - 1;

  const dopasowanie = /^(\d{4})-(\d{2})$/.exec(miesiac ?? '');
  if (dopasowanie) {
    const rokParam = Number(dopasowanie[1]);
    const miesiacParam = Number(dopasowanie[2]) - 1;
    if (rokParam >= 2000 && rokParam <= 2100 && miesiacParam >= 0 && miesiacParam <= 11) {
      rok = rokParam;
      miesiacIdx = miesiacParam;
    }
  }

  return {
    rok,
    miesiacIdx,
    od: buildISO(rok, miesiacIdx, 1),
    do: buildISO(rok, miesiacIdx, daysInMonth(rok, miesiacIdx)),
  };
}

/**
 * Wydarzenia drużyn dzieci w danym miesiącu + statusy obecności zapisane
 * przez trenera i deklaracje rodziców. Wszystko podlega RLS rodzica —
 * zapytania nie mogą zwrócić danych obcej drużyny.
 */
export const getRodzicKalendarz = cache(
  async (miesiac: string | undefined): Promise<RodzicKalendarz> => {
    const zakres = zakresMiesiaca(miesiac);
    const dzieci = await getDzieciRodzica();
    if (dzieci.length === 0) return { ...zakres, dzieci: [], wydarzenia: [], okresyWolne: [] };

    const supabase = await createClient();
    const druzynaIds = Array.from(new Set(dzieci.map((dziecko) => dziecko.druzynaId)));
    const zawodnikIds = dzieci.map((dziecko) => dziecko.id);

    // Okresy wolne (ferie, przerwa świąteczna) to osobny byt niż wydarzenie —
    // bez nich kalendarz rodzica wyglądał na „pusty”, choć trener przerwę
    // zaznaczył. Zakresy są włączne po obu stronach, więc łapiemy też okres,
    // który zaczyna się w poprzednim miesiącu.
    const [
      { data: treningi, error: treningiError },
      { data: okresy, error: okresyError },
    ] = await Promise.all([
      supabase
        .from('treningi')
        .select('id, data, godzina, miejsce, typ, przeciwnik, notatki, druzyna_id, odwolany, powod_odwolania, czas_trwania_min')
        .in('druzyna_id', druzynaIds)
        .gte('data', zakres.od)
        .lte('data', zakres.do)
        .order('data', { ascending: true })
        .order('godzina', { ascending: true }),
      supabase
        .from('okresy_wolne')
        .select('id, druzyna_id, nazwa, od, do_dnia')
        .in('druzyna_id', druzynaIds)
        .gte('do_dnia', zakres.od)
        .lte('od', zakres.do),
    ]);

    if (treningiError) {
      throw new Error(`Nie udało się pobrać kalendarza: ${treningiError.message}`);
    }
    // Brak tabeli okresów wolnych nie może wywalić całego kalendarza —
    // pokazujemy go bez zaznaczonych przerw (tak jak w panelu trenera).
    if (okresyError) console.error('Nie udało się pobrać okresów wolnych:', okresyError.message);

    const lista = treningi ?? [];
    const idsWydarzen = lista.map((trening) => trening.id);

    // Oba odczyty dotyczą WYŁĄCZNIE wydarzeń z tego miesiąca i lecą równolegle
    // w jednym `Promise.all`. Przy pustym miesiącu nie odpytujemy bazy wcale —
    // wcześniej lista obecności i deklaracje i tak startowały z pustym zbiorem.
    let wierszeDeklaracji: {
      trening_id: number;
      zawodnik_id: number;
      status: string;
      updated_at: string | null;
    }[] = [];
    let statusy: WpisObecnosciWydarzenia[] = [];

    if (idsWydarzen.length > 0) {
      const [deklaracjeRes, statusyRes] = await Promise.all([
        supabase
          .from('deklaracje_obecnosci')
          .select('trening_id, zawodnik_id, status, updated_at')
          .in('trening_id', idsWydarzen)
          .in('zawodnik_id', zawodnikIds),
        // Lista obecności trenera — z czasem zapisu, żeby kafelki wydarzeń
        // mogły pokazać nowszy wpis trenera zamiast starszej deklaracji.
        getWpisyObecnosci(idsWydarzen),
      ]);

      if (deklaracjeRes.error) {
        throw new Error(
          `Nie udało się pobrać deklaracji obecności: ${deklaracjeRes.error.message}`,
        );
      }

      wierszeDeklaracji = deklaracjeRes.data ?? [];
      statusy = statusyRes;
    }

    const dzieciMap = new Map(dzieci.map((dziecko) => [dziecko.id, dziecko]));
    const druzynyMap = new Map(dzieci.map((dziecko) => [dziecko.druzynaId, dziecko.druzynaNazwa]));
    const koloryMap = new Map(dzieci.map((dziecko) => [dziecko.druzynaId, dziecko.druzynaKolor]));
    const dotyczyDruzyny = (zawodnikId: number, druzynaId: string) =>
      dzieciMap.get(zawodnikId)?.druzynaId === druzynaId;

    const wydarzenia: WydarzenieKalendarza[] = lista.map((trening) => ({
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      miejsce: trening.miejsce,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      notatki: trening.notatki,
      odwolany: trening.odwolany,
      powodOdwolania: trening.powod_odwolania,
      czasTrwaniaMin: trening.czas_trwania_min,
      druzynaId: trening.druzyna_id,
      druzynaNazwa: druzynyMap.get(trening.druzyna_id) ?? 'Drużyna',
      druzynaKolor: koloryMap.get(trening.druzyna_id) ?? 'green',
      statusy: statusy
        .filter(
          (wpis) =>
            wpis.trening_id === trening.id && dotyczyDruzyny(wpis.zawodnik_id, trening.druzyna_id),
        )
        .map((wpis) => ({
          zawodnikId: wpis.zawodnik_id,
          imie: dzieciMap.get(wpis.zawodnik_id)?.imie ?? '',
          status: wpis.status,
          zapisano: wpis.zapisano,
        })),
      deklaracje: (wierszeDeklaracji ?? [])
        .filter(
          (deklaracja) =>
            deklaracja.trening_id === trening.id &&
            dotyczyDruzyny(deklaracja.zawodnik_id, trening.druzyna_id),
        )
        .map((deklaracja) => ({
          zawodnikId: deklaracja.zawodnik_id,
          imie: dzieciMap.get(deklaracja.zawodnik_id)?.imie ?? '',
          status: jestStatusemDeklaracji(deklaracja.status) ? deklaracja.status : 'obecny',
          zapisano: deklaracja.updated_at,
        })),
    }));

    return { ...zakres, dzieci, wydarzenia, okresyWolne: sortujOkresy((okresy ?? []) as OkresWolny[]) };
  },
);
