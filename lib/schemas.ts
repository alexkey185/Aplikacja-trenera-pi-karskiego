import { z } from 'zod';
import { CZASY_TRWANIA_WYDARZENIA } from '@/lib/przedzial-godzin';
import {
  OBIEKT_ADRES_MAX,
  OBIEKT_MAPS_URL_MAX,
  OBIEKT_NAZWA_MAX,
  OBIEKT_NAZWA_MIN,
  OBIEKT_NOTATKI_MAX,
} from '@/lib/obiekty';

// ═══════════════════════════════════════════════════════════════
// HELPERY - pola opcjonalne
// ═══════════════════════════════════════════════════════════════

const optionalString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

/**
 * Opcjonalny identyfikator UUID (np. `treningi.obiekt_id`). Pusty string
 * z formularza i brak pola znaczą `null` — tak samo jak w `optionalString`.
 */
const optionalUuid = (komunikat: string) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => {
      const t = (v ?? '').trim();
      return t === '' ? null : t;
    })
    .refine((v) => v === null || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v), {
      message: komunikat,
    });

/**
 * Opcjonalny link do mapy — wyłącznie `https://`. `javascript:` w `href`
 * u rodzica byłby luką XSS, a `http://` to mixed content w aplikacji na HTTPS.
 */
const optionalHttpsUrl = (max: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => {
      const t = (v ?? '').trim();
      return t === '' ? null : t;
    })
    .refine((v) => v === null || (v.length <= max && /^https:\/\//i.test(v)), {
      message: `Link do mapy musi zaczynać się od https:// (max ${max} znaków)`,
    });

const optionalNumber = (min: number, max: number) =>
  z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    // .optional() MUSI być przed .transform(): w Zod v4 transform produkuje
    // schemat „nonoptional”, więc brak klucza w FormData (pole disabled albo
    // nieobecne) kończył się błędem "expected nonoptional, received undefined"
    // zamiast wartości null.
    .optional()
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = typeof v === 'string' ? parseInt(v, 10) : v;
      return isNaN(n) ? null : n;
    })
    .refine((n) => n === null || (n >= min && n <= max), {
      message: `Wartość musi być między ${min} a ${max}`,
    });

/**
 * Opcjonalny czas trwania wydarzenia (`treningi.czas_trwania_min`).
 *
 * Przycisk „Brak” wysyła `''` — pusta wartość (albo brak pola) znaczy `null`,
 * czyli brak przedziału godzin u rodzica. Przyjmujemy wyłącznie wartości
 * z `CZASY_TRWANIA_WYDARZENIA` (60, 75, 90); wszystko inne — np. 120, 45,
 * -10 albo tekst — jest odrzucane, bo baza pilnuje tylko zakresu 1–480.
 */
const opcjonalnyCzasTrwania = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  // `.optional()` przed `.transform()` — tak jak w `optionalNumber` wyżej:
  // w Zod v4 transform daje schemat „nonoptional”, więc brak klucza w FormData
  // kończyłby się błędem „expected nonoptional, received undefined”.
  .optional()
  .transform((v) => {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return v;
    const n = Number(v);
    return Number.isFinite(n) ? n : Number.NaN;
  })
  .refine((n) => n === null || (CZASY_TRWANIA_WYDARZENIA as readonly number[]).includes(n), {
    message: 'Czas trwania musi być jedną z wartości: 60, 75 lub 90 minut',
  });

// ═══════════════════════════════════════════════════════════════
// DATA - walidacja formatu + realnego istnienia
// ═══════════════════════════════════════════════════════════════

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Nieprawidłowy format daty (YYYY-MM-DD)')
  .refine(
    (val) => {
      const [y, m, d] = val.split('-').map(Number);
      if (y < 1900 || y > 2100) return false;
      if (m < 1 || m > 12) return false;
      if (d < 1 || d > 31) return false;
      const date = new Date(y, m - 1, d);
      return (
        date.getFullYear() === y &&
        date.getMonth() === m - 1 &&
        date.getDate() === d
      );
    },
    { message: 'Nieprawidłowa data (np. 31 lutego nie istnieje)' }
  );

