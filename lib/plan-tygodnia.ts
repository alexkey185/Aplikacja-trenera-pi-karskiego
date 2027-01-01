/**
 * Plan tygodnia — jeden wspólny model dla dwóch ekranów wydruku:
 * trenera (`/kalendarz/eksport`) i rodzica (`/rodzic/kalendarz/eksport`).
 *
 * Wcześniej eksport kalendarza rysował własny arkusz A4 (własne kolory,
 * własny nagłówek, własne placeholdery `[GODZINA]`, `[RYWAL]`, `[ADRES]`)
 * i wygasł razem ze starą trasą. Teraz szablon jest JEDEN
 * (`components/PlanTygodniaDokument.tsx`), a różnica między rolą trenera
 * i rodzica to jeden przełącznik `tryb` — bez duplikowania A4.
 *
 * Ten plik jest czysty (bez Supabase i Reacta), więc tydzień, odmiana liczby
 * zajęć, legenda kolorów i treść wiadomości na WhatsApp mają testy w Vitest.
 * Pobieranie danych siedzi w `lib/plan-tygodnia-serwer.ts`.
 */

import { addDays, getMonday, getDzisISO, isValidISO, MONTHS_PL_GENITIVE, parseISO, toISO } from './dates';
import { NAZWA_TYPU_WYDARZENIA } from './etykiety-wydarzen';

/**
 * Adres, który koduje QR w stopce arkusza — panel rodzica z kalendarzem.
 * Pełny URL (ze schematem i `www`), bo kod skanuje telefon aparatem, a nie
 * przeglądarka z bazą adresu.
 */
export const LINK_PLANU_RODZICA = 'https://www.talentapp.pl/rodzic/kalendarz';

/**
 * Statyczny plik QR w `public/` (generowany lokalnie przez
 * `scripts/qr-plan-tygodnia.mjs`, zero CDN-a) — dzięki temu kod działa przy
 * wydruku, w PDF-ie i offline.
 */
export const KOD_QR_PLANU = '/qr-rodzic-kalendarz.svg';

/** Ile dni ma tydzień planu (poniedziałek–niedziela). */
export const DNI_PLANU = 7;

/** Wydarzenie pokazywane w planie tygodnia (trening, mecz, sparing, turniej). */
export type PlanWydarzenie = {
  id: number;
  /** Data w formacie `YYYY-MM-DD`. */
  data: string;
  /** Godzina z bazy (`HH:MM:SS`). */
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  /** Informacja trenera dla rodziców (`treningi.notatki`). */
  notatki: string | null;
  odwolany: boolean;
  powodOdwolania: string | null;
  czasTrwaniaMin: number | null;
  druzynaId: string;
  druzynaNazwa: string;
};

export type PlanTygodnia = {
  /** Poniedziałek wyświetlanego tygodnia (`YYYY-MM-DD`). */
  tydzien: string;
  /** Siedem dat ISO (poniedziałek–niedziela). */
  dni: string[];
  /** „8–14 grudnia 2025”. */
  etykieta: string;
  /** Poniedziałek poprzedniego / następnego tygodnia — dla strzałek. */
  poprzedni: string;
  nastepny: string;
  wydarzenia: PlanWydarzenie[];
  /** Kogo dotyczy plan („Wszystkie drużyny”, „KS Wielopole 2014”, „Drużyny: …”). */
  opisZakresu: string;
  /** Herb klubu z `druzyny.logo_url` — `null`, gdy klubu nie ma herbu. */
  herbUrl: string | null;
  /** Drużyny dostępne w filtrze — tylko trener; rodzic dostaje pustą listę. */
  druzyny: { id: string; nazwa: string }[];
  /** Wybrana drużyna (`null` = wszystkie). */
  wybranaDruzynaId: string | null;
};

/** Poniedziałek tygodnia, w którym leży data; zły lub brak daty → bieżący tydzień. */
export function poniedzialekTygodnia(iso?: string | null): string {
  const baza = iso && isValidISO(iso) ? iso : getDzisISO();
  return toISO(getMonday(parseISO(baza)));
}

/** Tydzień z parametru `?tydzien=` (dowolny dzień → jego poniedziałek). */
export function normalizujTydzien(tydzien?: string | null): string {
  return poniedzialekTygodnia(tydzien);
}

/** Siedem dat ISO tygodnia (poniedziałek–niedziela). */
export function dniTygodnia(poniedzialekISO: string): string[] {
  const start = parseISO(poniedzialekISO);
  return Array.from({ length: DNI_PLANU }, (_, indeks) => toISO(addDays(start, indeks)));
}

