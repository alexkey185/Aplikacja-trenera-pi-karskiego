/**
 * Moduł Klubu (Kierownik / Właściciel) — czysta logika bez Supabase i Reacta.
 *
 * Wszystko, co da się policzyć w Node, siedzi tutaj: normalizacja zakładek
 * i filtrów z URL, agregacje KPI wielu drużyn, raporty (frekwencja, zajęcia),
 * generowanie CSV (BOM + `;` + ochrona przed CSV injection) oraz opisy
 * dziennika zmian. Dzięki temu `lib/klub.test.ts` sprawdza reguły bez bazy,
 * a strona `/klub`, route handler `/api/klub/raport` i wydruk A4 korzystają
 * z tych samych funkcji — liczby w podglądzie, CSV i PDF nie mogą się rozjechać.
 *
 * Dostęp do modułu pilnują serwer i baza (`team_role_is_manager`, RLS, RPC),
 * a nie ten plik: `czyKierownikKlubu` służy tylko do ukrycia/pokazania UI.
 */

import { addDays, formatDisplay, MONTHS_PL, pad2, parseISO, toISO } from './dates';

// ── Zakładki ──────────────────────────────────────────────────────────────────

export const TABY_KLUBU = [
  { id: 'przeglad', label: 'Przegląd klubu' },
  { id: 'raporty', label: 'Raporty PDF / CSV' },
  { id: 'obiekty', label: 'Obiekty' },
  { id: 'klub', label: 'Klub i Własność' },
  { id: 'dziennik', label: 'Dziennik zmian' },
] as const;

export type TabKlubu = (typeof TABY_KLUBU)[number]['id'];

/** `?tab=` z adresu → konkretna zakładka (nieznana wartość = przegląd). */
export function normalizujTabKlubu(wartosc: string | string[] | null | undefined): TabKlubu {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  return TABY_KLUBU.some((tab) => tab.id === v) ? (v as TabKlubu) : 'przeglad';
}

// ── Dostęp ────────────────────────────────────────────────────────────────────

/**
 * Czy użytkownik jest kierownikiem (lub właścicielem) w co najmniej jednej
 * drużynie. `getDruzyny()` zwraca właściciela już jako `admin`
 * (`resolveDruzynaRola`), więc wystarczy sprawdzić rolę.
 */
export function czyKierownikKlubu(druzyny: readonly { rola: string }[]): boolean {
  return druzyny.some((druzyna) => druzyna.rola === 'admin');
}

/** Tylko drużyny, w których użytkownik jest właścicielem lub zaproszonym `adminem`. */
export function druzynyZarzadzane<T extends { rola: string }>(druzyny: readonly T[]): T[] {
  return druzyny.filter((druzyna) => druzyna.rola === 'admin');
}

// ── Miesiące ──────────────────────────────────────────────────────────────────

