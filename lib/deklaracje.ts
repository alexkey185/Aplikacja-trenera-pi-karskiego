// ═══════════════════════════════════════════════════════════════
// Deklaracje obecności — stałe, typy i czyste funkcje współdzielone
// przez serwer (zapytania, akcje) i klienta (przyciski, plakietki).
//
// Ten plik NIE może importować modułów server-only: trafia do bundla
// przeglądarki.
//
// Model jest dwustanowy — rodzic odpowiada „obecny” albo „nieobecny”.
// Nie ma już zgłoszeń czekających na decyzję trenera.
// ═══════════════════════════════════════════════════════════════
import { naStatusObecnosci } from './statusy-obecnosci';

export const POWODY_NIEOBECNOSCI = [
  { value: 'choroba', label: 'Choroba' },
  { value: 'wyjazd', label: 'Wyjazd' },
  { value: 'sprawy_rodzinne', label: 'Sprawy rodzinne' },
  { value: 'inne', label: 'Inne' },
] as const;

export type PowodNieobecnosci = (typeof POWODY_NIEOBECNOSCI)[number]['value'];

export const POWODY_VALUES: readonly PowodNieobecnosci[] = POWODY_NIEOBECNOSCI.map(
  (powod) => powod.value,
);

export const POWOD_LABEL: Record<string, string> = Object.fromEntries(
  POWODY_NIEOBECNOSCI.map((powod) => [powod.value, powod.label]),
);

/** Wartości zgodne z CHECK `deklaracje_obecnosci_status_check`. */
export type StatusDeklaracji = 'obecny' | 'nieobecny';

export const STATUS_DEKLARACJI_LABEL: Record<StatusDeklaracji, string> = {
  obecny: 'Obecny',
  nieobecny: 'Nieobecny',
};

export const STATUS_DEKLARACJI_KLASA: Record<StatusDeklaracji, string> = {
  obecny: 'border-green-400/40 bg-green-500/20 text-ok-soft',
  nieobecny: 'border-red-400/40 bg-red-500/20 text-danger-soft',
};

export function jestStatusemDeklaracji(value: unknown): value is StatusDeklaracji {
  return value === 'obecny' || value === 'nieobecny';
}

/**
 * Powód nieobecności z formularza — **opcjonalny**.
 *
 * Ustalenie z trenerem (grudzień 2026): rodzic musi móc przełączyć „Obecny”
 * na „Nieobecny” (i odwrotnie) JEDNYM kliknięciem. Wcześniej przycisk
 * „Nieobecny” tylko rozwijał listę powodów, a zapis wymagał wybrania powodu —
 * przełączenie zajmowało więc dwa kliknięcia i wyglądało jak brak reakcji.
 *
 * Puste pole = nieobecność bez powodu (trener widzi wtedy „bez powodu”),
 * a lista powodów zostaje pod przyciskami, żeby rodzic mógł ją uzupełnić
 * później. Wartość spoza listy traktujemy jak brak powodu — CHECK w bazie
 * dopuszcza wyłącznie cztery znane powody, więc nie przepuszczamy śmieci.
 */
export function powodNieobecnosci(wybrany: string | null | undefined): PowodNieobecnosci | null {
  if (!wybrany) return null;
  return POWODY_VALUES.includes(wybrany as PowodNieobecnosci)
    ? (wybrany as PowodNieobecnosci)
    : null;
}

/**
 * Powód nieobecności do pokazania **przy statusie na liście obecności trenera**.
 *
 * Ustalenie z trenerem (grudzień 2026): „w przypadku gdy rodzic zgłosi
 * nieobecność z wybranym powodem, u trenera ma się powód wyświetlić”.
 * Wiersz listy mówił samo „Nieobecny”, więc trener nie wiedział, czy dziecko
 * jest chore, czy wyjechało — powód widział wyłącznie rodzic. Powód wraca
 * jako zwykły dopisek (`Nieobecny · Choroba`), bez plakietki „od rodzica”,
 * która została usunięta razem z przyciskiem „usuń”.
 *
 * Powód ma sens WYŁĄCZNIE przy widocznej nieobecności: gdy ostatni zapis mówi
 * „obecny” (dziecko przyszło, trener poprawił zgłoszenie), stary powód tylko
 * myliłby. Brak powodu i wartość spoza `POWODY_NIEOBECNOSCI` → `null`, bo
 * nieobecność bez powodu jest dozwolona i nie może renderować „Inne”.
 */
export function etykietaPowoduNieobecnosci(
  status: string | null | undefined,
  powod: string | null | undefined,
): string | null {
  if (status !== 'nieobecny' || !powod) return null;
  return POWOD_LABEL[powod] ?? null;
}

