/**
 * Czysta logika pulpitu trenera — wspólna dla widoku mobilnego (serwerowego)
 * i desktopowego (klienckiego).
 *
 * Wcześniej te same funkcje (`getKolorBorder`, `formatLiczbeWydarzen`) żyły
 * w dwóch plikach po ~500 linii, w których logika, transformacje danych
 * i markup były wymieszane. Efekt: nie dało się ich przetestować, a każda
 * poprawka (np. odmiana „wydarzeń”) wymagała dwóch identycznych zmian.
 * Tu nie ma JSX-a i Reacta — tylko dane wejściowe → dane wyjściowe.
 */
import { DAYS_LONG, MONTHS_PL_GENITIVE, addDays, parseISO, toISO } from './dates';
import { NAZWA_TYPU_WYDARZENIA } from './etykiety-wydarzen';
import type { TreningZObecnoscia } from './dashboard-types';

/** Kolor kropki / tła dla koloru drużyny z bazy (`text`, nullable). */
export function getKolorDruzyny(kolor: string | null | undefined): string {
  switch (kolor) {
    case 'green':
      return 'bg-green-500';
    case 'blue':
      return 'bg-blue-500';
    case 'purple':
      return 'bg-purple-500';
    case 'orange':
      return 'bg-orange-500';
    case 'red':
      return 'bg-red-500';
    case 'yellow':
      return 'bg-yellow-500';
    case 'pink':
      return 'bg-pink-500';
    case 'slate':
      return 'bg-slate-500';
    default:
      return 'bg-blue-500';
  }
}

/** Lewa krawędź karty wydarzenia w kolorze drużyny. */
export function getKolorBorder(kolor: string | null | undefined): string {
  switch (kolor) {
    case 'green':
      return 'border-l-green-500';
    case 'blue':
      return 'border-l-blue-500';
    case 'purple':
      return 'border-l-purple-500';
    case 'orange':
      return 'border-l-orange-500';
    case 'red':
      return 'border-l-red-500';
    case 'yellow':
      return 'border-l-yellow-500';
    case 'pink':
      return 'border-l-pink-500';
    case 'slate':
      return 'border-l-slate-500';
    default:
      return 'border-l-blue-500';
  }
}

/**
 * Plakietka w kolorze drużyny (tło + tekst + ramka) — np. nazwa drużyny przy
 * wydarzeniu. Kolory tekstu to tokeny motywu, więc plakietka jest czytelna
 * także w jasnym motywie.
 */
export function getKolorBadge(kolor: string | null | undefined): string {
  switch (kolor) {
    case 'green':
      return 'bg-green-500/10 text-ok border-green-500/20';
    case 'blue':
      return 'bg-blue-500/10 text-info border-blue-500/20';
    case 'purple':
      return 'bg-purple-500/10 text-fun border-purple-500/20';
    case 'orange':
      return 'bg-orange-500/10 text-warn border-orange-500/20';
    case 'red':
      return 'bg-red-500/10 text-danger border-red-500/20';
    case 'yellow':
      return 'bg-yellow-500/10 text-warn border-yellow-500/20';
    case 'pink':
      return 'bg-pink-500/10 text-fun border-pink-500/20';
    case 'slate':
      return 'bg-overlay-2 text-fg-muted border-line';
    default:
      return 'bg-blue-500/10 text-info border-blue-500/20';
  }
}

/**
 * Skrót identyfikujący drużynę przy wydarzeniu: rocznik, a gdy drużyna go nie
 * ma — nazwa. Na wąskim ekranie sam kolor krawędzi nie wystarcza, żeby
 * odróżnić zajęcia dwóch drużyn tego samego dnia.
 */
export function etykietaDruzyny(trening: {
  druzyna_rocznik?: number | null;
  druzyna_nazwa?: string | null;
}): string | null {
  if (typeof trening.druzyna_rocznik === 'number') return String(trening.druzyna_rocznik);
  const nazwa = trening.druzyna_nazwa?.trim();
  return nazwa ? nazwa : null;
}

/**
 * Polska odmiana rzeczownika po liczbie.
 *
 * `formy` to mianownik liczby pojedynczej, mianownik liczby mnogiej i
 * dopełniacz liczby mnogiej („trening / treningi / treningów”). Reguła:
 * dokładnie 1 → pierwsza forma, końcówka 2–4 poza 12–14 → druga, reszta →
 * trzecia. Jedno miejsce na całą aplikację, żeby „21 treningów” i „22 treningi”
 * odmieniały się tak samo jak „wydarzenia” na pulpicie.
 */
export function odmienPoLiczbie(
  liczba: number,
  [jeden, kilka, wiele]: readonly [string, string, string],
): string {
  const ostatnieDwie = liczba % 100;
  if (liczba === 1) return jeden;
  if (liczba % 10 >= 2 && liczba % 10 <= 4 && (ostatnieDwie < 12 || ostatnieDwie > 14)) {
    return kilka;
  }
  return wiele;
}