/** `YYYY-MM` z adresu albo bieżący miesiąc (wg `dzis` w strefie Europy/Warszawy). */
export function normalizujMiesiac(
  wartosc: string | string[] | null | undefined,
  dzis: string,
): string {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  if (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return v;
  return dzis.slice(0, 7);
}

export function graniceMiesiaca(miesiac: string): { od: string; do: string } {
  const [rok, mies] = miesiac.split('-').map(Number);
  const od = `${rok}-${pad2(mies)}-01`;
  const dni = new Date(rok, mies, 0).getDate();
  return { od, do: `${rok}-${pad2(mies)}-${pad2(dni)}` };
}

/** Przesuwa miesiąc o `delta` (np. -1 = poprzedni) — do strzałek pod przeglądem. */
export function przesunMiesiac(miesiac: string, delta: number): string {
  const [rok, mies] = miesiac.split('-').map(Number);
  const data = new Date(rok, mies - 1 + delta, 1);
  return `${data.getFullYear()}-${pad2(data.getMonth() + 1)}`;
}

export function etykietaMiesiaca(miesiac: string): string {
  const [rok, mies] = miesiac.split('-').map(Number);
  return `${MONTHS_PL[mies - 1] ?? miesiac} ${rok}`;
}

// ── Przegląd klubu (multi-team) ───────────────────────────────────────────────

export type DruzynaKlubu = {
  id: string;
  nazwa: string;
  kolor: string;
  rocznik?: number | null;
  logo_url?: string | null;
};

export type ZawodnikKlubu = {
  id: number;
  imie: string;
  nazwisko: string;
  druzyna_id: string;
};

export type WydarzenieKlubu = {
  id: number;
  druzyna_id: string;
  data: string;
  godzina: string;
  typ: string;
};

export type WpisObecnosciKlubu = {
  trening_id: number;
  zawodnik_id: number;
  status: string;
};

/** Statusy liczone jako obecność — tak samo jak w statystykach i pulpicie. */
export function czyStatusObecny(status: string): boolean {
  return status === 'obecny' || status === 'spozniony';
}

/** Procent z zaokrągleniem do liczby całkowitej; `null`, gdy nie ma mianownika. */
export function procent(licznik: number, mianownik: number): number | null {
  if (mianownik <= 0) return null;
  return Math.round((100 * licznik) / mianownik);
}

export type PrzegladDruzyny = {
  id: string;
  nazwa: string;
  kolor: string;
  liczbaZawodnikow: number;
  frekwencjaProcent: number | null;
  obecni: number;
  wpisyObecnosci: number;
  brakiObecnosci: number;
  zawodnicyZKontem: number;
  pokrycieRodzicowProcent: number | null;
};

export type BrakObecnosci = {
  id: number;
  druzynaId: string;
  druzynaNazwa: string;
  druzynaKolor: string;
  data: string;
  godzina: string;
  typ: string;
};

export type PrzegladKlubu = {
  miesiac: string;
  kpi: {
    liczbaZawodnikow: number;
    liczbaDruzyn: number;
    frekwencjaProcent: number | null;
    obecni: number;
    wpisyObecnosci: number;
    brakiObecnosci: number;
    zawodnicyZKontem: number;
    pokrycieRodzicowProcent: number | null;
  };
  druzyny: PrzegladDruzyny[];
  braki: BrakObecnosci[];
};

/**
 * KPI klubu za wybrany miesiąc (multi-team).
 *
 * Zakres „odbytych” liczymy jak statystyki: wydarzenia z `data <= dzis`
 * (przyszłe zajęcia nie mają jeszcze frekwencji, więc nie mogą zaniżać
 * procentu ani zawyżać braków). Brak obecności = odbyło się wydarzenie,
 * a w `obecnosc` nie ma dla niego ani jednego wiersza.
 */
export function obliczPrzegladKlubu({
  druzyny,
  zawodnicy,
  wydarzenia,
  obecnosci,
  zawodnicyZKontem,
  miesiac,
  dzis,
}: {
  druzyny: readonly DruzynaKlubu[];
  zawodnicy: readonly ZawodnikKlubu[];
  wydarzenia: readonly WydarzenieKlubu[];
  obecnosci: readonly WpisObecnosciKlubu[];
  /** ID zawodników, którzy mają choć jednego opiekuna w `zawodnik_opiekunowie`. */
  zawodnicyZKontem: readonly number[];
  miesiac: string;
  dzis: string;
}): PrzegladKlubu {
  const druzynyMap = new Map(druzyny.map((druzyna) => [druzyna.id, druzyna]));
  const zawodnicyDruzyn = zawodnicy.filter((z) => druzynyMap.has(z.druzyna_id));
  const kontemSet = new Set(zawodnicyZKontem);
  const { od, do: doMiesiaca } = graniceMiesiaca(miesiac);
  const gornaGranica = doMiesiaca < dzis ? doMiesiaca : dzis;

  const wydarzeniaMiesiaca = wydarzenia
    .filter((w) => druzynyMap.has(w.druzyna_id))
    .filter((w) => w.data >= od && w.data <= gornaGranica);

  const wydarzenieIds = new Set(wydarzeniaMiesiaca.map((w) => w.id));
  const wpisyWedlugWydarzenia = new Map<number, { wpisy: number; obecni: number }>();
  for (const wpis of obecnosci) {
    if (!wydarzenieIds.has(wpis.trening_id)) continue;
    const biezacy = wpisyWedlugWydarzenia.get(wpis.trening_id) ?? { wpisy: 0, obecni: 0 };
    biezacy.wpisy += 1;
    if (czyStatusObecny(wpis.status)) biezacy.obecni += 1;
    wpisyWedlugWydarzenia.set(wpis.trening_id, biezacy);
  }

  const druzynyWynik: PrzegladDruzyny[] = [];
  const braki: BrakObecnosci[] = [];

  for (const druzyna of druzyny) {
    const zawodnicyDruzyny = zawodnicyDruzyn.filter((z) => z.druzyna_id === druzyna.id);
    const wydarzeniaDruzyny = wydarzeniaMiesiaca.filter((w) => w.druzyna_id === druzyna.id);

    let wpisyObecnosci = 0;
    let obecni = 0;
    let brakiObecnosci = 0;

    for (const wydarzenie of wydarzeniaDruzyny) {
      const licznik = wpisyWedlugWydarzenia.get(wydarzenie.id);
      if (!licznik || licznik.wpisy === 0) {
        brakiObecnosci += 1;
        braki.push({
          id: wydarzenie.id,
          druzynaId: druzyna.id,
          druzynaNazwa: druzyna.nazwa,
          druzynaKolor: druzyna.kolor,
          data: wydarzenie.data,
          godzina: wydarzenie.godzina,
          typ: wydarzenie.typ,
        });
        continue;
      }
      wpisyObecnosci += licznik.wpisy;
      obecni += licznik.obecni;
    }

    const zawodnicyZKontemWDruzynie = zawodnicyDruzyny.filter((z) => kontemSet.has(z.id)).length;

    druzynyWynik.push({
      id: druzyna.id,
      nazwa: druzyna.nazwa,
      kolor: druzyna.kolor,
      liczbaZawodnikow: zawodnicyDruzyny.length,
      frekwencjaProcent: procent(obecni, wpisyObecnosci),
      obecni,
      wpisyObecnosci,
      brakiObecnosci,
      zawodnicyZKontem: zawodnicyZKontemWDruzynie,
      pokrycieRodzicowProcent: procent(zawodnicyZKontemWDruzynie, zawodnicyDruzyny.length),
    });
  }

  const wpisyRazem = druzynyWynik.reduce((suma, d) => suma + d.wpisyObecnosci, 0);
  const obecniRazem = druzynyWynik.reduce((suma, d) => suma + d.obecni, 0);
  const zawodnicyRazem = druzynyWynik.reduce((suma, d) => suma + d.liczbaZawodnikow, 0);
  const kontemRazem = druzynyWynik.reduce((suma, d) => suma + d.zawodnicyZKontem, 0);

  braki.sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina));

  return {
    miesiac,
    kpi: {
      liczbaZawodnikow: zawodnicyRazem,
      liczbaDruzyn: druzyny.length,
      frekwencjaProcent: procent(obecniRazem, wpisyRazem),
      obecni: obecniRazem,
      wpisyObecnosci: wpisyRazem,
      brakiObecnosci: druzynyWynik.reduce((suma, d) => suma + d.brakiObecnosci, 0),
      zawodnicyZKontem: kontemRazem,
      pokrycieRodzicowProcent: procent(kontemRazem, zawodnicyRazem),
    },
    druzyny: druzynyWynik,
    braki,
  };
}

