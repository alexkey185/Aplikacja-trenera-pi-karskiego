import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { buildISO, daysInMonth, getDzisISO } from '@/lib/dates';
import { jestStatusemNieobecnosci, type StatusNieobecnosci } from '@/lib/nieobecnosci';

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

/** Stan obecności jednego dziecka na jednym wydarzeniu (panel rodzica). */
export type DzieckoNaWydarzeniu = {
  zawodnikId: number;
  imie: string;
  /** Id zgłoszenia nieobecności (oczekującego lub zaakceptowanego) albo `null`. */
  zgloszenieId: string | null;
  status: StatusNieobecnosci | null;
};

/**
 * Wydarzenie z listy „Najbliższe wydarzenia” razem z dziećmi opiekuna, których
 * dotyczy (ta sama drużyna).
 *
 * Bez tego rodzic musiałby wejść w kartę zawodnika, żeby zgłosić nieobecność —
 * a robi to w biegu, przed treningiem. Panel dostaje więc komplet danych do
 * oznaczenia obecności jednym kliknięciem.
 */
export type WydarzenieRodzica = NadchodzaceWydarzenie & {
  dzieci: DzieckoNaWydarzeniu[];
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
  async (): Promise<{ dzieci: MojeDziecko[]; wydarzenia: WydarzenieRodzica[] }> => {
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

    // „Najbliższe zajęcia” to zajęcia, które jeszcze się nie zaczęły.
    // Wcześniej filtr brał `.gte('data', dziś)`, więc po 18:00 nadal pojawiały
    // się dzisiejsze treningi z 18:00 — i zajmowały miejsca w limicie 5,
    // wypychając z listy to, co rzeczywiście jest przed nami.
    const terazGodzina = new Date().toTimeString().slice(0, 5);

    const [{ data: treningi, error: treningiError }, { data: zgloszenia, error: zgloszeniaError }] =
      await Promise.all([
        supabase
          .from('treningi')
          .select('id, data, godzina, miejsce, typ, przeciwnik, druzyna_id')
          .in('druzyna_id', druzynaIds)
          .or(`data.gt.${getDzisISO()},and(data.eq.${getDzisISO()},godzina.gte.${terazGodzina})`)
          .order('data', { ascending: true })
          .order('godzina', { ascending: true })
          .limit(5),
        // Zgłoszenia, które dotyczą jeszcze przyszłych zajęć. Bez tego panel
        // nie wie, że nieobecność jest już zgłoszona, i pokazywałby przycisk
        // „Nieobecny” drugi raz (akcja i tak by go odrzuciła, ale rodzic
        // dostałby błąd zamiast stanu).
        supabase
          .from('zgloszenia_nieobecnosci')
          .select('id, zawodnik_id, trening_id, data_od, data_do, status')
          .in('zawodnik_id', zawodnikIds)
          .neq('status', 'odrzucone')
          .gte('data_do', getDzisISO()),
      ]);

    if (treningiError) {
      throw new Error(`Nie udało się pobrać wydarzeń: ${treningiError.message}`);
    }
    if (zgloszeniaError) {
      throw new Error(`Nie udało się pobrać zgłoszeń nieobecności: ${zgloszeniaError.message}`);
    }

    const wszystkieZgloszenia = zgloszenia ?? [];

    const wydarzenia: WydarzenieRodzica[] = (treningi ?? []).map((trening) => ({
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      miejsce: trening.miejsce,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      druzynaId: trening.druzyna_id,
      druzynaNazwa: druzynyMap.get(trening.druzyna_id)?.nazwa ?? 'Drużyna',
      dzieci: lista
        .filter((zawodnik) => zawodnik.druzyna_id === trening.druzyna_id)
        .map((zawodnik) => {
          // Zgłoszenie może być przypięte do konkretnych zajęć (`trening_id`)
          // albo obejmować zakres dni (`trening_id = null`) — tak jak liczy to
          // kalendarz rodzica, żeby obie listy mówiły to samo.
          const zgloszenie = wszystkieZgloszenia.find(
            (wpis) =>
              wpis.zawodnik_id === zawodnik.id &&
              (wpis.trening_id === trening.id ||
                (wpis.trening_id === null &&
                  trening.data >= wpis.data_od &&
                  trening.data <= wpis.data_do)),
          );
          return {
            zawodnikId: zawodnik.id,
            imie: zawodnik.imie,
            zgloszenieId: zgloszenie?.id ?? null,
            status: zgloszenie
              ? jestStatusemNieobecnosci(zgloszenie.status)
                ? zgloszenie.status
                : 'zgloszone'
              : null,
          };
        }),
    }));

    return { dzieci, wydarzenia };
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
};

export type Nieobecnosc = {
  id: string;
  zawodnikId: number;
  treningId: number | null;
  dataOd: string;
  dataDo: string;
  powod: string;
  komentarz: string | null;
  status: StatusNieobecnosci;
  zgloszonoAt: string;
  rozpatrzonoAt: string | null;
};

export type DzieckoSzczegoly = {
  dziecko: MojeDziecko;
  historia: WpisHistorii[];
  nieobecnosci: Nieobecnosc[];
  nadchodzace: NadchodzaceWydarzenie[];
};

type TreningRow = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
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
      { data: zgloszenia, error: zgloszeniaError },
      { data: nadchodzace, error: nadchodzaceError },
    ] = await Promise.all([
      supabase
        .from('obecnosc')
        .select(
          'status, trening_id, trening:treningi!inner (id, data, godzina, typ, przeciwnik, miejsce)',
        )
        .eq('zawodnik_id', zawodnikId),
      supabase
        .from('zgloszenia_nieobecnosci')
        .select(
          'id, zawodnik_id, trening_id, data_od, data_do, powod, komentarz, status, created_at, rozpatrzono_at',
        )
        .eq('zawodnik_id', zawodnikId)
        .order('data_od', { ascending: false })
        .limit(30),
      supabase
        .from('treningi')
        .select('id, data, godzina, miejsce, typ, przeciwnik, druzyna_id')
        .eq('druzyna_id', dziecko.druzynaId)
        // Tylko zajęcia, które jeszcze się nie zaczęły — inaczej po 18:00
        // lista „Najbliższe zajęcia” pokazuje dzisiejszy trening z 18:00
        // i zjada miejsca w limicie 5 (patrz ten sam filtr w getRodzicPanel).
        .or(`data.gt.${getDzisISO()},and(data.eq.${getDzisISO()},godzina.gte.${terazGodzina})`)
        .order('data', { ascending: true })
        .order('godzina', { ascending: true })
        .limit(5),
    ]);

    if (wpisyError) {
      throw new Error(`Nie udało się pobrać historii obecności: ${wpisyError.message}`);
    }
    if (zgloszeniaError) {
      throw new Error(`Nie udało się pobrać zgłoszeń nieobecności: ${zgloszeniaError.message}`);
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
      }))
      .sort((a, b) =>
        kluczWydarzenia(b.data, b.godzina).localeCompare(kluczWydarzenia(a.data, a.godzina)),
      );

    const nieobecnosci: Nieobecnosc[] = (zgloszenia ?? []).map((zgloszenie) => ({
      id: zgloszenie.id,
      zawodnikId: zgloszenie.zawodnik_id,
      treningId: zgloszenie.trening_id,
      dataOd: zgloszenie.data_od,
      dataDo: zgloszenie.data_do,
      powod: zgloszenie.powod,
      komentarz: zgloszenie.komentarz,
      status: jestStatusemNieobecnosci(zgloszenie.status) ? zgloszenie.status : 'zgloszone',
      zgloszonoAt: zgloszenie.created_at,
      rozpatrzonoAt: zgloszenie.rozpatrzono_at,
    }));

    return {
      dziecko,
      historia,
      nieobecnosci,
      nadchodzace: (nadchodzace ?? []).map((trening) => ({
        id: trening.id,
        data: trening.data,
        godzina: trening.godzina,
        miejsce: trening.miejsce,
        typ: trening.typ,
        przeciwnik: trening.przeciwnik,
        druzynaId: trening.druzyna_id,
        druzynaNazwa: dziecko.druzynaNazwa,
      })),
    };
  },
);

