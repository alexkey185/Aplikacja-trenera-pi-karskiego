/**
 * Ogłoszenia drużyny — jednokierunkowy przekaz od kadry do rodziców.
 *
 * Bez komentarzy, bez „nieprzeczytanych”, bez czatu: trener pisze krótką
 * informację (max 280 znaków), rodzic widzi u góry panelu maks. 3 najnowsze
 * aktywne ogłoszenia swoich drużyn. Ta sama treść może pójść push-em
 * (`tag ogloszenie-{id}`) albo zostać skopiowana na WhatsAppa.
 *
 * Moduł jest czysty (bez Supabase i Reacta), więc walidacja i wygasanie są
 * testowalne w Vitest.
 */

import { formaLiczby, odmien } from './odmiana';

/** Limit treści — jedno źródło w `lib/schemas.ts` (Zod + `CHECK` w bazie). */
export { OGLOSZENIE_TRESC_MAX } from './schemas';

/** Zasięg ogłoszenia — patrz `lib/schemas.ts` (walidacja Zod). */
export { ZASIEG_OGLOSZENIA, type ZasiegOgloszenia } from './schemas';

/** Ile najnowszych ogłoszeń widzi rodzic na panelu. */
export const OGLOSZENIA_NA_PANELU = 3;

/**
 * Ile wpisów mieści kompaktowa karta ogłoszeń na pulpicie rodzica (desktop)
 * i w wierszu kadry — reszta jest w szufladzie z pełną listą.
 */
export const OGLOSZENIA_NA_KARCIE = 2;

/**
 * Ile znaków tytułu wyciągamy z treści. Tabela `ogloszenia` nie ma kolumny
 * `tytul` (jedno pole `tresc`, max 280 znaków), więc tytułem jest pierwsza
 * linia treści — obcinana z wielokropkiem tylko wtedy, gdy naprawdę jest długa.
 */
export const TYTUL_OGLOSZENIA_MAX = 60;

/** Warianty ważności w UI (dni). `null` = bez terminu. */
export const DNI_WAZNOSCI_OGLOSZENIA = [3, 7, 14] as const;

export type DniWaznosci = (typeof DNI_WAZNOSCI_OGLOSZENIA)[number];

export type Ogloszenie = {
  id: string;
  druzynaId: string;
  /** Nazwa drużyny — pokazywana tylko, gdy rodzic ma dzieci w >1 drużynie. */
  druzynaNazwa?: string;
  tresc: string;
  wygasaAt: string | null;
  createdAt: string;
  autorId: string;
};

/** Zdanie „za ile wygasa” do podpisu pod ogłoszeniem (albo `null`). */
export function opisWaznosci(wygasaAt: string | null, teraz: Date = new Date()): string | null {
  if (!wygasaAt) return null;
  const koniec = Date.parse(wygasaAt);
  if (Number.isNaN(koniec)) return null;
  const dni = Math.ceil((koniec - teraz.getTime()) / 86_400_000);
  if (dni <= 0) return null;
  if (dni === 1) return 'Wygasa dziś';
  if (dni <= 4) return `Jeszcze ${dni} dni`;
  return `Ważne do ${new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(koniec))}`;
}

/**
 * Data publikacji ogłoszenia w `Europe/Warsaw` jako `DD.MM`.
 *
 * `created_at` to znacznik czasu w UTC — cięcie go na 10 znaków dawało dzień
 * o jeden wcześniej dla ogłoszeń opublikowanych wieczorem.
 */
export function dataOgloszenia(createdAt: string): string {
  const czas = Date.parse(createdAt);
  if (Number.isNaN(czas)) return '';
  return new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(czas));
}

/** Czy ogłoszenie jest jeszcze aktywne (brak terminu = aktywne bez końca). */
export function czyAktywne(ogloszenie: Pick<Ogloszenie, 'wygasaAt'>, teraz: Date = new Date()): boolean {
  if (!ogloszenie.wygasaAt) return true;
  const koniec = Date.parse(ogloszenie.wygasaAt);
  return Number.isNaN(koniec) ? true : koniec > teraz.getTime();
}