// ── Raporty: okres, frekwencja, zajęcia ───────────────────────────────────────

export type DaneKlubu = {
  druzyny: readonly DruzynaKlubu[];
  zawodnicy: readonly ZawodnikKlubu[];
  wydarzenia: readonly WydarzenieKlubu[];
  obecnosci: readonly WpisObecnosciKlubu[];
};

export type RodzajRaportu = 'frekwencja' | 'zajecia';
export type OkresRaportu = 'miesiac' | '30dni' | 'sezon';

export const RODZAJE_RAPORTU = [
  { id: 'frekwencja', label: 'Frekwencja zawodników' },
  { id: 'zajecia', label: 'Podsumowanie zajęć' },
] as const;

export const OKRESY_RAPORTU = [
  { id: 'miesiac', label: 'Wybrany miesiąc' },
  { id: '30dni', label: 'Ostatnie 30 dni' },
  { id: 'sezon', label: 'Ten sezon (01.08–30.06)' },
] as const;

export function normalizujRodzajRaportu(
  wartosc: string | string[] | null | undefined,
): RodzajRaportu {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  return v === 'zajecia' ? 'zajecia' : 'frekwencja';
}

export function normalizujOkresRaportu(
  wartosc: string | string[] | null | undefined,
): OkresRaportu {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  if (v === '30dni' || v === 'sezon') return v;
  return 'miesiac';
}