// ═══════════════════════════════════════════════════════════════
// F2b — kalendarz rodzica (/rodzic/kalendarz)
// ═══════════════════════════════════════════════════════════════

export type StatusDziecka = { zawodnikId: number; imie: string; status: string };

export type WydarzenieKalendarza = NadchodzaceWydarzenie & {
  /** Obecność zapisana przez trenera (wydarzenia z przeszłości). */
  statusy: StatusDziecka[];
  /** Zgłoszenia nieobecności (oczekujące lub zaakceptowane). */
  zgloszenia: StatusDziecka[];
};

export type RodzicKalendarz = {
  rok: number;
  miesiacIdx: number;
  od: string;
  do: string;
  dzieci: MojeDziecko[];
  wydarzenia: WydarzenieKalendarza[];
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
 * Wydarzenia drużyn dzieci w danym miesiącu + statusy obecności dzieci
 * i ich zgłoszenia nieobecności. Wszystko podlega RLS rodzica — zapytania
 * nie mogą zwrócić danych obcej drużyny.
 */
export const getRodzicKalendarz = cache(
  async (miesiac: string | undefined): Promise<RodzicKalendarz> => {
    const zakres = zakresMiesiaca(miesiac);
    const { dzieci } = await getRodzicPanel();
    if (dzieci.length === 0) return { ...zakres, dzieci: [], wydarzenia: [] };

    const supabase = await createClient();
    const druzynaIds = Array.from(new Set(dzieci.map((dziecko) => dziecko.druzynaId)));
    const zawodnikIds = dzieci.map((dziecko) => dziecko.id);

    const [{ data: treningi, error: treningiError }, { data: zgloszenia, error: zgloszeniaError }] =
      await Promise.all([
        supabase
          .from('treningi')
          .select('id, data, godzina, miejsce, typ, przeciwnik, druzyna_id')
          .in('druzyna_id', druzynaIds)
          .gte('data', zakres.od)
          .lte('data', zakres.do)
          .order('data', { ascending: true })
          .order('godzina', { ascending: true }),
        supabase
          .from('zgloszenia_nieobecnosci')
          .select('trening_id, zawodnik_id, data_od, data_do, status')
          .in('zawodnik_id', zawodnikIds)
          .lte('data_od', zakres.do)
          .gte('data_do', zakres.od),
      ]);

    if (treningiError) {
      throw new Error(`Nie udało się pobrać kalendarza: ${treningiError.message}`);
    }
    if (zgloszeniaError) {
      throw new Error(`Nie udało się pobrać zgłoszeń nieobecności: ${zgloszeniaError.message}`);
    }

    const lista = treningi ?? [];
    let statusy: { trening_id: number; zawodnik_id: number; status: string }[] = [];

    if (lista.length > 0) {
      const { data, error } = await supabase
        .from('obecnosc')
        .select('trening_id, zawodnik_id, status')
        .in(
          'trening_id',
          lista.map((trening) => trening.id),
        )
        .in('zawodnik_id', zawodnikIds);

      if (error) {
        throw new Error(`Nie udało się pobrać frekwencji: ${error.message}`);
      }
      statusy = data ?? [];
    }

    const dzieciMap = new Map(dzieci.map((dziecko) => [dziecko.id, dziecko]));
    const druzynyMap = new Map(dzieci.map((dziecko) => [dziecko.druzynaId, dziecko.druzynaNazwa]));
    const dotyczyDruzyny = (zawodnikId: number, druzynaId: string) =>
      dzieciMap.get(zawodnikId)?.druzynaId === druzynaId;

    const wydarzenia: WydarzenieKalendarza[] = lista.map((trening) => ({
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      miejsce: trening.miejsce,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      druzynaId: trening.druzyna_id,
      druzynaNazwa: druzynyMap.get(trening.druzyna_id) ?? 'Drużyna',
      statusy: statusy
        .filter(
          (wpis) =>
            wpis.trening_id === trening.id && dotyczyDruzyny(wpis.zawodnik_id, trening.druzyna_id),
        )
        .map((wpis) => ({
          zawodnikId: wpis.zawodnik_id,
          imie: dzieciMap.get(wpis.zawodnik_id)?.imie ?? '',
          status: wpis.status,
        })),
      zgloszenia: (zgloszenia ?? [])
        .filter(
          (zgloszenie) =>
            zgloszenie.status !== 'odrzucone' &&
            dotyczyDruzyny(zgloszenie.zawodnik_id, trening.druzyna_id) &&
            (zgloszenie.trening_id === trening.id ||
              (zgloszenie.trening_id === null &&
                trening.data >= zgloszenie.data_od &&
                trening.data <= zgloszenie.data_do)),
        )
        .map((zgloszenie) => ({
          zawodnikId: zgloszenie.zawodnik_id,
          imie: dzieciMap.get(zgloszenie.zawodnik_id)?.imie ?? '',
          status: zgloszenie.status,
        })),
    }));

    return { ...zakres, dzieci, wydarzenia };
  },
);