// ═══════════════════════════════════════════════════════════════
// GODZINA
// ═══════════════════════════════════════════════════════════════

const isoTime = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Nieprawidłowy format godziny (HH:MM)')
  .refine(
    (val) => {
      const [h, m] = val.split(':').map(Number);
      return h >= 0 && h <= 23 && m >= 0 && m <= 59;
    },
    { message: 'Nieprawidłowa godzina (zakres 00:00-23:59)' }
  );

// ═══════════════════════════════════════════════════════════════
// TRENINGI
// ═══════════════════════════════════════════════════════════════

/**
 * Typy wydarzeń zapisywane w `treningi.typ`. `trening_motoryczny` to wariant
 * MVP rozdzielenia treningów na zwykłe (`trening`) i motoryczne — bez nowej
 * kolumny kategorii; historia zostaje jako `trening`.
 */
export const TYP_TRENINGU = ['trening', 'mecz', 'sparing', 'turniej', 'trening_motoryczny'] as const;

/** Typy, dla których wolno zaplanować serię cykliczną (`cykl_id`). */
export const TYPY_TRENINGU_CYKLICZNEGO = ['trening', 'trening_motoryczny'] as const;
export const CYKL_TRENINGU = ['nie_powtarzaj', 'co_tydzien', 'co_2_tygodnie'] as const;

export const dodajTreningSchema = z
  .object({
    data: isoDate,
    godzina: isoTime,
    miejsce: optionalString(200),
    /**
     * Obiekt z bazy adresów (`public.obiekty`). Gdy jest — akcja zapisze
     * `obiekt_id` i kanoniczną nazwę obiektu w `miejsce`; gdy `null` — zostaje
     * ręcznie wpisany tekst.
     */
    obiekt_id: optionalUuid('Nieprawidłowy obiekt.'),
    typ: z.enum(TYP_TRENINGU).default('trening'),
    przeciwnik: optionalString(100),
    notatki: optionalString(2000),
    cykl: z.enum(CYKL_TRENINGU).default('nie_powtarzaj'),
    is_home: z
      .union([z.string(), z.boolean(), z.undefined()])
      .transform((v) => v === 'true' || v === true)
      .default(true),
    data_do: z
      .union([isoDate, z.literal(''), z.undefined()])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    czas_trwania_min: opcjonalnyCzasTrwania,
  })
  .refine(
    (d) => {
      // Cykl dotyczy obu rodzajów treningu (zwykłego i motorycznego) — seria
      // zajęć motorycznych to ta sama mechanika `cykl_id`.
      if (
        (TYPY_TRENINGU_CYKLICZNEGO as readonly string[]).includes(d.typ) &&
        d.cykl !== 'nie_powtarzaj'
      ) {
        return !!d.data_do;
      }
      return true;
    },
    { message: 'Wybierz datę końcową dla cyklu', path: ['data_do'] }
  );

export type DodajTreningInput = z.infer<typeof dodajTreningSchema>;

export const aktualizujTreningSchema = z.object({
  data: isoDate,
  godzina: isoTime,
  miejsce: optionalString(200),
  obiekt_id: optionalUuid('Nieprawidłowy obiekt.'),
  typ: z.enum(TYP_TRENINGU),
  przeciwnik: optionalString(100),
  notatki: optionalString(2000),
  is_home: z
    .union([z.string(), z.boolean(), z.undefined()])
    .transform((v) => v === 'true' || v === true)
    .default(true),
  /**
   * Checkbox „Powiadom rodziców” w formularzu edycji (domyślnie zaznaczony).
   *
   * Brak pola = `false`, czyli brak powiadomienia. Świadomie nie odwrotnie:
   * gdyby starszy formularz albo inne wywołanie nie przysłało pola, lepiej
   * nie wysłać pusha niż wysłać go do całej drużyny bez wyraźnej zgody trenera.
   * Sam push i tak leci wyłącznie przy istotnej zmianie (data/godzina/miejsce) —
   * patrz `czyIstotnaZmianaPlanu()`.
   */
  powiadom: z
    .union([z.string(), z.boolean(), z.undefined()])
    .transform((v) => v === 'true' || v === true)
    .default(false),
  /** Czas trwania — ten sam zestaw wartości co przy dodawaniu („Brak” = `null`). */
  czas_trwania_min: opcjonalnyCzasTrwania,
});