/**
 * Zakres dat raportu + etykieta do nagłówka.
 *
 * Sezon to 01.08–30.06 (tak jak w `/sezon`): od sierpnia do czerwca następnego
 * roku. W lipcu (między sezonami) `dzis` wskazuje jeszcze sezon, który się
 * właśnie skończył — inaczej „Ten sezon” byłby pustym zakresem w przyszłości.
 */
export function zakresRaportu(
  okres: OkresRaportu,
  miesiac: string | null | undefined,
  dzis: string,
): { od: string; do: string; etykieta: string } {
  if (okres === '30dni') {
    const od = toISO(addDays(parseISO(dzis), -29));
    return { od, do: dzis, etykieta: `Ostatnie 30 dni (${formatDisplay(od)}–${formatDisplay(dzis)})` };
  }
  if (okres === 'sezon') {
    const rok = Number(dzis.slice(0, 4));
    const mies = Number(dzis.slice(5, 7));
    const start = mies >= 8 ? rok : rok - 1;
    return {
      od: `${start}-08-01`,
      do: `${start + 1}-06-30`,
      etykieta: `Sezon ${start}/${start + 1}`,
    };
  }
  const m = normalizujMiesiac(miesiac, dzis);
  const granice = graniceMiesiaca(m);
  return { od: granice.od, do: granice.do, etykieta: etykietaMiesiaca(m) };
}

export type WierszRaportuFrekwencja = {
  zawodnikId: number;
  zawodnik: string;
  druzynaId: string;
  druzyna: string;
  obecnosci: number;
  zajecia: number;
  procent: number | null;
};

/**
 * Frekwencja zawodników w okresie.
 *
 * Mianownik to liczba odbytych zajęć drużyny w okresie (`data <= dzis`), a nie
 * liczba wpisów zawodnika — dzięki temu zawodnik bez ani jednego wpisu pokazuje
 * „0 z 8 (0%)”, a nie znika z listy albo dziedziczy 100%.
 */
export function zbudujRaportFrekwencji(
  dane: DaneKlubu,
  filtr: { druzynaId: string | null; od: string; do: string; dzis: string },
): WierszRaportuFrekwencja[] {
  const druzyny = filtr.druzynaId
    ? dane.druzyny.filter((druzyna) => druzyna.id === filtr.druzynaId)
    : dane.druzyny;
  const druzynyMap = new Map(druzyny.map((druzyna) => [druzyna.id, druzyna]));

  const wydarzenia = dane.wydarzenia
    .filter((w) => druzynyMap.has(w.druzyna_id))
    .filter((w) => w.data >= filtr.od && w.data <= filtr.do && w.data <= filtr.dzis);
  const odbytychWedlugDruzyny = new Map<string, number>();
  const wydarzenieDoDruzyny = new Map<number, string>();
  for (const wydarzenie of wydarzenia) {
    wydarzenieDoDruzyny.set(wydarzenie.id, wydarzenie.druzyna_id);
    odbytychWedlugDruzyny.set(
      wydarzenie.druzyna_id,
      (odbytychWedlugDruzyny.get(wydarzenie.druzyna_id) ?? 0) + 1,
    );
  }

  const obecnosciWedlugZawodnika = new Map<number, number>();
  for (const wpis of dane.obecnosci) {
    if (!wydarzenieDoDruzyny.has(wpis.trening_id)) continue;
    if (!czyStatusObecny(wpis.status)) continue;
    obecnosciWedlugZawodnika.set(
      wpis.zawodnik_id,
      (obecnosciWedlugZawodnika.get(wpis.zawodnik_id) ?? 0) + 1,
    );
  }

  const wynik: WierszRaportuFrekwencja[] = [];
  for (const zawodnik of dane.zawodnicy) {
    const druzyna = druzynyMap.get(zawodnik.druzyna_id);
    if (!druzyna) continue;
    const zajecia = odbytychWedlugDruzyny.get(druzyna.id) ?? 0;
    const obecnosci = obecnosciWedlugZawodnika.get(zawodnik.id) ?? 0;
    wynik.push({
      zawodnikId: zawodnik.id,
      zawodnik: `${zawodnik.imie} ${zawodnik.nazwisko}`.trim(),
      druzynaId: druzyna.id,
      druzyna: druzyna.nazwa,
      obecnosci,
      zajecia,
      procent: procent(obecnosci, zajecia),
    });
  }

  wynik.sort(
    (a, b) =>
      a.druzyna.localeCompare(b.druzyna, 'pl') ||
      a.zawodnik.localeCompare(b.zawodnik, 'pl'),
  );
  return wynik;
}

