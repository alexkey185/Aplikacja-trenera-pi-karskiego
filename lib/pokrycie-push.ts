/**
 * Ilu rodziców drużyny ma włączone powiadomienia push.
 *
 * Kafel `PokryciePush` na `/kadra` pokazywał ten licznik jeszcze wtedy, gdy
 * push dostawała wyłącznie kadra — rodzic nie miał nawet przełącznika, więc
 * licznik stał na zerze i sugerował akcję, której nie da się wykonać. Kafel
 * zniknął razem z tamtą blokadą (`lib/konta-rodzicow.ts`).
 *
 * Od etapu 1 Web Pusha dla rodzica (2026-12-25) rodzic ma ten sam przełącznik
 * co trener, a powiadomienia o odwołanych zajęciach, zmianie planu i
 * przypomnieniach idą właśnie do rodziców — licznik znowu coś znaczy, więc
 * wraca.
 *
 * Moduł jest czysto funkcyjny (bez bazy i bez `server-only`), żeby odmianę
 * zdania i procent dało się sprawdzić w testach bez jsdom. Odczyt liczb siedzi
 * w `lib/pokrycie-push-dane.ts`.
 */

export type PokryciePush = {
  /** Ilu rodziców (unikalne `user_id`) ma dzieci w tej drużynie. */
  rodzicow: number;
  /** Ilu z nich ma co najmniej jeden wiersz w `push_subscriptions`. */
  zPowiadomieniami: number;
};

/** Zdanie do kafla — odmiana przez liczby, żeby „1 z 1 rodziców” nie raziło. */
export function etykietaPokryciaPush({ rodzicow, zPowiadomieniami }: PokryciePush): string {
  if (rodzicow <= 0) return 'Brak rodziców w tej drużynie';
  if (zPowiadomieniami <= 0) return 'Żaden rodzic nie włączył powiadomień';
  if (zPowiadomieniami >= rodzicow) return 'Każdy rodzic ma włączone powiadomienia';
  return `${zPowiadomieniami} z ${rodzicow} rodziców ma włączone powiadomienia`;
}

/** Procent rodziców z push; przy braku rodziców 0, żeby nie dzielić przez zero. */
export function procentPokryciaPush({ rodzicow, zPowiadomieniami }: PokryciePush): number {
  if (rodzicow <= 0) return 0;
  return Math.round((zPowiadomieniami / rodzicow) * 100);
}

/**
 * Czy kafel ma się w ogóle pokazać.
 *
 * Przy komplecie nie ma kogo prosić o włączenie powiadomień, więc kafel
 * zajmowałby miejsce, którego na telefonie potrzebuje lista zawodników.
 * Drużyna bez rodziców też go nie dostaje — tam najpierw trzeba zaprosić
 * rodzica do konta (mówi o tym kafel „Konta rodziców”).
 */
export function czyPokazywacPokryciePush({ rodzicow, zPowiadomieniami }: PokryciePush): boolean {
  return rodzicow > 0 && zPowiadomieniami < rodzicow;
}