/**
 * Polska odmiana rzeczownika „wydarzenie” po liczbie.
 * 1 → wydarzenie, 2–4 (poza 12–14) → wydarzenia, reszta → wydarzeń.
 */
export function formatLiczbeWydarzen(liczba: number): string {
  return odmienPoLiczbie(liczba, ['wydarzenie', 'wydarzenia', 'wydarzeń']);
}

/**
 * Powitanie trenera na pulpicie („Cześć, Adam!”).
 *
 * Imię znamy z `user_metadata.imie` (to samo źródło, którego używa formularz
 * profilu w Ustawieniach), więc nie ma powodu witać wszystkich jednakowym
 * „Cześć trenerze!”. Puste imię — starsze konta, konto demo bez metadanych —
 * wraca do formuły ogólnej, żeby na pulpicie nie pojawiło się „Cześć, !”.
 *
 * Pierwsza litera idzie na wielką: w metadanych da się zapisać „adam”
 * (formularz tego nie wymusza), a powitanie z małej litery czyta się jak błąd.
 */
export function powitanieTrenera(imie?: string | null, wykrzyknik = true): string {
  const czyste = imie?.trim();
  const koncowka = wykrzyknik ? '!' : '';
  if (!czyste) return `Cześć trenerze${koncowka}`;

  return `Cześć, ${czyste.charAt(0).toUpperCase()}${czyste.slice(1)}${koncowka}`;
}

/** Krótka nazwa dnia tygodnia bez kropki („pon”, „wt”, …). */
export function formatDzienTyg(data: Date): string {
  return data.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', '');
}

/**
 * Długa etykieta dnia bez przecinka i z małej litery: „poniedziałek 14 grudnia”.
 * Używana w nagłówku karty „Dziś” na telefonie, gdzie dzień i data stoją obok
 * siebie w jednej linii zielonego paska.
 */
export function formatDzienDlugoPL(iso: string): string {
  const data = parseISO(iso);
  return `${DAYS_LONG[data.getDay()].toLowerCase()} ${data.getDate()} ${MONTHS_PL_GENITIVE[data.getMonth()]}`;
}

/**
 * Nagłówek daty nad listą wydarzeń dnia: „PIĄTEK, 18 GRUDNIA”.
 *
 * Ten sam format obowiązuje nagłówek dnia z wydarzeniami i nagłówek dnia
 * wolnego (Wariant B), dzięki czemu oba typy dni wyrównują się do jednej osi.
 */
export function formatDzienNaglowekPL(iso: string): string {
  const data = parseISO(iso);
  const dzien = DAYS_LONG[data.getDay()].toUpperCase();
  const miesiac = MONTHS_PL_GENITIVE[data.getMonth()].toUpperCase();
  return `${dzien}, ${data.getDate()} ${miesiac}`;
}

/**
 * Oznaczenie meczu/sparingu dla drugiego wiersza karty mobilnej.
 *
 * `is_home` jest `NULL` dla wydarzeń zapisanych przed wprowadzeniem pola —
 * traktujemy je jak mecz u siebie, tak samo jak `lib/sezon-para.ts`.
 * Gdy trener nie wpisał przeciwnika, etykieta nie zostaje pusta: pokazuje
 * miejsce wydarzenia, a bez niego czytelny opis strony (`u siebie` / `na wyjeździe`).
 */
export type OznaczenieMeczu = {
  skrot: 'D' | 'W';
  opis: 'Mecz u siebie' | 'Mecz na wyjeździe';
  etykieta: string;
};

export function oznaczenieMeczu(wydarzenie: {
  typ?: string | null;
  przeciwnik?: string | null;
  miejsce?: string | null;
  is_home?: boolean | null;
}): OznaczenieMeczu | null {
  const typ = wydarzenie.typ?.trim().toLowerCase();
  if (typ !== 'mecz' && typ !== 'sparing') return null;

  const uSiebie = wydarzenie.is_home ?? true;
  const skrot = uSiebie ? 'D' : 'W';
  const opis = uSiebie ? 'Mecz u siebie' : 'Mecz na wyjeździe';
  const przeciwnik = wydarzenie.przeciwnik?.trim();
  const miejsce = wydarzenie.miejsce?.trim();
  const etykieta = przeciwnik || miejsce || (uSiebie ? 'u siebie' : 'na wyjeździe');

  return { skrot, opis, etykieta };
}

/**
 * Nazwa typu wydarzenia do wyświetlenia: „Mecz”, „Trening”, „Sparing”…
 *
 * Klucz z bazy (`trening_motoryczny`) tłumaczymy na etykietę z jednego
 * słownika (`NAZWA_TYPU_WYDARZENIA`), a nie „kapitalizujemy” surowego stringa —
 * wcześniej nowy typ z podkreśleniem wyciekał na ekran jako „Trening_motoryczny”.
 * Typ spoza słownika dostaje tylko wielką literę na początku (zachowanie sprzed
 * zmiany, np. dla „INNE”).
 *
 * Wielka litera trafia wyłącznie na początek. Wiersze wydarzeń używały wcześniej
 * CSS `capitalize`, a to podnosi każde słowo — z „mecz vs Zuch Orzepowice”
 * robiło się „Mecz Vs Zuch Orzepowice”, więc skrót „vs” wyglądał jak nazwa.
 */
