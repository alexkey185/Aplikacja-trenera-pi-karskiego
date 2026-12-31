/**
 * Okresy na ekranie `/statystyki` — 30 dni, miesiąc, kwartał kalendarzowy
 * (I–IV) i cały rok. Czysta logika: bez Reacta i bez Supabase, więc
 * `lib/statystyki-okres.test.ts` sprawdza granice kwartałów i przycinanie
 * bieżącego okresu do dzisiaj bez bazy.
 *
 * Wszystkie daty są liczone na łańcuchach `YYYY-MM-DD` w strefie
 * Europe/Warsaw (`dzis` zawsze przychodzi z `getDzisISO()`), a nie z
 * `new Date()` w przeglądarce — inaczej użytkownik na granicy doby widziałby
 * inny okres niż serwer.
 */

import { addDays, formatDisplay, MONTHS_PL, pad2, parseISO, toISO } from './dates';

export type TrybOkresu = '30dni' | 'miesiac' | 'kwartal' | 'rok';

export type Kwartal = 1 | 2 | 3 | 4;

export type KwartalOpis = {
  nr: Kwartal;
  rzymski: 'I' | 'II' | 'III' | 'IV';
  /** Pełna nazwa do nagłówków i PDF, np. „III kwartał”. */
  nazwa: string;
  /** Skrót miesięcy do przycisków, np. „lip–wrz”. */
  opis: string;
  /** Numery miesięcy (1–12) w kolejności kalendarzowej. */
  miesiace: readonly [number, number, number];
};

export const KWARTALY: readonly KwartalOpis[] = [
  { nr: 1, rzymski: 'I', nazwa: 'I kwartał', opis: 'sty–mar', miesiace: [1, 2, 3] },
  { nr: 2, rzymski: 'II', nazwa: 'II kwartał', opis: 'kwi–cze', miesiace: [4, 5, 6] },
  { nr: 3, rzymski: 'III', nazwa: 'III kwartał', opis: 'lip–wrz', miesiace: [7, 8, 9] },
  { nr: 4, rzymski: 'IV', nazwa: 'IV kwartał', opis: 'paź–gru', miesiace: [10, 11, 12] },
];

/** Przełączniki okresu w kolejności na ekranie. */
export const TRYBY_OKRESU: readonly { key: TrybOkresu; label: string; krotki: string }[] = [
  { key: '30dni', label: 'Ostatnie 30 dni', krotki: '30 dni' },
  { key: 'miesiac', label: 'Miesiąc', krotki: 'Miesiąc' },
  { key: 'kwartal', label: 'Kwartał', krotki: 'Kwartał' },
  { key: 'rok', label: 'Cały rok', krotki: 'Cały rok' },
];

/** Domyślny tryb okresu — kwartał kalendarzowy. */
export const DOMYSLNY_TRYB_OKRESU: TrybOkresu = 'kwartal';

export type WyborOkresu = {
  tryb: TrybOkresu;
  /** Rok okresu (dla `miesiac` — rok wybranego miesiąca). */
  rok: number;
  /** Wybrany kwartał (istotny w trybie `kwartal`). */
  kwartal: Kwartal;
  /** Wybrany miesiąc okresu `YYYY-MM` (dla `miesiac` i kotwicy wykresu). */
  miesiac: string;
};

export type Okres = {
  tryb: TrybOkresu;
  od: string;
  /** Górna granica ZAWSZE przycięta do dzisiaj. */
  do: string;
  etykieta: string;
  pelnaEtykieta: string;
  /** Czy okres nadal trwa (koniec wypada po dzisiejszym dniu). */
  trwa: boolean;
  /** Data „stan na” dla raportów, gdy okres trwa. */
  stanNa: string | null;
  rok: number;
  kwartal: Kwartal | null;
  miesiac: string | null;
};

export type SlupekOkresu = {
  iso: string;
  label: string;
  od: string;
  do: string;
};

function pierwszy(wartosc: string | string[] | null | undefined): string | null {
  if (Array.isArray(wartosc)) return wartosc[0] ?? null;
  return wartosc ?? null;
}

/** Kwartał kalendarzowy (1–4) dla numeru miesiąca 1–12. */
export function kwartalZMiesiaca(miesiac: number): Kwartal {
  return (Math.floor((miesiac - 1) / 3) + 1) as Kwartal;
}