export type AktualizujTreningInput = z.infer<typeof aktualizujTreningSchema>;

// ═══════════════════════════════════════════════════════════════
// ODWOŁANIE WYDARZENIA (Sprint B, etap 2)
// ═══════════════════════════════════════════════════════════════

/**
 * Długość powodu odwołania — tyle samo pilnuje UI (licznik znaków
 * w `OdwolajZajecia`) i walidacja Zod. Limit jest krótki celowo: powód
 * trafia do treści powiadomienia push, a tam system obcina długie teksty.
 */
export const POWOD_ODWOLANIA_MAX = 120;

/**
 * Powód odwołania zajęć. Opcjonalny — trener odwołujący trening z powodu
 * pogody nie musi nic pisać; rodzic i tak dostaje push z informacją o odwołaniu.
 */
export const odwolajWydarzenieSchema = z.object({
  powod: optionalString(POWOD_ODWOLANIA_MAX),
});

export type OdwolajWydarzenieInput = z.infer<typeof odwolajWydarzenieSchema>;

// ═══════════════════════════════════════════════════════════════
// KOMUNIKACJA TRENER → RODZIC (ogłoszenia, dopiska do deklaracji)
// ═══════════════════════════════════════════════════════════════

/** Limit treści ogłoszenia — ten sam co `CHECK` w bazie i licznik w UI. */
export const OGLOSZENIE_TRESC_MAX = 280;

/**
 * Zasięg ogłoszenia dla kadry z kilkoma drużynami: `druzyna` = tylko wybrana
 * drużyna, `wszystkie` = wszystkie drużyny, w których użytkownik jest kadrą
 * (fan-out robi akcja `dodajOgloszenie`, bo tabela `ogloszenia` ma jeden
 * wiersz na drużynę — bez zmian w schemacie bazy).
 */
export const ZASIEG_OGLOSZENIA = ['druzyna', 'wszystkie'] as const;

export const zasiegOgloszeniaSchema = z.enum(ZASIEG_OGLOSZENIA);

export type ZasiegOgloszenia = z.infer<typeof zasiegOgloszeniaSchema>;

/**
 * Nowe ogłoszenie drużyny. `dniWaznosci` to `null` (bez terminu) albo jedna
 * z wartości z UI (3 / 7 / 14 dni) — walidacja pilnuje też górnej granicy,
 * żeby nie dało się zapisać ogłoszenia „na zawsze” przez pomyłkę w formularzu.
 */
export const dodajOgloszenieSchema = z.object({
  druzynaId: z.string().uuid('Nieprawidłowa drużyna.'),
  tresc: z
    .string()
    .trim()
    .min(1, 'Napisz treść ogłoszenia.')
    .max(OGLOSZENIE_TRESC_MAX, `Ogłoszenie może mieć maksymalnie ${OGLOSZENIE_TRESC_MAX} znaków.`),
  dniWaznosci: optionalNumber(1, 30),
  wyslijPush: z.boolean().optional(),
  zasieg: zasiegOgloszeniaSchema.optional(),
});

export type DodajOgloszenieInput = z.infer<typeof dodajOgloszenieSchema>;

/** Limit dopiski rodzica przy deklaracji obecności („Odbierze dziadek”). */
export const DEKLARACJA_NOTATKA_MAX = 100;