/** Tydzień przesunięty o `ile` tygodni (np. -1 / +1 dla strzałek). */
export function przesunTydzien(poniedzialekISO: string, ile: number): string {
  return toISO(addDays(parseISO(poniedzialekISO), ile * DNI_PLANU));
}

/**
 * Etykieta tygodnia po polsku: „8–14 grudnia 2025”, a gdy tydzień przechodzi
 * przez granicę miesiąca albo roku — „29 grudnia 2025 – 4 stycznia 2026”.
 * Nazwy miesięcy z tablicy w `lib/dates.ts` (mała litera, niezależnie od ICU).
 */
export function etykietaTygodnia(poniedzialekISO: string): string {
  const pierwszy = parseISO(poniedzialekISO);
  const ostatni = addDays(pierwszy, DNI_PLANU - 1);
  const tenSamMiesiac =
    pierwszy.getMonth() === ostatni.getMonth() && pierwszy.getFullYear() === ostatni.getFullYear();

  if (tenSamMiesiac) {
    return `${pierwszy.getDate()}–${ostatni.getDate()} ${
      MONTHS_PL_GENITIVE[pierwszy.getMonth()]
    } ${pierwszy.getFullYear()}`;
  }

  const rokPoczatku =
    pierwszy.getFullYear() === ostatni.getFullYear() ? '' : ` ${pierwszy.getFullYear()}`;
  return `${pierwszy.getDate()} ${MONTHS_PL_GENITIVE[pierwszy.getMonth()]}${rokPoczatku} – ${ostatni.getDate()} ${
    MONTHS_PL_GENITIVE[ostatni.getMonth()]
  } ${ostatni.getFullYear()}`;
}