export function opisKwartalu(nr: Kwartal): KwartalOpis {
  return KWARTALY[nr - 1];
}

/** Granice miesiąca `YYYY-MM` — pierwszy i ostatni dzień. */
export function graniceMiesiaca(miesiac: string): { od: string; do: string } {
  const [rok, mies] = miesiac.split('-').map(Number);
  const dni = new Date(rok, mies, 0).getDate();
  return { od: `${rok}-${pad2(mies)}-01`, do: `${rok}-${pad2(mies)}-${pad2(dni)}` };
}

/**
 * Granice kwartału kalendarzowego:
 * I — 01.01–31.03, II — 01.04–30.06, III — 01.07–30.09, IV — 01.10–31.12.
 * Zwraca też trzy miesiące kwartału w formacie `YYYY-MM`.
 */
export function graniceKwartalu(
  rok: number,
  kwartal: Kwartal,
): { od: string; do: string; miesiace: string[] } {
  const opis = opisKwartalu(kwartal);
  const pierwszyMiesiac = opis.miesiace[0];
  const ostatniMiesiac = opis.miesiace[2];
  const dni = new Date(rok, ostatniMiesiac, 0).getDate();
  return {
    od: `${rok}-${pad2(pierwszyMiesiac)}-01`,
    do: `${rok}-${pad2(ostatniMiesiac)}-${pad2(dni)}`,
    miesiace: opis.miesiace.map((m) => `${rok}-${pad2(m)}`),
  };
}

/** Przesuwa miesiąc `YYYY-MM` o `delta` miesięcy (np. -1 = poprzedni). */
export function przesunMiesiac(miesiac: string, delta: number): string {
  const [rok, mies] = miesiac.split('-').map(Number);
  const data = new Date(rok, mies - 1 + delta, 1);
  return `${data.getFullYear()}-${pad2(data.getMonth() + 1)}`;
}

/** „Październik 2026” — z tablicy `MONTHS_PL`, bez zależności od ICU. */
export function etykietaMiesiacaPelna(miesiac: string): string {
  const [rok, mies] = miesiac.split('-').map(Number);
  return `${MONTHS_PL[mies - 1] ?? miesiac} ${rok}`;
}

/** „Paź” — trzy pierwsze litery nazwy miesiąca do osi wykresu. */
export function etykietaMiesiacaKrotka(miesiac: string): string {
  const [, mies] = miesiac.split('-').map(Number);
  return (MONTHS_PL[mies - 1] ?? miesiac).slice(0, 3);
}

/**
 * `?okres=&rok=&q=&m=` z adresu → bezpieczny wybór okresu.
 * Nieznane wartości nigdy nie wywalają ekranu: tryb spada do kwartału,
 * rok i miesiąc są przycinane do „dziś” (nie da się wejść w przyszłość),
 * a numer kwartału spoza 1–4 wraca do bieżącego kwartału.
 */
export function normalizujWyborOkresu(
  params: {
    okres?: string | string[] | null;
    rok?: string | string[] | null;
    q?: string | string[] | null;
    m?: string | string[] | null;
  },
  dzis: string,
): WyborOkresu {
  const rokDzis = Number(dzis.slice(0, 4));
  const biezacyMiesiac = dzis.slice(0, 7);
  const biezacyKwartal = kwartalZMiesiaca(Number(dzis.slice(5, 7)));

  const okresRaw = pierwszy(params.okres)?.trim().toLowerCase();
  const tryb: TrybOkresu = TRYBY_OKRESU.some((t) => t.key === okresRaw)
    ? (okresRaw as TrybOkresu)
    : DOMYSLNY_TRYB_OKRESU;

  const mRaw = pierwszy(params.m)?.trim() ?? '';
  const miesiac =
    /^\d{4}-(0[1-9]|1[0-2])$/.test(mRaw) && mRaw <= biezacyMiesiac ? mRaw : biezacyMiesiac;

  const rokRaw = Number(pierwszy(params.rok));
  const rokZParam =
    Number.isInteger(rokRaw) && rokRaw >= 2000 && rokRaw <= rokDzis ? rokRaw : null;
  const rok = tryb === 'miesiac' ? Number(miesiac.slice(0, 4)) : (rokZParam ?? rokDzis);

  const qRaw = Number(pierwszy(params.q));
  const kwartal: Kwartal = qRaw >= 1 && qRaw <= 4 ? (qRaw as Kwartal) : biezacyKwartal;

  return { tryb, rok, kwartal, miesiac };
}

