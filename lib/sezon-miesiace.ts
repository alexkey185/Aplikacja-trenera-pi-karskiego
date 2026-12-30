import { czasWarszawski, wydarzenieZakonczone } from './sezon-termin';

/**
 * Miesiące sezonu: grupowanie, wybór domyślnego miesiąca i kolejność meczów.
 *
 * Ekran `/sezon` pokazywał wcześniej jedną długą listę pogrupowaną od
 * najnowszych, więc trener przewijał cały sezon, żeby dojść do najbliższego
 * meczu — a w styczniu 2027 na górze stał `31 sty`, bo sortowanie było zawsze
 * malejące. Tu mieszka cała logika, którą trudno sprawdzić „na oko”:
 *
 *  - **miesiąc przeszły** (wszystko rozegrane) — malejąco, najnowszy wynik u góry,
 *  - **miesiąc przyszły** (wszystko zaplanowane) — rosnąco, najbliższy termin u góry,
 *  - **miesiąc bieżący / mieszany** — najpierw nadchodzące rosnąco, pod nimi
 *    rozegrane malejąco (najświeższy wynik od razu pod planem),
 *  - **`Wszystkie`** — miesiące od najbliższego: bieżący, potem przyszłe rosnąco,
 *    na końcu przeszłe malejąco (a nie „najdalsza przyszłość z końca roku”).
 *
 * Czyste funkcje bez Supabase i Reacta — z testami jednostkowymi. Czas liczony
 * w `Europe/Warsaw` (`sezon-termin.ts`), bo Vercel chodzi w UTC: mecz o 23:30
 * czasu polskiego jest jeszcze tym samym dniem, a o 00:30 — już następnym.
 */

/** Klucz miesiąca w formacie `RRRR-MM` — tak samo sortuje się jak ISO. */
export type KluczMiesiaca = string;

/** Minimalny kształt wiersza sezonu — pasuje do `MeczSezon` z `/sezon`. */
export type MeczMiesiaca = {
  /** Potrzebne tylko do stabilnej kolejności meczów z tego samego terminu. */
  id: number;
  /** `RRRR-MM-DD` z bazy (data lokalna, bez strefy). */
  data: string;
  /** `GG:MM` albo `GG:MM:SS` — bierzemy tylko godziny i minuty. */
  godzina: string;
};

/** Miesiąc z posortowaną listą meczów — jeden nagłówek w trybie `Wszystkie`. */
export type GrupaMiesiaca<T extends MeczMiesiaca = MeczMiesiaca> = {
  klucz: KluczMiesiaca;
  /** `Grudzień 2026` — gotowe do nagłówka (nagłówek sam robi `uppercase`). */
  nazwa: string;
  mecze: T[];
};

const FORMAT_NAZWY = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
});

/** `RRRR-MM` z daty `RRRR-MM-DD` (albo z pełnego ISO — bierzemy pierwsze 7 znaków). */
export function kluczMiesiaca(data: string): KluczMiesiaca {
  return data.slice(0, 7);
}

/** Bieżący miesiąc `RRRR-MM` w czasie warszawskim. */
export function biezacyMiesiac(teraz: Date = new Date()): KluczMiesiaca {
  return czasWarszawski(teraz).slice(0, 7);
}

/** `2026-12` → `Grudzień 2026`. Piątek 15. dnia w południe UTC — bez pułapki strefy. */
export function nazwaMiesiaca(klucz: KluczMiesiaca): string {
  const [rok, miesiac] = klucz.split('-').map(Number);
  const tekst = FORMAT_NAZWY.format(new Date(Date.UTC(rok, miesiac - 1, 15, 12)));
  return tekst.charAt(0).toUpperCase() + tekst.slice(1);
}

/** Polska odmiana po liczbie: `1 mecz`, `4 mecze`, `5 meczów`, `22 mecze`. */
export function odmianaMeczow(liczba: number): 'mecz' | 'mecze' | 'meczów' {
  const absolut = Math.abs(liczba);
  if (absolut === 1) return 'mecz';
  const jednosci = absolut % 10;
  const dziesiatki = absolut % 100;
  if (jednosci >= 2 && jednosci <= 4 && (dziesiatki < 12 || dziesiatki > 14)) return 'mecze';
  return 'meczów';
}

/** `1 mecz`, `4 mecze`, `5 meczów` — razem z liczbą, do etykiet i podpisów. */
export function opisMeczow(liczba: number): string {
  return `${liczba} ${odmianaMeczow(liczba)}`;
}

/** To samo dla planu: `1 zaplanowany`, `4 zaplanowane`, `5 zaplanowanych`. */
export function odmianaZaplanowanych(
  liczba: number,
): 'zaplanowany' | 'zaplanowane' | 'zaplanowanych' {
  if (Math.abs(liczba) === 1) return 'zaplanowany';
  return odmianaMeczow(liczba) === 'mecze' ? 'zaplanowane' : 'zaplanowanych';
}