/** Najnowsze aktywne ogłoszenia — maks. `limit` (domyślnie 3 na panelu). */
export function aktywneOgloszenia(
  lista: readonly Ogloszenie[],
  limit: number = OGLOSZENIA_NA_PANELU,
  teraz: Date = new Date(),
): Ogloszenie[] {
  return [...lista]
    .filter((ogloszenie) => czyAktywne(ogloszenie, teraz))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

/**
 * Termin ważności liczony od teraz (`dni` z UI). `null` = bez terminu;
 * nieznana liczba dni też daje `null`, żeby nie zapisać przypadkowej daty
 * z kosmosu.
 */
export function wygasaZaDni(dni: number | null | undefined, teraz: Date = new Date()): string | null {
  if (dni === null || dni === undefined) return null;
  if (!Number.isFinite(dni) || dni <= 0) return null;
  return new Date(teraz.getTime() + dni * 86_400_000).toISOString();
}

/** Gotowa treść do wklejenia na WhatsAppa / SMS. */
export function tekstOgloszeniaNaWhatsApp({
  tresc,
  druzynaNazwa,
}: {
  tresc: string;
  druzynaNazwa?: string | null;
}): string {
  const prefiks = druzynaNazwa?.trim() ? `${druzynaNazwa.trim()} — ` : '';
  return `${prefiks}${tresc.trim()}`;
}

/**
 * Tytuł ogłoszenia = pierwsza linia treści.
 *
 * Baza nie ma osobnej kolumny `tytul` (i nie dokładamy jej bez uzgodnionej
 * migracji), a wiersz na telefonie potrzebuje krótkiej etykiety. Pierwsza
 * linia treści jest naturalnym tytułem — trenerzy piszą ją właśnie tak
 * („Zajęcia w piątek na hali” + szczegóły w kolejnych liniach).
 */
export function tytulOgloszenia(tresc: string): string {
  const pierwszaLinia = tresc.trim().split(/\r?\n/)[0]?.trim() ?? '';
  if (pierwszaLinia.length <= TYTUL_OGLOSZENIA_MAX) return pierwszaLinia;
  return `${pierwszaLinia.slice(0, TYTUL_OGLOSZENIA_MAX - 1).trimEnd()}…`;
}

/** Treść bez pierwszej linii (ta poszła do tytułu). Pusta, gdy treść to jedno zdanie. */
export function cialoOgloszenia(tresc: string): string {
  const linie = tresc.trim().split(/\r?\n/);
  return linie.slice(1).join('\n').trim();
}

/**
 * Prosty licznik odbiorców pod aktywnym ogłoszeniem u kadry.
 *
 * Baza nie ma tabeli „przeczytane ogłoszenie” (brak kolumny/tabeli odczytów),
 * więc „wyświetlone” to rodzice drużyny, którzy **otworzyli panel rodzica po
 * publikacji ogłoszenia** (`panel_odczyty.rodzic_panel_at` ≥ `created_at`).
 * To realny, mierzalny przybliżony odczyt — bez dokładania tabeli i bez czatu.
 */
export type LicznikWyswietlen = {
  /** Rodzice (opiekunowie zawodników drużyny), do których ogłoszenie trafiło. */
  rodzice: number;
  /** Rodzice, którzy otworzyli panel po publikacji ogłoszenia. */
  wyswietlone: number;
};

export function policzWyswietlenia({
  rodzice,
  odczyty,
  createdAt,
}: {
  rodzice: readonly string[];
  /** `user_id` → ISO `rodzic_panel_at` (albo `null`, gdy nigdy nie wchodził). */
  odczyty: ReadonlyMap<string, string | null>;
  createdAt: string;
}): LicznikWyswietlen {
  const unikalni = new Set(rodzice);
  const prog = Date.parse(createdAt);
  if (Number.isNaN(prog)) return { rodzice: unikalni.size, wyswietlone: 0 };

  let wyswietlone = 0;
  for (const userId of unikalni) {
    const odczyt = odczyty.get(userId);
    if (!odczyt) continue;
    const czas = Date.parse(odczyt);
    if (!Number.isNaN(czas) && czas >= prog) wyswietlone += 1;
  }
  return { rodzice: unikalni.size, wyswietlone };
}

/** Napis pod ogłoszeniem u kadry: `Wyświetlone: 3 / 5 rodziców`. */
export function etykietaWyswietlen(licznik: LicznikWyswietlen): string {
  return `Wyświetlone: ${licznik.wyswietlone} / ${licznik.rodzice} rodziców`;
}

/** Klucz `localStorage` z ogłoszeniami przeczytanymi na tym urządzeniu. */
export const KLUCZ_PRZECZYTANYCH_OGLOSZEN = 'ogloszenia-przeczytane';

/**
 * Stan „przeczytane” żyje **tylko w przeglądarce rodzica** (`localStorage`) —
 * baza nie ma tabeli odczytów ogłoszeń, a migracja poza zakresem zadania.
 * Dzięki temu karta i wiersz nie kuszą plakietką „nowe” po każdym wejściu,
 * a trener nie dostaje fałszywych danych o przeczytaniu.
 */
export function wczytajPrzeczytane(surowy: string | null): Record<string, string> {
  if (!surowy) return {};
  try {
    const dane: unknown = JSON.parse(surowy);
    if (!dane || typeof dane !== 'object' || Array.isArray(dane)) return {};
    const wynik: Record<string, string> = {};
    for (const [id, czas] of Object.entries(dane as Record<string, unknown>)) {
      if (typeof czas === 'string') wynik[id] = czas;
    }
    return wynik;
  } catch {
    return {};
  }
}

/** Nowa mapa z dopisanym identyfikatorem (bez mutacji wejścia). */
export function oznaczPrzeczytane(
  mapa: Readonly<Record<string, string>>,
  id: string,
  teraz: string,
): Record<string, string> {
  if (mapa[id]) return { ...mapa };
  return { ...mapa, [id]: teraz };
}

/** Ile aktywnych ogłoszeń nie zostało jeszcze oznaczonych jako przeczytane. */
export function liczbaNieprzeczytanych(
  lista: readonly Pick<Ogloszenie, 'id'>[],
  przeczytane: Readonly<Record<string, string>>,
): number {
  return lista.filter((ogloszenie) => !przeczytane[ogloszenie.id]).length;
}

/**
 * Ile aktywnych ogłoszeń mieści pasek kadry na pulpicie. Pasek pokazuje
 * PIERWSZE z tej listy, a resztę liczy jako pigułkę `+N` — dzięki temu wiersz
 * ma zawsze jedną wysokość, niezależnie od tego, czy trener napisał jedno
 * ogłoszenie, czy dziesięć.
 */
export const OGLOSZENIA_W_PASKU = 20;

/**
 * Wiersz paska ogłoszeń kadry (`components/OgloszeniaKadry.tsx`) — gotowy
 * model widoku, żeby układ i odmiana były testowalne bez DOM.
 *
 * Kolejność: `aktywneOgloszenia` sortuje po `created_at` malejąco (najnowsze
 * pierwsze) i ucina nieaktywne, więc pierwszy wiersz to zawsze najnowsze
 * ogłoszenie. Pasek pokazuje:
 *  • 0 aktywnych → `null` (nic nie renderujemy — żadnego pustego pudełka),
 *  • 1 aktywne → tytuł + podpis `Drużyna · Ważne do 08.01`,
 *  • 2+ aktywnych → tytuł pierwszego + pigułka `+N` i podpis
 *    `Łącznie N aktywne · dotknij, aby zarządzać`.
 */
export type PasekOgloszenKadry = {
  /** Liczba aktywnych ogłoszeń (1 = pojedyncze, 2+ = pigułka `+N`). */
  liczba: number;
  /** Tytuł pierwszego (najnowszego) ogłoszenia — pierwsza linia treści. */
  tytul: string;
  /** Ile ogłoszeń jest poza pierwszym; `null` przy jednym. */
  reszta: number | null;
  /** Nazwa drużyny w podpisie — tylko przy jednym ogłoszeniu i >1 drużynie. */
  druzyna: string | null;
  /** „Ważne do 08.01” / „Wygasa dziś” — tylko przy jednym ogłoszeniu. */
  waznosc: string | null;
  /** Druga linia przy 2+ ogłoszeniach (albo zapas, gdy nie ma czego podpisać). */
  podpis: string | null;
  /** Nazwa dla czytnika: „3 aktywne ogłoszenia — zarządzaj”. */
  ariaLabel: string;
};

export function pasekOgloszenKadry({
  ogloszenia,
  pokazDruzyna = false,
  teraz = new Date(),
}: {
  ogloszenia: readonly Ogloszenie[];
  /** Trener ma więcej niż jedną drużynę — podpis mówi, której dotyczy wpis. */
  pokazDruzyna?: boolean;
  teraz?: Date;
}): PasekOgloszenKadry | null {
  const aktywne = aktywneOgloszenia(ogloszenia, OGLOSZENIA_W_PASKU, teraz);
  const liczba = aktywne.length;
  if (liczba === 0) return null;

  const pierwsze = aktywne[0];
  const tytul = tytulOgloszenia(pierwsze.tresc) || 'Ogłoszenie dla rodziców';
  const ariaLabel = `${odmien(
    liczba,
    'aktywne ogłoszenie',
    'aktywne ogłoszenia',
    'aktywnych ogłoszeń',
  )} — zarządzaj`;

  if (liczba > 1) {
    return {
      liczba,
      tytul,
      reszta: liczba - 1,
      druzyna: null,
      waznosc: null,
      podpis: `Łącznie ${liczba} ${formaLiczby(
        liczba,
        'aktywne',
        'aktywne',
        'aktywnych',
      )} · dotknij, aby zarządzać`,
      ariaLabel,
    };
  }

  const druzyna = pokazDruzyna && pierwsze.druzynaNazwa ? pierwsze.druzynaNazwa : null;
  const waznosc = opisWaznosci(pierwsze.wygasaAt, teraz);

  return {
    liczba,
    tytul,
    reszta: null,
    druzyna,
    waznosc,
    // Brak drużyny (jedna drużyna trenera) i brak terminu nie mogą zostawić
    // pustej drugiej linii — wiersz zmieniłby wysokość między ogłoszeniami.
    podpis: druzyna || waznosc ? null : 'Dotknij, aby zarządzać',
    ariaLabel,
  };
}
