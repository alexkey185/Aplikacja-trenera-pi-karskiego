/**
 * Eksport CSV statystyk (Excel PL): UTF-8 z BOM, separator `;`, escapowanie
 * cudzysłowów i ochrona przed CSV injection — wszystkie trzy reguły dziedziczymy
 * z `lib/klub.ts` (`generujCsv`), żeby CSV ekranu statystyk i raportów klubu
 * zachowywały się identycznie.
 */

import { generujCsv } from './klub';
import type { WierszDruzyny, WierszRankingu, WpisTop3 } from './statystyki-obliczenia';

/** Mapa `id zawodnika → "TOP 1" | "TOP 2" | "TOP 3"` na podstawie TOP 3. */
export function mapaWyroznien(top3: readonly WpisTop3[]): Map<number, string> {
  return new Map(top3.map((wpis) => [wpis.id, `TOP ${wpis.miejsce}`]));
}

/**
 * CSV rankingu zawodników jednej drużyny (albo wybranego rocznika).
 * W trybie Kwartał kolumny obejmują rozbicie na 3 miesiące kwartału oraz
 * kolumnę `Wyroznienie` (TOP 1 / TOP 2 / TOP 3).
 */
export function csvRankinguDruzyny({
  ranking,
  miesiaceKwartalu = null,
  top3,
}: {
  ranking: readonly WierszRankingu[];
  miesiaceKwartalu?: readonly { iso: string; nazwa: string }[] | null;
  top3: readonly WpisTop3[];
}): string {
  const wyroznienia = mapaWyroznien(top3);

  if (miesiaceKwartalu && miesiaceKwartalu.length > 0) {
    const naglowki = [
      'Lp.',
      'Zawodnik',
      ...miesiaceKwartalu.map((m) => m.nazwa),
      'Razem',
      'Frekwencja %',
      'Wyroznienie',
    ];
    const wiersze = ranking.map((r, indeks) => [
      indeks + 1,
      `${r.imie} ${r.nazwisko}`,
      ...(r.miesiace ?? miesiaceKwartalu.map(() => null)),
      r.wpisy,
      r.procent,
      wyroznienia.get(r.id) ?? '',
    ]);
    return generujCsv(naglowki, wiersze);
  }

  const naglowki = [
    'Lp.',
    'Zawodnik',
    'Obecny',
    'Nieobecny',
    'Razem',
    'Frekwencja %',
    'Wyroznienie',
  ];
  const wiersze = ranking.map((r, indeks) => [
    indeks + 1,
    `${r.imie} ${r.nazwisko}`,
    r.obecnosci,
    r.wpisy - r.obecnosci,
    r.wpisy,
    r.procent,
    wyroznienia.get(r.id) ?? '',
  ]);
  return generujCsv(naglowki, wiersze);
}

/**
 * CSV zbiorczy Kierownika (widok „Cały klub”) — jeden wiersz na drużynę,
 * z kolumną `Lider_frekwencji` (najlepszy zawodnik drużyny w okresie).
 */
export function csvRankinguKlubu(wiersze: readonly WierszDruzyny[]): string {
  const naglowki = [
    'Druzyna',
    'Rocznik',
    'Trener',
    'Liczebnosc',
    'Zajecia',
    'Listy uzupełnione',
    'Listy zaległe',
    'Frekwencja %',
    'Lider_frekwencji',
  ];
  const wierszeCsv = wiersze.map((w) => [
    w.nazwa,
    w.rocznik,
    w.trener ?? '',
    w.liczebnosc,
    w.zajecia,
    w.listyUzupelnione,
    w.listyZalegle,
    w.procent,
    w.lider ? `${w.lider.imie} ${w.lider.nazwisko} (${w.lider.procent}%)` : '',
  ]);
  return generujCsv(naglowki, wierszeCsv);
}

/** Bezpieczna nazwa pliku CSV (bez polskich znaków i spacji). */
export function nazwaPlikuCsv({
  zakres,
  etykieta,
  dzis,
}: {
  zakres: 'druzyna' | 'klub';
  etykieta: string;
  dzis: string;
}): string {
  const czesc = etykieta
    .toLowerCase()
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/[źż]/g, 'z')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `statystyki-${zakres}-${czesc || 'okres'}-${dzis}.csv`;
}
