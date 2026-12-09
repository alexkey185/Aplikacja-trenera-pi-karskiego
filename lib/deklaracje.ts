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
 * Jeden wpis frekwencji: odpowiedź rodzica (`deklaracje_obecnosci`) albo
 * odhaczenie trenera (`obecnosc`). Statusy obu tabel sprowadzamy do dwóch
 * stanów w jednym miejscu — inaczej pigułka liczyłaby to samo dziecko dwa razy.
 */
export type WpisFrekwencji = {
  zawodnik_id: number;
  /** Surowa wartość z bazy: `deklaracje_obecnosci.status` lub `obecnosc.status`. */
  status: string;
};

/**
 * Scala oba źródła w licznik pigułki przy wydarzeniu.
 *
 * Ustalenie z trenerem: pigułka pokazuje WSZYSTKO, co wiadomo o frekwencji —
 * zgłoszenia rodziców i wpisy z listy obecności — ale wpis trenera jest
 * ważniejszy. Rodzic zgłasza nieobecność (dziecko na czerwono), dziecko
 * przychodzi na trening i trener odhacza je jako obecne: w pigułce ma być
 * zielone, a nie jednocześnie czerwone i zielone. Dlatego najpierw nakładamy
 * deklaracje, a potem NADPISUJEMY je wpisami trenera (jeden stan na zawodnika).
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
  // Jeden stan na zawodnika — dzięki temu żadne dziecko nie trafi do dwóch
  // segmentów pigułki, a wpis trenera naturalnie wygrywa z deklaracją.
  const stan = new Map<number, StatusDeklaracji>();

  if (liczycDeklaracje) {
    for (const wpis of deklaracje) {
      // Stary cache albo ręczny wpis w bazie nie może wysadzić pigułki.
      if (jestStatusemDeklaracji(wpis.status)) stan.set(wpis.zawodnik_id, wpis.status);
    }
  }

  // Lista obecności nadpisuje deklaracje: `obecnosc` zna jeszcze historyczne
  // statusy („spozniony”, „usprawiedliwiony”), które `naStatusObecnosci`
  // sprowadza do dwóch stanów tak samo jak reszta aplikacji.
  for (const wpis of obecnosci) {
    const status = naStatusObecnosci(wpis.status);
    if (status) stan.set(wpis.zawodnik_id, status);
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
