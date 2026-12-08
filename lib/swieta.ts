/**
 * Polskie dni ustawowo wolne od pracy (ustawa o dniach wolnych od pracy).
 *
 * Kalendarz trenera ma pokazywać dni wolne — trener planując zajęcia widzi,
 * że np. 11 listopada wypada w środę i trening trzeba przełożyć. Święta
 * ruchome liczymy z Wielkanocy, więc lista nie wymaga aktualizacji co roku
 * (wcześniej w `app/(app)/kalendarz/constants.ts` był zaszyty tylko rok 2026).
 *
 * Wigilia (24 grudnia) jest dniem wolnym dopiero od 2025 r., dlatego nie ma
 * jej na liście świąt stałych — inaczej kalendarz pokazywałby jako wolne
 * także 24 grudnia 2024.
 *
 * Moduł jest czysty (bez Supabase i Reacta), więc działa i na serwerze,
 * i w komponencie klienta, i w testach.
 */
import { pad2 } from './dates';

export type Swieto = {
  /** Data w formacie `YYYY-MM-DD`. */
  iso: string;
  nazwa: string;
};

type SwietoStale = { miesiac: number; dzien: number; nazwa: string };

const SWIETA_STALE: readonly SwietoStale[] = [
  { miesiac: 1, dzien: 1, nazwa: 'Nowy Rok' },
  { miesiac: 1, dzien: 6, nazwa: 'Święto Trzech Króli' },
  { miesiac: 5, dzien: 1, nazwa: 'Święto Pracy' },
  { miesiac: 5, dzien: 3, nazwa: 'Święto Konstytucji 3 Maja' },
  { miesiac: 8, dzien: 15, nazwa: 'Wniebowzięcie Najświętszej Maryi Panny' },
  { miesiac: 11, dzien: 1, nazwa: 'Wszystkich Świętych' },
  { miesiac: 11, dzien: 11, nazwa: 'Narodowe Święto Niepodległości' },
  { miesiac: 12, dzien: 25, nazwa: 'Boże Narodzenie' },
  { miesiac: 12, dzien: 26, nazwa: 'Drugi dzień Bożego Narodzenia' },
];

/**
 * Od którego roku Wigilia jest dniem ustawowo wolnym.
 *
 * Ustawa o dniach wolnych od pracy obejmuje 24 grudnia od 2025 r. Kalendarz
 * pokazuje okno ±1 rok, więc dla grudnia 2024 musi to być nadal zwykły dzień.
 */
const WIGILIA_OD_ROKU = 2025;

/**
 * Niedziela Wielkanocna w kalendarzu gregoriańskim
 * (algorytm Meeusa/Jonesa/Butchera — wynik zgodny z tablicami kościelnymi).
 */
export function wielkanoc(rok: number): Date {
  const a = rok % 19;
  const b = Math.floor(rok / 100);
  const c = rok % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const miesiac = Math.floor((h + l - 7 * m + 114) / 31);
  const dzien = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(rok, miesiac - 1, dzien);
}

function isoRoku(rok: number, data: Date): string {
  return `${rok}-${pad2(data.getMonth() + 1)}-${pad2(data.getDate())}`;
}

function poDniach(rok: number, data: Date, dni: number): string {
  const kopia = new Date(data);
  kopia.setDate(kopia.getDate() + dni);
  return isoRoku(rok, kopia);
}

const cacheRoku = new Map<number, Map<string, string>>();

function mapaRoku(rok: number): Map<string, string> {
  const zapisane = cacheRoku.get(rok);
  if (zapisane) return zapisane;

  const mapa = new Map<string, string>();
  for (const swieto of SWIETA_STALE) {
    mapa.set(`${rok}-${pad2(swieto.miesiac)}-${pad2(swieto.dzien)}`, swieto.nazwa);
  }
  if (rok >= WIGILIA_OD_ROKU) {
    mapa.set(`${rok}-12-24`, 'Wigilia Bożego Narodzenia');
  }

  const wielkanocData = wielkanoc(rok);
  mapa.set(isoRoku(rok, wielkanocData), 'Wielkanoc');
  mapa.set(poDniach(rok, wielkanocData, 1), 'Poniedziałek Wielkanocny');
  mapa.set(poDniach(rok, wielkanocData, 49), 'Zielone Świątki');
  mapa.set(poDniach(rok, wielkanocData, 60), 'Boże Ciało');

  cacheRoku.set(rok, mapa);
  return mapa;
}

/** Wszystkie dni ustawowo wolne w danym roku, posortowane po dacie. */
export function swietaRoku(rok: number): Swieto[] {
  return Array.from(mapaRoku(rok), ([iso, nazwa]) => ({ iso, nazwa })).sort((a, b) =>
    a.iso.localeCompare(b.iso),
  );
}

/** Nazwa święta dla daty `YYYY-MM-DD` albo `null`, gdy to zwykły dzień. */
export function nazwaSwieta(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const rok = Number(iso.slice(0, 4));
  return mapaRoku(rok).get(iso) ?? null;
}

/** Czy data `YYYY-MM-DD` jest dniem ustawowo wolnym. */
export function czySwietoUstawowe(iso: string): boolean {
  return nazwaSwieta(iso) !== null;
}