export const deklaracjaNotatkaSchema = z.object({
  notatka: optionalString(DEKLARACJA_NOTATKA_MAX),
});

// ═══════════════════════════════════════════════════════════════
// OBIEKTY SPORTOWE (baza adresów boisk — zarządza kierownik drużyny)
// ═══════════════════════════════════════════════════════════════

/**
 * Obiekt sportowy drużyny (`public.obiekty`).
 *
 * Limity są 1:1 z `CHECK`-ami z migracji `20270101140000_obiekty.sql`, żeby
 * walidacja w UI i w bazie nie rozjechała się przy kolejnej zmianie.
 */
export const obiektSchema = z.object({
  nazwa: z
    .string()
    .trim()
    .min(OBIEKT_NAZWA_MIN, `Nazwa musi mieć min. ${OBIEKT_NAZWA_MIN} znaki`)
    .max(OBIEKT_NAZWA_MAX, `Nazwa może mieć maksymalnie ${OBIEKT_NAZWA_MAX} znaków`),
  adres: optionalString(OBIEKT_ADRES_MAX),
  maps_url: optionalHttpsUrl(OBIEKT_MAPS_URL_MAX),
  notatki: optionalString(OBIEKT_NOTATKI_MAX),
  czy_domowy: z
    .union([z.string(), z.boolean(), z.undefined()])
    .transform((v) => v === 'true' || v === true)
    .default(false),
});

export type ObiektInput = z.infer<typeof obiektSchema>;

/**
 * Maksymalna liczba drużyn w jednej akcji masowej modułu Klub — ten sam limit
 * co `MAX_DRUZYN_W_AKCJI` w `app/(app)/klub/actions.ts` (herb, okresy wolne).
 */
export const DRUZYN_W_AKCJI_MAX = 50;

/**
 * Lista drużyn jednej akcji masowej: niepusta, wyłącznie UUID, bez powtórzeń
 * (checkboxy z jednego formularza potrafią przysłać to samo id dwa razy).
 */
export const druzynaIdsSchema = z
  .array(z.string().uuid('Nieprawidłowa drużyna.'))
  .min(1, 'Wybierz przynajmniej jedną drużynę.')
  .max(DRUZYN_W_AKCJI_MAX, `Maksymalnie ${DRUZYN_W_AKCJI_MAX} drużyn w jednej akcji.`)
  .transform((ids) => [...new Set(ids)]);

/**
 * Dodanie obiektu do jednej lub wielu drużyn naraz (`/klub?tab=obiekty`).
 * Uprawnienia (`admin` w KAŻDEJ z tych drużyn) sprawdza akcja serwerowa —
 * schemat pilnuje tylko kształtu danych.
 */
export const obiektDodajSchema = obiektSchema.extend({
  druzyna_ids: druzynaIdsSchema,
});

export type ObiektDodajInput = z.infer<typeof obiektDodajSchema>;

// ═══════════════════════════════════════════════════════════════
// ZAWODNICY
// ═══════════════════════════════════════════════════════════════

export const POZYCJE = ['Bramkarz', 'Obrońca', 'Pomocnik', 'Napastnik'] as const;

export const dodajZawodnikaSchema = z.object({
  imie: z.string().trim().min(2, 'Imię musi mieć min. 2 znaki').max(50),
  nazwisko: z.string().trim().min(2, 'Nazwisko musi mieć min. 2 znaki').max(50),
  rocznik: optionalNumber(1900, 2100),
  pozycja: z
    .union([z.enum(POZYCJE), z.literal(''), z.undefined()])
    // .optional() przed .transform() — inaczej brak pola w FormData daje
    // "expected nonoptional, received undefined" (Zod v4).
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  numer: optionalNumber(1, 99),
  kontakt_rodzica: optionalString(20),
  notatki: optionalString(2000),
});

export type DodajZawodnikaInput = z.infer<typeof dodajZawodnikaSchema>;