export type WierszRaportuZajec = {
  druzynaId: string;
  druzyna: string;
  treningi: number;
  mecze: number;
  sparingiTurnieje: number;
  odbytych: number;
  uzupelnioneListy: number;
  brakujaceListy: number;
};

/** Podsumowanie odbytych zajęć per drużyna (typy + kompletność list obecności). */
export function zbudujRaportZajec(
  dane: DaneKlubu,
  filtr: { druzynaId: string | null; od: string; do: string; dzis: string },
): WierszRaportuZajec[] {
  const druzyny = filtr.druzynaId
    ? dane.druzyny.filter((druzyna) => druzyna.id === filtr.druzynaId)
    : dane.druzyny;
  const druzynyMap = new Map(druzyny.map((druzyna) => [druzyna.id, druzyna]));

  const wydarzenia = dane.wydarzenia
    .filter((w) => druzynyMap.has(w.druzyna_id))
    .filter((w) => w.data >= filtr.od && w.data <= filtr.do && w.data <= filtr.dzis);
  const zWpisami = new Set(dane.obecnosci.map((wpis) => wpis.trening_id));

  const wynik: WierszRaportuZajec[] = druzyny.map((druzyna) => {
    const wydarzeniaDruzyny = wydarzenia.filter((w) => w.druzyna_id === druzyna.id);
    const odbytych = wydarzeniaDruzyny.length;
    const uzupelnioneListy = wydarzeniaDruzyny.filter((w) => zWpisami.has(w.id)).length;
    return {
      druzynaId: druzyna.id,
      druzyna: druzyna.nazwa,
      // Motoryka to też trening — bez tego kolumna „Treningi” nie sumowała się
      // z „odbytymi” zajęciami, a raport klubu gubił nowy typ wydarzenia.
      treningi: wydarzeniaDruzyny.filter(
        (w) => w.typ === 'trening' || w.typ === 'trening_motoryczny',
      ).length,
      mecze: wydarzeniaDruzyny.filter((w) => w.typ === 'mecz').length,
      sparingiTurnieje: wydarzeniaDruzyny.filter(
        (w) => w.typ === 'sparing' || w.typ === 'turniej',
      ).length,
      odbytych,
      uzupelnioneListy,
      brakujaceListy: odbytych - uzupelnioneListy,
    };
  });

  wynik.sort((a, b) => a.druzyna.localeCompare(b.druzyna, 'pl'));
  return wynik;
}

export type TabelaRaportu = {
  naglowki: string[];
  wiersze: (string | number | null)[][];
};

export const NAGLOWKI_FREKWENCJI = [
  'Zawodnik',
  'Drużyna',
  'Obecności',
  'Odbyte zajęcia',
  'Frekwencja (%)',
];

export const NAGLOWKI_ZAJEC = [
  'Drużyna',
  'Treningi',
  'Mecze',
  'Sparingi i turnieje',
  'Odbyte zajęcia',
  'Uzupełnione listy obecności',
  'Brakujące listy obecności',
];

/** Gotowy raport jednego rodzaju: nagłówek okresu + tabela (podgląd/CSV/PDF). */
export type RaportKlubu = {
  rodzaj: RodzajRaportu;
  etykietaOkresu: string;
  od: string;
  do: string;
  tabela: TabelaRaportu;
};

/**
 * Jedna reprezentacja tabeli dla podglądu w zakładce, CSV i wydruku A4.
 * Dzięki temu kolumny i liczby są identyczne w każdym z trzech miejsc.
 */
export function tabelaRaportu(
  rodzaj: RodzajRaportu,
  frekwencja: readonly WierszRaportuFrekwencja[],
  zajecia: readonly WierszRaportuZajec[],
): TabelaRaportu {
  if (rodzaj === 'zajecia') {
    return {
      naglowki: NAGLOWKI_ZAJEC,
      wiersze: zajecia.map((w) => [
        w.druzyna,
        w.treningi,
        w.mecze,
        w.sparingiTurnieje,
        w.odbytych,
        w.uzupelnioneListy,
        w.brakujaceListy,
      ]),
    };
  }
  return {
    naglowki: NAGLOWKI_FREKWENCJI,
    wiersze: frekwencja.map((w) => [
      w.zawodnik,
      w.druzyna,
      w.obecnosci,
      w.zajecia,
      w.procent,
    ]),
  };
}