/** `4 zaplanowane` — podpis na karcie bilansu i podtytuł miesiąca przyszłego. */
export function opisZaplanowanych(liczba: number): string {
  return `${liczba} ${odmianaZaplanowanych(liczba)}`;
}

/**
 * Miesiące, w których jest co najmniej jedno spotkanie — rosnąco.
 * Puste miesiące nie istnieją na liście, więc trener ich nie przeklikuje.
 */
export function dostepneMiesiace(mecze: readonly MeczMiesiaca[]): KluczMiesiaca[] {
  return [...new Set(mecze.map((mecz) => kluczMiesiaca(mecz.data)))].sort();
}

/**
 * Miesiąc, od którego otwiera się `/sezon`:
 *
 *  1. bieżący miesiąc, jeśli ma mecze (trener widzi „tu i teraz”),
 *  2. najbliższy nadchodzący miesiąc, jeśli bieżący jest pusty,
 *  3. ostatni (najnowszy) miesiąc z meczami, jeśli przyszłości już nie ma.
 *
 * `null` tylko dla pustej listy — wtedy ekran pokazuje stan „Brak meczów”.
 */
export function domyslnyMiesiac(
  klucze: readonly KluczMiesiaca[],
  teraz: Date = new Date(),
): KluczMiesiaca | null {
  if (klucze.length === 0) return null;

  const posortowane = [...klucze].sort();
  const biezacy = biezacyMiesiac(teraz);
  if (posortowane.includes(biezacy)) return biezacy;

  const nadchodzace = posortowane.find((klucz) => klucz > biezacy);
  if (nadchodzace) return nadchodzace;

  return posortowane[posortowane.length - 1];
}

/** Sąsiad na liście miesięcy: `-1` wcześniejszy, `1` późniejszy; `null` na brzegu. */
export function sasiedniMiesiac(
  klucze: readonly KluczMiesiaca[],
  aktualny: KluczMiesiaca,
  kierunek: -1 | 1,
): KluczMiesiaca | null {
  const indeks = klucze.indexOf(aktualny);
  if (indeks === -1) return null;
  return klucze[indeks + kierunek] ?? null;
}

/** Termin meczu do porównań: `RRRR-MM-DDTHH:MM` — sortuje się leksykograficznie. */
function termin(mecz: MeczMiesiaca): string {
  return `${mecz.data}T${mecz.godzina.slice(0, 5)}`;
}

/** Porównanie dwóch terminów: `-1`, `0`, `1` (bez `localeCompare`, żeby wynik nie zależał od języka). */
function porownajTerminy(a: MeczMiesiaca, b: MeczMiesiaca): number {
  const terminA = termin(a);
  const terminB = termin(b);
  if (terminA === terminB) return 0;
  return terminA < terminB ? -1 : 1;
}

/**
 * Mecze jednego miesiąca w kolejności do czytania:
 * nadchodzące rosnąco (najbliższy pierwszy), potem minione malejąco
 * (najświeższy wynik pierwszy). Mecz bez wyniku, który już się odbył
 * (zaległy), należy do grupy minionych — jest do uzupełnienia, nie do planu.
 */
export function sortujMeczeWMiesiacu<T extends MeczMiesiaca>(
  mecze: readonly T[],
  teraz: Date = new Date(),
): T[] {
  const nadchodzace: T[] = [];
  const minione: T[] = [];

  for (const mecz of mecze) {
    if (wydarzenieZakonczone(mecz.data, mecz.godzina, teraz)) minione.push(mecz);
    else nadchodzace.push(mecz);
  }

  nadchodzace.sort((a, b) => porownajTerminy(a, b) || a.id - b.id);
  minione.sort((a, b) => porownajTerminy(b, a) || b.id - a.id);

  return [...nadchodzace, ...minione];
}

/**
 * Wszystkie miesiące sezonu w kolejności „od najbliższego”:
 * bieżący, potem przyszłe rosnąco, na końcu przeszłe malejąco.
 * Wewnątrz każdego miesiąca obowiązuje `sortujMeczeWMiesiacu()`.
 */
export function pogrupujMeczeWMiesiace<T extends MeczMiesiaca>(
  mecze: readonly T[],
  teraz: Date = new Date(),
): GrupaMiesiaca<T>[] {
  const wgKlucza = new Map<KluczMiesiaca, T[]>();
  for (const mecz of mecze) {
    const klucz = kluczMiesiaca(mecz.data);
    const lista = wgKlucza.get(klucz);
    if (lista) lista.push(mecz);
    else wgKlucza.set(klucz, [mecz]);
  }

  const biezacy = biezacyMiesiac(teraz);
  const klucze = [...wgKlucza.keys()].sort();
  const kolejnosc = [
    ...klucze.filter((klucz) => klucz === biezacy),
    ...klucze.filter((klucz) => klucz > biezacy),
    ...klucze.filter((klucz) => klucz < biezacy).reverse(),
  ];

  return kolejnosc.map((klucz) => ({
    klucz,
    nazwa: nazwaMiesiaca(klucz),
    mecze: sortujMeczeWMiesiacu(wgKlucza.get(klucz) ?? [], teraz),
  }));
}