/**
 * Licznik pigułki jednego wydarzenia: „✓ 7 │ ✗ 1 │ 🕐 7”.
 *
 * `bezOdpowiedzi` to trzeci, szary stan: ilu zawodników drużyny nie ma ani
 * odpowiedzi rodzica, ani wpisu trenera. Wypełnia go `scalFrekwencje`, bo
 * potrzebuje do tego obu źródeł i znajomości kadry — dlatego pole jest
 * opcjonalne.
 */
export type PodsumowanieFrekwencji = {
  obecni: number;
  nieobecni: number;
  bezOdpowiedzi?: number;
};

/**
 * Surowy wpis jednego źródła frekwencji — dokładnie to, co czyta ekran z bazy.
 * Statusy obu tabel sprowadzamy do dwóch stanów w jednym miejscu, a czas
 * ostatniego zapisu mówi, który wpis jest widoczny (`ostatniZapis`).
 */
export type ZapisZrodla = {
  /** Surowa wartość z bazy: `deklaracje_obecnosci.status` lub `obecnosc.status`. */
  status: string;
  /**
   * ISO czasu ostatniego zapisu: `deklaracje_obecnosci.updated_at` (rodzic)
   * albo `obecnosc.updated_at` (trener). Opcjonalne, bo starsze zapytania
   * i testy nie muszą go znać — bez znacznika zostaje dawna reguła.
   */
  zapisano?: string | null;
};

/**
 * Jeden wpis frekwencji przypisany do zawodnika: odpowiedź rodzica
 * (`deklaracje_obecnosci`) albo odhaczenie trenera (`obecnosc`).
 */
export type WpisFrekwencji = ZapisZrodla & {
  zawodnik_id: number;
};

/** Skąd pochodzi widoczny status frekwencji. */
export type ZrodloFrekwencji = 'trener' | 'rodzic';

/** Widoczny status zawodnika razem z informacją, kto zapisał go ostatni. */
export type RozstrzygniecieFrekwencji = {
  status: StatusDeklaracji;
  zrodlo: ZrodloFrekwencji;
  /** ISO czasu ostatniego zapisu albo `null`, gdy źródło go nie zna. */
  zapisano: string | null;
};

/** ISO → ms. `null` dla braku i dla śmieci (stary cache, ręczny wpis w bazie). */
function czasZapisu(zapisano: string | null | undefined): number | null {
  if (!zapisano) return null;
  const czas = Date.parse(zapisano);
  return Number.isNaN(czas) ? null : czas;
}

/**
 * Kto ma rację, gdy odpowiedziały oba źródła? **Ten, kto zapisał ostatni.**
 *
 * Ustalenie z trenerem (grudzień 2026): na liście obecności widać ZAWSZE
 * ostatni zapis, obojętnie kto go zrobił. Rodzic zgłasza obecność, a trener
 * potem zmienia na nieobecność → widać wpis trenera. Trener odhacza
 * nieobecność przed zajęciami, a rodzic zmienia zdanie na „będzie” → widać
 * deklarację rodzica. Wcześniej wpis trenera wygrywał bezwarunkowo, więc
 * drugi kierunek był niewidoczny mimo nowszego zapisu.
 *
 * Gdy któregoś znacznika brakuje (baza sprzed migracji `obecnosc.updated_at`
 * albo ręczny wpis bez czasu), kolejności nie da się ustalić — wtedy zostaje
 * dotychczasowa reguła: ważniejszy jest wpis trenera.
 */
export function ostatniZapis({
  trenera,
  rodzica,
}: {
  trenera?: ZapisZrodla | null;
  rodzica?: ZapisZrodla | null;
} = {}): RozstrzygniecieFrekwencji | null {
  // Historyczne statusy listy obecności („spozniony”, „usprawiedliwiony”)
  // sprowadzamy do dwóch stanów tak samo jak reszta aplikacji.
  const statusTrenera = trenera ? naStatusObecnosci(trenera.status) : null;
  const statusRodzica = rodzica && jestStatusemDeklaracji(rodzica.status) ? rodzica.status : null;

  if (!statusTrenera && !statusRodzica) return null;
  if (!statusTrenera) {
    return { status: statusRodzica!, zrodlo: 'rodzic', zapisano: rodzica?.zapisano ?? null };
  }
  if (!statusRodzica) {
    return { status: statusTrenera, zrodlo: 'trener', zapisano: trenera?.zapisano ?? null };
  }

  const czasTrenera = czasZapisu(trenera?.zapisano);
  const czasRodzica = czasZapisu(rodzica?.zapisano);
  if (czasTrenera === null || czasRodzica === null) {
    return { status: statusTrenera, zrodlo: 'trener', zapisano: trenera?.zapisano ?? null };
  }

  // Remis (ten sam milisekund) rozstrzygamy na rzecz trenera: to on jest
  // na miejscu i widzi, czy dziecko naprawdę jest.
  return czasRodzica > czasTrenera
    ? { status: statusRodzica, zrodlo: 'rodzic', zapisano: rodzica?.zapisano ?? null }
    : { status: statusTrenera, zrodlo: 'trener', zapisano: trenera?.zapisano ?? null };
}