/** Adres ekranu eksportu z zachowanym tygodniem i filtrem drużyny. */
export function linkPlanuTygodnia({
  baza,
  tydzien,
  druzyna,
}: {
  /** `/kalendarz/eksport` albo `/rodzic/kalendarz/eksport`. */
  baza: string;
  tydzien: string;
  druzyna?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set('tydzien', tydzien);
  if (druzyna) params.set('druzyna', druzyna);
  return `${baza}?${params.toString()}`;
}

/**
 * Kolor typu zajęcia — JEDNO źródło dla plakietki na ekranie, kropki w legendzie
 * i emoji w wiadomości na WhatsApp (czysty tekst nie przenosi koloru, więc
 * kropka musi być znakiem).
 *
 * Typy w bazie to `trening`, `trening_motoryczny`, `mecz`, `sparing`,
 * `turniej` — nie ma typu „zmiana”, więc czwarty kolor (fiolet) dostaje
 * `sparing`, a motoryka własny błękit (`--color-motor`).
 */
export type StylTypuPlanu = {
  etykieta: string;
  /** Kropka/pasek w kolorze typu (token motywu). */
  kropka: string;
  /** Obwódka + delikatne tło plakietki. */
  badge: string;
  /** Kropka w wiadomości tekstowej (WhatsApp). */
  emoji: string;
};

export const STYL_TYPU_PLANU: Record<string, StylTypuPlanu> = {
  trening: {
    etykieta: 'Trening',
    kropka: 'bg-ok',
    badge: 'border-ok/50 bg-ok/10 text-ok',
    emoji: '🟢',
  },
  trening_motoryczny: {
    etykieta: 'Trening motoryczny',
    kropka: 'bg-motor',
    badge: 'border-motor/50 bg-motor/10 text-motor',
    emoji: '🔷',
  },
  mecz: {
    etykieta: 'Mecz',
    kropka: 'bg-warn',
    badge: 'border-warn/50 bg-warn/10 text-warn',
    emoji: '🟡',
  },
  sparing: {
    etykieta: 'Sparing',
    kropka: 'bg-fun',
    badge: 'border-fun/50 bg-fun/10 text-fun',
    emoji: '🟣',
  },
  turniej: {
    etykieta: 'Turniej',
    kropka: 'bg-info',
    badge: 'border-info/50 bg-info/10 text-info',
    emoji: '🔵',
  },
};

/** Typ spoza listy (np. „zebranie” dopisane w bazie) — neutralny, ale czytelny. */
export const STYL_TYPU_PLANU_DOMYSLNY: StylTypuPlanu = {
  etykieta: 'Zajęcia',
  kropka: 'bg-fg-muted',
  badge: 'border-line bg-overlay-1 text-fg-muted',
  emoji: '⚪',
};

/** Styl typu zajęcia; nieznany typ dostaje wariant neutralny. */
export function stylTypuPlanu(typ: string | null | undefined): StylTypuPlanu {
  return (typ && STYL_TYPU_PLANU[typ]) || STYL_TYPU_PLANU_DOMYSLNY;
}

/** Kolejność pozycji w legendzie arkusza (stała, niezależna od danych). */
const KOLEJNOSC_LEGENDY = ['trening', 'trening_motoryczny', 'mecz', 'sparing', 'turniej'] as const;

export type PozycjaLegendy = { typ: string; etykieta: string; kropka: string; emoji: string };

/**
 * Legenda pod tytułem arkusza — tylko typy, które naprawdę występują
 * w wyświetlanym tygodniu (pusty tydzień nie rysuje legendy „na zapas”).
 */
export function legendaPlanu(wydarzenia: readonly Pick<PlanWydarzenie, 'typ'>[]): PozycjaLegendy[] {
  const obecne = new Set(wydarzenia.map((wydarzenie) => wydarzenie.typ));
  return KOLEJNOSC_LEGENDY.filter((typ) => obecne.has(typ)).map((typ) => {
    const styl = stylTypuPlanu(typ);
    return { typ, etykieta: styl.etykieta, kropka: styl.kropka, emoji: styl.emoji };
  });
}

/**
 * Nazwa wydarzenia w planie: „Mecz vs. Orliki 2014”, a przy brakach sam typ
 * („Trening”). Świadomie bez placeholderów w rodzaju `[RYWAL]` — brak danych
 * po prostu znika z wiersza, zamiast udawać formularz do wypełnienia.
 */
export function tytulWydarzeniaPlanu(
  wydarzenie: Pick<PlanWydarzenie, 'typ' | 'przeciwnik'>,
): string {
  const baza = NAZWA_TYPU_WYDARZENIA[wydarzenie.typ] ?? stylTypuPlanu(wydarzenie.typ).etykieta;
  const rywal = wydarzenie.przeciwnik?.trim();
  return rywal ? `${baza} vs. ${rywal}` : baza;
}

/** Data w formacie `DD.MM` (nagłówek dnia i wiersz w wiadomości WhatsApp). */
export function dataPlanu(iso: string): string {
  const [, miesiac, dzien] = iso.split('-');
  return `${dzien}.${miesiac}`;
}

const DNI_SKROT = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb'] as const;

/** Skrót dnia tygodnia w wiadomości tekstowej („Pn”, „Śr”…). */
export function dzienSkrotPlanu(iso: string): string {
  return DNI_SKROT[parseISO(iso).getDay()];
}

/**
 * Wiadomość na WhatsApp z całym planem tygodnia — gotowa do wklejenia na
 * grupę rodziców. Kropki kolorów to emoji (tekst nie przenosi koloru),
 * uwagi pochodzą z `treningi.notatki`, a na końcu stoi link do panelu rodzica.
 */
export function tekstPlanuWhatsApp(plan: PlanTygodnia): string {
  const linie: string[] = [`📅 Plan tygodnia ${plan.etykieta}`];
  if (plan.opisZakresu) linie.push(plan.opisZakresu);

  if (plan.wydarzenia.length === 0) linie.push('', 'W tym tygodniu nie ma zaplanowanych zajęć.');

  const posortowane = [...plan.wydarzenia].sort(
    (a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina),
  );
  let ostatniDzien = '';
  for (const wydarzenie of posortowane) {
    if (wydarzenie.data !== ostatniDzien) {
      ostatniDzien = wydarzenie.data;
      linie.push('');
    }
    const styl = stylTypuPlanu(wydarzenie.typ);
    const elementy = [
      `${styl.emoji} ${dzienSkrotPlanu(wydarzenie.data)} ${dataPlanu(wydarzenie.data)}`,
      wydarzenie.godzina.slice(0, 5),
      tytulWydarzeniaPlanu(wydarzenie),
    ];
    if (wydarzenie.odwolany) elementy.push('ODWOŁANE');
    linie.push(elementy.join(' · '));

    if (wydarzenie.miejsce?.trim()) linie.push(`📍 ${wydarzenie.miejsce.trim()}`);
    if (wydarzenie.odwolany && wydarzenie.powodOdwolania?.trim()) {
      linie.push(`Powód odwołania: ${wydarzenie.powodOdwolania.trim()}`);
    }
    if (wydarzenie.notatki?.trim()) linie.push(`🗒️ ${wydarzenie.notatki.trim()}`);
  }

  linie.push('', `📱 Plan zawsze pod ręką: ${LINK_PLANU_RODZICA}`);
  return linie.join('\n');
}
