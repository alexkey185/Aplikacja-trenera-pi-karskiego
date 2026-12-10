/**
 * Ile zawodników w kadrze ma podpięte konto rodzica.
 *
 * Po co osobny moduł: kadra i tak czyta `zawodnik_opiekunowie` (znacznik „ma
 * konto rodzica” przy nazwisku), więc obie liczby są gotowe po stronie
 * serwera. Tutaj zostaje sama odmiana zdania i procent — dzięki temu testy nie
 * muszą renderować komponentu (brak jsdom).
 *
 * Świadomie **nie** liczymy subskrypcji push. Push o deklaracji dostaje
 * wyłącznie kadra (`powiadomKadreOZgloszeniu()`), a rodzic nie ma nawet
 * przełącznika w `/rodzic/ustawienia`. Kafel „ilu rodziców ma powiadomienia”
 * pokazywałby więc zawsze zero i sugerował akcję, której nie da się wykonać.
 * Bez konta rodzica nie ma natomiast deklaracji obecności — i o tym mówi kafel.
 */

export type KontaRodzicow = {
  /** Ilu zawodników jest w kadrze (mianownik). */
  zawodnikow: number;
  /** Ilu z nich ma co najmniej jedno podpięte konto rodzica (licznik). */
  zKontem: number;
};

/** Zdanie do kafla — odmiana przez liczby, żeby „1 z 1 zawodników” nie raziło. */
export function etykietaKontRodzicow({ zawodnikow, zKontem }: KontaRodzicow): string {
  if (zawodnikow <= 0) return 'Brak zawodników w kadrze';
  if (zKontem <= 0) return 'Brak podpiętych rodziców';
  if (zKontem >= zawodnikow) return 'Każdy zawodnik ma konto rodzica';
  return `${zKontem} z ${zawodnikow} zawodników ma konto rodzica`;
}

/** Procent zawodników z kontem rodzica; przy pustej kadrze 0, żeby nie dzielić przez zero. */
export function procentKontRodzicow({ zawodnikow, zKontem }: KontaRodzicow): number {
  if (zawodnikow <= 0) return 0;
  return Math.round((zKontem / zawodnikow) * 100);
}

/**
 * Czy kafel ma się w ogóle pokazać.
 *
 * Przy komplecie nie ma kogo dopraszać, więc kafel zajmowałby miejsce, które
 * na telefonie jest potrzebne liście zawodników. Pusta kadra też go nie
 * dostaje — tam pierwszym krokiem jest dodanie zawodnika, nie zapraszanie
 * rodziców.
 */
export function czyPokazywacKafel({ zawodnikow, zKontem }: KontaRodzicow): boolean {
  return zawodnikow > 0 && zKontem < zawodnikow;
}