// ── CSV (polski Excel: UTF-8 z BOM, separator `;`) ───────────────────────────

/**
 * Komórka CSV z ochroną przed CSV injection.
 *
 * Wartości zaczynające się od `=`, `+`, `-`, `@` (albo tabulatora/CR) Excel
 * potrafi potraktować jako formułę — np. nazwa drużyny `=HYPERLINK(...)`.
 * Prefiks `'` zamienia taką komórkę w zwykły tekst. Cudzysłowy, średniki
 * i znaki nowej linii wymagają objęcia komórki cudzysłowami (z podwojeniem
 * wewnętrznych cudzysłowów). Liczby zapisujemy bez cudzysłowów i bez sanitacji.
 */
export function komorkaCsv(wartosc: string | number | null | undefined): string {
  if (wartosc === null || wartosc === undefined) return '';

  if (typeof wartosc === 'number') {
    return Number.isFinite(wartosc) ? String(wartosc) : '';
  }

  let tekst = wartosc;
  if (/^[=+\-@\t\r]/.test(tekst)) {
    tekst = `'${tekst}`;
  }
  if (/[;"\r\n]/.test(tekst)) {
    tekst = `"${tekst.replace(/"/g, '""')}"`;
  }
  return tekst;
}

/** Cały plik CSV: BOM (polskie znaki w Excelu) + nagłówki + wiersze. */
export function generujCsv(
  naglowki: readonly string[],
  wiersze: readonly (readonly (string | number | null | undefined)[])[],
): string {
  const linie = [naglowki, ...wiersze].map((wiersz) =>
    wiersz.map((komorka) => komorkaCsv(komorka)).join(';'),
  );
  return `\uFEFF${linie.join('\r\n')}\r\n`;
}

export function csvRaportu(tabela: TabelaRaportu): string {
  return generujCsv(tabela.naglowki, tabela.wiersze);
}

// ── Dziennik zmian (audit_log) ────────────────────────────────────────────────

export type KategoriaAudytu = 'kadra' | 'kalendarz' | 'sztab';

export const FILTRY_AUDYTU = [
  { id: 'wszystkie', label: 'Wszystkie' },
  { id: 'kadra', label: 'Kadra' },
  { id: 'kalendarz', label: 'Kalendarz' },
  { id: 'sztab', label: 'Sztab' },
] as const;

export type FiltrAudytu = (typeof FILTRY_AUDYTU)[number]['id'];

export function normalizujFiltrAudytu(
  wartosc: string | string[] | null | undefined,
): FiltrAudytu {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  return FILTRY_AUDYTU.some((f) => f.id === v) ? (v as FiltrAudytu) : 'wszystkie';
}

export type WpisAudytu = {
  id: number;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
};

export type ZdarzenieDziennika = {
  id: number;
  action: string;
  kategoria: KategoriaAudytu | 'inne';
  etykieta: string;
  opis: string | null;
  druzynaNazwa: string | null;
  /** Data i godzina w `Europe/Warsaw`, gotowa do wyświetlenia. */
  data: string;
};

const KATEGORIE_AKCJI: Record<string, { kategoria: KategoriaAudytu; etykieta: string }> = {
  delete_zawodnik: { kategoria: 'kadra', etykieta: 'Usunięto zawodnika' },
  move_trening: { kategoria: 'kalendarz', etykieta: 'Przeniesiono wydarzenie' },
  delete_trening: { kategoria: 'kalendarz', etykieta: 'Usunięto wydarzenie' },
  create_okres_wolny: { kategoria: 'kalendarz', etykieta: 'Dodano okres wolny' },
  create_obiekt: { kategoria: 'kalendarz', etykieta: 'Dodano obiekt' },
  update_obiekt: { kategoria: 'kalendarz', etykieta: 'Zmieniono obiekt' },
  delete_obiekt: { kategoria: 'kalendarz', etykieta: 'Usunięto obiekt' },
  invite_member: { kategoria: 'sztab', etykieta: 'Zaproszono do sztabu' },
  remove_member: { kategoria: 'sztab', etykieta: 'Usunięto członka sztabu' },
  revoke_invite: { kategoria: 'sztab', etykieta: 'Cofnięto zaproszenie' },
  transfer_team_ownership: { kategoria: 'sztab', etykieta: 'Przekazano własność drużyny' },
  update_club_logo: { kategoria: 'sztab', etykieta: 'Zmieniono herb drużyny' },
};

export function kategoriaAkcjiAudytu(action: string): KategoriaAudytu | 'inne' {
  return KATEGORIE_AKCJI[action]?.kategoria ?? 'inne';
}

export function etykietaAkcjiAudytu(action: string): string {
  return KATEGORIE_AKCJI[action]?.etykieta ?? 'Inna operacja';
}

function tekstZDetails(details: Record<string, unknown> | null, klucz: string): string | null {
  const wartosc = details?.[klucz];
  if (typeof wartosc === 'string' && wartosc.trim()) return wartosc.trim();
  if (typeof wartosc === 'number') return String(wartosc);
  return null;
}

/** Krótki, czytelny dopisek do zdarzenia (np. „Nowa data: 2026-12-22”). */
export function opisAudytu(
  action: string,
  details: Record<string, unknown> | null,
  entityId: string | null,
): string | null {
  switch (action) {
    case 'delete_zawodnik': {
      const imie = tekstZDetails(details, 'imie');
      const nazwisko = tekstZDetails(details, 'nazwisko');
      const pelne = [imie, nazwisko].filter(Boolean).join(' ');
      return pelne || (entityId ? `Zawodnik #${entityId}` : null);
    }
    case 'move_trening': {
      const nowaData = tekstZDetails(details, 'newDate');
      return nowaData ? `Nowa data: ${nowaData}` : null;
    }
    case 'delete_trening': {
      const typ = tekstZDetails(details, 'typ');
      const data = tekstZDetails(details, 'data');
      const czesci = [typ, data].filter(Boolean);
      if (czesci.length > 0) return czesci.join(' · ');
      return entityId ? `Wydarzenie #${entityId}` : null;
    }
    case 'invite_member':
    case 'remove_member': {
      const email = tekstZDetails(details, 'email');
      const rola = tekstZDetails(details, 'rola');
      const etykietaRoli = rola === 'admin' ? 'Kierownik' : rola === 'trener' ? 'Trener' : null;
      return [etykietaRoli, email].filter(Boolean).join(' · ') || null;
    }
    case 'transfer_team_ownership': {
      const nowy = tekstZDetails(details, 'new_owner_id');
      return nowy ? `Nowy właściciel: ${nowy.slice(0, 8)}…` : null;
    }
    case 'create_okres_wolny': {
      const nazwa = tekstZDetails(details, 'nazwa');
      const od = tekstZDetails(details, 'od');
      const doDnia = tekstZDetails(details, 'do_dnia');
      return (
        [nazwa, od && doDnia ? `${od} – ${doDnia}` : null].filter(Boolean).join(' · ') || null
      );
    }
    case 'update_club_logo':
      return tekstZDetails(details, 'druzyny') ?? null;
    case 'create_obiekt':
    case 'update_obiekt':
    case 'delete_obiekt': {
      const nazwa = tekstZDetails(details, 'nazwa');
      const druzyn = tekstZDetails(details, 'liczba_druzyn');
      const czesci = [nazwa, druzyn && Number(druzyn) > 1 ? `${druzyn} drużyn` : null];
      return czesci.filter(Boolean).join(' · ') || (entityId ? `Obiekt ${entityId.slice(0, 8)}…` : null);
    }
    default:
      return null;
  }
}

const FORMAT_DATY_AUDYTU = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'Europe/Warsaw',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** ISO z bazy → „20.12.2026, 14:05” w strefie Europy/Warszawy. */
export function formatujDateAudytu(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return FORMAT_DATY_AUDYTU.format(data);
}

export function przygotujDziennik(
  wpisy: readonly WpisAudytu[],
  nazwyDruzyn: Readonly<Record<string, string>>,
): ZdarzenieDziennika[] {
  return wpisy.map((wpis) => {
    const druzynaId =
      wpis.details && typeof wpis.details.druzyna_id === 'string'
        ? wpis.details.druzyna_id
        : null;
    return {
      id: wpis.id,
      action: wpis.action,
      kategoria: kategoriaAkcjiAudytu(wpis.action),
      etykieta: etykietaAkcjiAudytu(wpis.action),
      opis: opisAudytu(wpis.action, wpis.details, wpis.entity_id),
      druzynaNazwa: druzynaId ? (nazwyDruzyn[druzynaId] ?? null) : null,
      data: formatujDateAudytu(wpis.created_at),
    };
  });
}