/**
 * Scala oba źródła w licznik pigułki przy wydarzeniu.
 *
 * Ustalenie z trenerem: pigułka pokazuje WSZYSTKO, co wiadomo o frekwencji —
 * zgłoszenia rodziców i wpisy z listy obecności — ale każde dziecko liczy się
 * RAZ, w stanie z **ostatniego zapisu** (`ostatniZapis`). Rodzic zgłasza
 * nieobecność, a trener po zajęciach odhacza obecność → zielone. Trener
 * odhacza nieobecność, a rodzic potem zmienia zdanie → czerwone.
 *
 * `kadra` to id zawodników drużyny wydarzenia. Bez niej znamy tylko tych,
 * którzy odpowiedzieli, więc szary stan wynosi 0 — brak danych nie może
 * udawać alarmu „nikt nie odpowiedział”.
 *
 * `liczycDeklaracje: false` wyłącza odpowiedzi rodziców: po rozpoczęciu zajęć
 * deklaracja nie jest dowodem obecności, więc liczy się wyłącznie lista
 * obecności trenera, a szary stan znika (nie ma już na co czekać).
 */
export function scalFrekwencje({
  kadra = [],
  deklaracje = [],
  obecnosci = [],
  liczycDeklaracje = true,
}: {
  kadra?: readonly number[];
  deklaracje?: readonly WpisFrekwencji[];
  obecnosci?: readonly WpisFrekwencji[];
  liczycDeklaracje?: boolean;
} = {}): PodsumowanieFrekwencji {
  // Oba źródła trzymamy osobno, bo dopiero ich zestawienie mówi, kto zapisał
  // ostatni. Wcześniej deklaracje były wpisywane do mapy i nadpisywane przez
  // listę obecności, przez co kolejność zapisu nie miała żadnego znaczenia.
  const zrodla = new Map<number, { trener?: WpisFrekwencji; rodzic?: WpisFrekwencji }>();
  const wpisyZawodnika = (zawodnikId: number) => {
    let wpisy = zrodla.get(zawodnikId);
    if (!wpisy) {
      wpisy = {};
      zrodla.set(zawodnikId, wpisy);
    }
    return wpisy;
  };

  if (liczycDeklaracje) {
    for (const wpis of deklaracje) {
      // Stary cache albo ręczny wpis w bazie nie może wysadzić pigułki.
      if (jestStatusemDeklaracji(wpis.status)) wpisyZawodnika(wpis.zawodnik_id).rodzic = wpis;
    }
  }

  for (const wpis of obecnosci) {
    if (naStatusObecnosci(wpis.status)) wpisyZawodnika(wpis.zawodnik_id).trener = wpis;
  }

  // Jeden stan na zawodnika — dzięki temu żadne dziecko nie trafi do dwóch
  // segmentów pigułki.
  const stan = new Map<number, StatusDeklaracji>();
  for (const [zawodnikId, wpisy] of zrodla) {
    const wynik = ostatniZapis({ trenera: wpisy.trener, rodzica: wpisy.rodzic });
    if (wynik) stan.set(zawodnikId, wynik.status);
  }

  let obecni = 0;
  let nieobecni = 0;
  for (const status of stan.values()) {
    if (status === 'obecny') obecni += 1;
    else nieobecni += 1;
  }

  // Szary stan to kadra minus zawodnicy, o których cokolwiek wiadomo. Liczy
  // się tylko dla wydarzeń przed startem — po treningu nikt już nie czeka.
  let bezOdpowiedzi = 0;
  if (liczycDeklaracje) {
    for (const id of kadra) {
      if (!stan.has(id)) bezOdpowiedzi += 1;
    }
  }

  return bezOdpowiedzi > 0 ? { obecni, nieobecni, bezOdpowiedzi } : { obecni, nieobecni };
}

/** `1 obecny` / `3 obecnych` — polska odmiana po liczbie. */
export function etykietaLicznika(status: StatusDeklaracji, liczba: number): string {
  const forma =
    liczba === 1 ? STATUS_DEKLARACJI_LABEL[status].toLowerCase() : `${status === 'obecny' ? 'obecnych' : 'nieobecnych'}`;
  return `${liczba} ${forma}`;
}

/**
 * Czy przy wydarzeniu jest cokolwiek do pokazania: wpisy, zgłoszenia albo sam
 * szary stan „nikt jeszcze nie odpowiedział”. Puste podsumowanie (kadra
 * nieznana, zero zgłoszeń, wydarzenie po starcie) nie renderuje pigułki.
 */
export function maFrekwencje(podsumowanie: PodsumowanieFrekwencji | undefined): boolean {
  if (!podsumowanie) return false;
  return (
    podsumowanie.obecni > 0 ||
    podsumowanie.nieobecni > 0 ||
    (podsumowanie.bezOdpowiedzi ?? 0) > 0
  );
}