/**
 * Zakres dat wybranego okresu z górną granicą przyciętą do dzisiaj.
 * Bieżący kwartał (albo rok) jeszcze trwa — `trwa` mówi o tym raportom,
 * żeby w nagłówku dopisały „stan na DD.MM.RRRR”.
 */
export function okresDlaWyboru(wybor: WyborOkresu, dzis: string): Okres {
  if (wybor.tryb === '30dni') {
    const od = toISO(addDays(parseISO(dzis), -29));
    return {
      tryb: '30dni',
      od,
      do: dzis,
      etykieta: 'Ostatnie 30 dni',
      pelnaEtykieta: `Ostatnie 30 dni (${formatDisplay(od)}–${formatDisplay(dzis)})`,
      trwa: false,
      stanNa: null,
      rok: Number(dzis.slice(0, 4)),
      kwartal: null,
      miesiac: dzis.slice(0, 7),
    };
  }

  if (wybor.tryb === 'miesiac') {
    const granice = graniceMiesiaca(wybor.miesiac);
    const doDnia = granice.do < dzis ? granice.do : dzis;
    const trwa = granice.do > dzis;
    const etykieta = etykietaMiesiacaPelna(wybor.miesiac);
    return {
      tryb: 'miesiac',
      od: granice.od,
      do: doDnia,
      etykieta,
      pelnaEtykieta: `${etykieta} (${formatDisplay(granice.od)}–${formatDisplay(doDnia)})`,
      trwa,
      stanNa: trwa ? dzis : null,
      rok: Number(wybor.miesiac.slice(0, 4)),
      kwartal: null,
      miesiac: wybor.miesiac,
    };
  }

  if (wybor.tryb === 'kwartal') {
    const granice = graniceKwartalu(wybor.rok, wybor.kwartal);
    const doDnia = granice.do < dzis ? granice.do : dzis;
    const trwa = granice.do > dzis;
    const opis = opisKwartalu(wybor.kwartal);
    const etykieta = `${opis.nazwa} ${wybor.rok}`;
    const zakresDat =
      granice.od > doDnia
        ? `od ${formatDisplay(granice.od)}`
        : `${formatDisplay(granice.od)}–${formatDisplay(doDnia)}`;
    return {
      tryb: 'kwartal',
      od: granice.od,
      do: doDnia,
      etykieta,
      pelnaEtykieta: `${etykieta} (${zakresDat})`,
      trwa,
      stanNa: trwa ? dzis : null,
      rok: wybor.rok,
      kwartal: wybor.kwartal,
      miesiac: null,
    };
  }

  const od = `${wybor.rok}-01-01`;
  const koniecRoku = `${wybor.rok}-12-31`;
  const doDnia = koniecRoku < dzis ? koniecRoku : dzis;
  const trwa = koniecRoku > dzis;
  const etykieta = `Rok ${wybor.rok}`;
  return {
    tryb: 'rok',
    od,
    do: doDnia,
    etykieta,
    pelnaEtykieta: `${etykieta} (${formatDisplay(od)}–${formatDisplay(doDnia)})`,
    trwa,
    stanNa: trwa ? dzis : null,
    rok: wybor.rok,
    kwartal: null,
    miesiac: null,
  };
}

/** Zakres poprzedniego okresu (tej samej długości) — do różnicy w pp. */
export function poprzedniOkres(wybor: WyborOkresu, dzis: string): { od: string; do: string } {
  if (wybor.tryb === '30dni') {
    return {
      od: toISO(addDays(parseISO(dzis), -59)),
      do: toISO(addDays(parseISO(dzis), -30)),
    };
  }
  if (wybor.tryb === 'miesiac') {
    return graniceMiesiaca(przesunMiesiac(wybor.miesiac, -1));
  }
  if (wybor.tryb === 'kwartal') {
    const poprzedni = wybor.kwartal === 1 ? 4 : wybor.kwartal - 1;
    const rok = wybor.kwartal === 1 ? wybor.rok - 1 : wybor.rok;
    const granice = graniceKwartalu(rok, poprzedni as Kwartal);
    return { od: granice.od, do: granice.do };
  }
  return { od: `${wybor.rok - 1}-01-01`, do: `${wybor.rok - 1}-12-31` };
}