// ═══════════════════════════════════════════════════════════════
// DRUŻYNY
// ═══════════════════════════════════════════════════════════════

export const KOLORY_DRUZYNY = [
  'green', 'blue', 'purple', 'orange', 'red', 'yellow', 'pink', 'slate',
] as const;

export const dodajDruzynaSchema = z.object({
  nazwa: z.string().trim().min(2, 'Nazwa musi mieć min. 2 znaki').max(80),
  rocznik: optionalNumber(1900, 2100),
  kolor: z.enum(KOLORY_DRUZYNY).default('green'),
});

export type DodajDruzynaInput = z.infer<typeof dodajDruzynaSchema>;

// ═══════════════════════════════════════════════════════════════
// OKRESY WOLNE (wakacje, ferie, przerwa świąteczna)
// ═══════════════════════════════════════════════════════════════

export const okresWolnySchema = z
  .object({
    nazwa: z.string().trim().min(2, 'Nazwa musi mieć min. 2 znaki').max(80),
    od: isoDate,
    do_dnia: isoDate,
  })
  .refine((d) => d.do_dnia >= d.od, {
    message: 'Data końcowa nie może być wcześniejsza niż początkowa',
    path: ['do_dnia'],
  });

export type OkresWolnyInput = z.infer<typeof okresWolnySchema>;

// ═══════════════════════════════════════════════════════════════
// HELPER do parsowania FormData
// ═══════════════════════════════════════════════════════════════

export function parseFormData<T extends z.ZodTypeAny>(
  schema: T,
  formData: FormData
): z.infer<T> {
  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const result = schema.safeParse(raw);

  if (!result.success) {
    const pierwszy = result.error.issues[0];
    throw new Error(pierwszy.message);
  }

  return result.data;
}

// ═══════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════

export const authEmailSchema = z
  .string()
  .trim()
  .min(1, 'Wpisz swój adres e-mail')
  .email('Adres e-mail jest nieprawidłowy');

export const authPasswordSchema = z
  .string()
  .min(1, 'Wpisz hasło')
  .min(8, 'Hasło musi mieć minimum 8 znaków')
  .max(72, 'Hasło może mieć maksymalnie 72 znaki');

export const loginSchema = z.object({
  email: authEmailSchema,
  password: z.string().min(1, 'Wpisz swoje hasło'),
});

export const signUpSchema = z
  .object({
    email: authEmailSchema,
    password: authPasswordSchema,
    repeatPassword: z.string().min(1, 'Powtórz hasło'),
    acceptedTerms: z.boolean().refine((v) => v === true, {
      message: 'Musisz zaakceptować Regulamin i Politykę prywatności',
    }),
  })
  .refine((data) => data.password === data.repeatPassword, {
    message: 'Hasła nie są identyczne',
    path: ['repeatPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: authEmailSchema,
});

export const updatePasswordSchema = z
  .object({
    password: authPasswordSchema,
    repeatPassword: z.string().min(1, 'Powtórz hasło'),
  })
  .refine((data) => data.password === data.repeatPassword, {
    message: 'Hasła nie są identyczne',
    path: ['repeatPassword'],
  });

export function zodToFieldErrors(
  error: z.ZodError
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

// ═══════════════════════════════════════════════════════════════
// POMOC / ZGŁOSZENIA
// ═══════════════════════════════════════════════════════════════

export const TYPY_ZGLOSZENIA = ['blad', 'pomysl', 'pytanie', 'inne'] as const;

export const zgloszenieSchema = z.object({
  typ: z.enum(TYPY_ZGLOSZENIA),
  email: authEmailSchema,
  temat: z.string().trim().min(3, 'Temat musi mieć min. 3 znaki').max(100),
  opis: z.string().trim().min(10, 'Opis musi mieć min. 10 znaków').max(2000),
  page_url: z.string().trim().max(500).optional().default(''),
  user_agent: z.string().trim().max(500).optional().default(''),
});