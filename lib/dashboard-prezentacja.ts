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
import type { StatsMap, TreningZObecnoscia } from './dashboard-types';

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

/** Krótka nazwa dnia tygodnia bez kropki („pon”, „wt”, …). */
export function formatDzienTyg(data: Date): string {
  return data.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', '');
}

/**
 * Nazwa typu wydarzenia do wyświetlenia: „Mecz”, „Trening”, „Sparing”…
 *
 * Wielka litera trafia wyłącznie na początek. Wiersze wydarzeń używały wcześniej
 * CSS `capitalize`, a to podnosi każde słowo — z „mecz vs Zuch Orzepowice”
 * robiło się „Mecz Vs Zuch Orzepowice”, więc skrót „vs” wyglądał jak nazwa.
 */
export function formatTypWydarzenia(typ: string | null | undefined): string {
  const nazwa = typ?.trim();
  if (!nazwa) return '';
  return nazwa.charAt(0).toUpperCase() + nazwa.slice(1);
}

/** Sortuje wydarzenia po godzinie, nie zmieniając wejściowej tablicy. */
export function sortujPoGodzinie(wydarzenia: readonly TreningZObecnoscia[]): TreningZObecnoscia[] {
  return [...wydarzenia].sort((a, b) => a.godzina.localeCompare(b.godzina));
}

/**
 * Liczniki obecności jednego wydarzenia (`obecni` / `nieobecni`) z mapy
 * statystyk pulpitu.
 *
 * `null` znaczy „brak wpisów”: tak wyglądają zajęcia, które dopiero będą,
 * i te, których trener jeszcze nie uzupełnił. Wiersz nie pokazuje wtedy
 * plakietki „0 / 0”, bo wyglądałaby jak informacja, że nikt nie przyszedł.
 */
export function obecnoscWydarzenia(
  stats: StatsMap | undefined,
  id: number,
): { obecni: number; nieobecni: number } | null {
  const licznik = stats?.[String(id)];
  if (!licznik) return null;

  const liczba = (wartosc: number) =>
    Number.isFinite(wartosc) ? Math.max(0, Math.trunc(wartosc)) : 0;

  const obecni = liczba(licznik.obecni);
  const nieobecni = liczba(licznik.nieobecni);
  if (obecni === 0 && nieobecni === 0) return null;

  return { obecni, nieobecni };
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