/** Trzy miesiące wybranego kwartału z nazwami do kolumn raportu. */
export function miesiaceKwartalu(
  rok: number,
  kwartal: Kwartal,
): { iso: string; nazwa: string }[] {
  return graniceKwartalu(rok, kwartal).miesiace.map((iso) => ({
    iso,
    nazwa: etykietaMiesiacaPelna(iso).split(' ')[0],
  }));
}

/**
 * Słupki wykresu trendu dopasowane do trybu okresu:
 *  • Kwartał — 3 miesiące wybranego kwartału,
 *  • Cały rok — 4 kwartały (Q I–Q IV),
 *  • 30 dni / Miesiąc — ostatnie 6 miesięcy kończące się na wybranym miesiącu.
 */
export function slupkiWykresu(wybor: WyborOkresu, dzis: string): SlupekOkresu[] {
  if (wybor.tryb === 'kwartal') {
    return graniceKwartalu(wybor.rok, wybor.kwartal).miesiace.map((iso) => ({
      iso,
      label: etykietaMiesiacaKrotka(iso),
      ...graniceMiesiaca(iso),
    }));
  }
  if (wybor.tryb === 'rok') {
    return KWARTALY.map((opis) => {
      const granice = graniceKwartalu(wybor.rok, opis.nr);
      return {
        iso: `${wybor.rok}-Q${opis.nr}`,
        label: `Q ${opis.rzymski}`,
        od: granice.od,
        do: granice.do,
      };
    });
  }
  const kotwica = wybor.tryb === 'miesiac' ? wybor.miesiac : dzis.slice(0, 7);
  return Array.from({ length: 6 }, (_, indeks) => {
    const iso = przesunMiesiac(kotwica, indeks - 5);
    return { iso, label: etykietaMiesiacaKrotka(iso), ...graniceMiesiaca(iso) };
  });
}

/**
 * Dostępny zakres miesięcy w nawigacji ‹ Miesiąc RRRR ›: od najstarszego
 * wydarzenia w danych do bieżącego miesiąca. Brak wydarzeń = tylko bieżący
 * miesiąc (nie ma po czym skakać w przeszłość).
 */
export function graniceNawigacjiMiesiecy(
  najstarszaData: string | null | undefined,
  dzis: string,
): { min: string; max: string } {
  const max = dzis.slice(0, 7);
  const min =
    najstarszaData && najstarszaData.slice(0, 7) <= max ? najstarszaData.slice(0, 7) : max;
  return { min, max };
}

/** Dostępny zakres lat w nawigacji ‹ RRRR › (od najstarszego wydarzenia). */
export function graniceNawigacjiLat(
  najstarszaData: string | null | undefined,
  dzis: string,
): { min: number; max: number } {
  const max = Number(dzis.slice(0, 4));
  const rokDanych = najstarszaData ? Number(najstarszaData.slice(0, 4)) : max;
  return { min: Math.min(rokDanych, max), max };
}

/**
 * Parametry adresu dla wybranego okresu — wspólne dla linków przełączników,
 * podglądu PDF i eksportu. `typ` i `druzyna` dokładamy tylko, gdy są wybrane,
 * żeby domyślny widok miał czysty adres (`/statystyki?okres=kwartal`).
 */
export function budujParametryOkresu(
  wybor: WyborOkresu,
  dodatki: { typ?: string | null; druzyna?: string | null } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('okres', wybor.tryb);
  if (wybor.tryb === 'kwartal') {
    params.set('rok', String(wybor.rok));
    params.set('q', String(wybor.kwartal));
  } else if (wybor.tryb === 'rok') {
    params.set('rok', String(wybor.rok));
  } else if (wybor.tryb === 'miesiac') {
    params.set('m', wybor.miesiac);
  }
  if (dodatki.typ && dodatki.typ !== 'wszystkie') params.set('typ', dodatki.typ);
  if (dodatki.druzyna) params.set('druzyna', dodatki.druzyna);
  return params;
}

/** Pełny adres ekranu `/statystyki` dla wyboru okresu i dodatkowych filtrów. */
export function linkStatystyk(
  wybor: WyborOkresu,
  dodatki: { typ?: string | null; druzyna?: string | null } = {},
): string {
  return `/statystyki?${budujParametryOkresu(wybor, dodatki).toString()}`;
}