export function formatTypWydarzenia(typ: string | null | undefined): string {
  const nazwa = typ?.trim();
  if (!nazwa) return '';
  return NAZWA_TYPU_WYDARZENIA[nazwa] ?? nazwa.charAt(0).toUpperCase() + nazwa.slice(1);
}

/** Sortuje wydarzenia po godzinie, nie zmieniając wejściowej tablicy. */
export function sortujPoGodzinie(wydarzenia: readonly TreningZObecnoscia[]): TreningZObecnoscia[] {
  return [...wydarzenia].sort((a, b) => a.godzina.localeCompare(b.godzina));
}

/**
 * Wydarzenia od podanego dnia WŁĄCZNIE, posortowane rosnąco, maks. `limit`.
 *
 * Dzień startowy liczy się sam, bo „Nadchodzące” to najbliższe zajęcia —
 * a te najczęściej wypadają dziś (np. dzisiejszy mecz o 18:00). Wcześniejsza
 * wersja z porównaniem `>` wyrzucała cały dzisiejszy dzień, więc po usunięciu
 * karty „Dziś w planie” dzisiejsze zajęcia nie były widoczne na pulpicie
 * w żadnej liście.
 */
export function wybierzNadchodzace(
  wydarzenia: readonly TreningZObecnoscia[],
  odDniaISO: string,
  limit = 3,
): TreningZObecnoscia[] {
  return wydarzenia
    .filter((wydarzenie) => wydarzenie.data >= odDniaISO)
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, limit);
}

/** Procent frekwencji miesiąca albo `null`, gdy nie ma jeszcze wpisów. */
export function obliczProcentFrekwencji(frekwencja: {
  obecni: number;
  total: number;
}): number | null {
  if (frekwencja.total <= 0) return null;
  return Math.round((frekwencja.obecni / frekwencja.total) * 100);
}

/** Kolor paska postępu frekwencji (progi 80% / 60%). */
export function kolorPaskaFrekwencji(procent: number | null): string {
  if (procent === null) return 'bg-transparent';
  if (procent >= 80) return 'bg-gradient-to-r from-green-500 to-green-400';
  if (procent >= 60) return 'bg-gradient-to-r from-yellow-500 to-yellow-400';
  return 'bg-gradient-to-r from-red-500 to-red-400';
}

/**
 * Dni listy mobilnej: bieżący dzień pierwszy, potem kolejne dni.
 *
 * Lista tygodnia startowała od poniedziałku, więc w środę pierwsze dwa wiersze
 * to były dni, które już minęły („wolne”), a dzisiejszy plan trzeba było
 * wypatrywać w środku listy. Trener przewija ekran w dół, więc lista ma iść
 * od dziś w przód — dni sprzed dzisiaj wypadają.
 *
 * Gdy oglądany tydzień nie zawiera dzisiaj (strzałki ‹ ›), dni zostają
 * w kolejności kalendarzowej: to podgląd historii albo planu na przyszłość
 * i wtedy „pierwszy dzień” jest po prostu poniedziałkiem tego tygodnia.
 */
export function dniOdDzisiaj(dniISO: readonly string[], dzisISO: string): string[] {
  const startIdx = dniISO.indexOf(dzisISO);
  if (startIdx <= 0) return [...dniISO];
  return dniISO.slice(startIdx);
}

/** Liczba dni w oknie mobilnego pulpitu: dzisiaj + 4 kolejne dni kalendarzowe. */
export const DNI_PULPITU_MOBILNEGO = 5;

/**
 * Okno mobilnego pulpitu: dzisiaj oraz dokładnie 4 kolejne dni kalendarzowe.
 *
 * Lista nie zależy od dnia tygodnia ani od tego, czy w kolejnych dniach są
 * wydarzenia — dni wolne też dostają nagłówek daty i pasek `wolne` (Wariant B).
 * Dzięki temu trener zawsze widzi ten sam horyzont planu, także w środku tygodnia.
 */
export function dniPulpituMobilnego(dzisISO: string): string[] {
  const start = parseISO(dzisISO);
  return Array.from({ length: DNI_PULPITU_MOBILNEGO }, (_, indeks) =>
    toISO(addDays(start, indeks)),
  );
}

/**
 * Trzy dni do siatki mobilnej: począwszy od dzisiaj, a gdy tydzień się kończy
 * — dopełnione dniami z początku tygodnia (żeby siatka nie miała dziur).
 */
export function wybierzDniMobile(dniISO: readonly string[], dzisISO: string): string[] {
  const startIdx = dniISO.findIndex((iso) => iso === dzisISO);
  if (startIdx === -1) return dniISO.slice(0, 3);

  const start = dniISO.slice(startIdx, startIdx + 3);
  const brakuje = 3 - start.length;
  if (brakuje > 0) {
    return [...dniISO.slice(0, startIdx).slice(-brakuje), ...start];
  }
  return start;
}
