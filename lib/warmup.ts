import { timingSafeEqual } from 'node:crypto';

/**
 * Bezpieczny warmup funkcji serverless (`/dashboard`, `/rodzic`) dla zewnętrznego
 * crona (cron-job.org).
 *
 * Problem: po dłuższym uśpieniu projektu na Vercelu pierwsze wejście użytkownika
 * płaci za zimny start funkcji + TLS do Supabase + weryfikację JWT — do pierwszego
 * bajtu mija kilka sekund. Cron co 5–10 minut budzi funkcję i bazę, żeby trener
 * i rodzic trafiali na ciepły proces.
 *
 * Zasady (fail-closed):
 *  - warmup jest WYŁĄCZONY, gdy `WARMUP_SECRET` nie jest ustawiony,
 *  - klucz z nagłówka `x-warmup-key` porównujemy stałoczasowo
 *    (`crypto.timingSafeEqual`), po sprawdzeniu długości buforów
 *    (`timingSafeEqual` rzuca na różnych długościach),
 *  - wewnętrzny nagłówek `x-talent-warmup` nigdy nie przychodzi z zewnątrz —
 *    `proxy.ts` usuwa go z żądania, zanim cokolwiek go przeczyta.
 */

/** Nagłówek, który cron wysyła do aplikacji. */
export const NAGLOWEK_KLUCZA_WARMUP = 'x-warmup-key';

/** Nagłówek wewnętrzny: ustawia go wyłącznie `proxy.ts` po weryfikacji klucza. */
export const NAGLOWEK_WARMUP_WEWNETRZNY = 'x-talent-warmup';

/** Trasy, które wolno budzić cronem. */
export const TRASY_WARMUP = ['/dashboard', '/rodzic'] as const;

/**
 * `true`, gdy klucz z nagłówka jest równy `process.env.WARMUP_SECRET`.
 * Brak sekretu albo brak klucza → `false` (fail-closed).
 */
export function czyWarmup(klucz: string | null | undefined): boolean {
  const sekret = process.env.WARMUP_SECRET;
  if (!sekret) return false;
  if (!klucz) return false;

  const podany = Buffer.from(klucz, 'utf8');
  const oczekiwany = Buffer.from(sekret, 'utf8');
  // `timingSafeEqual` rzuca przy różnej długości — porównanie długości musi
  // być przed nim. Sama długość nie jest sekretem.
  if (podany.length !== oczekiwany.length) return false;

  return timingSafeEqual(podany, oczekiwany);
}

/** Czy ścieżka jest jedną z tras, które wolno budzić (dokładne dopasowanie). */
export function czyTrasaWarmup(sciezka: string): boolean {
  return (TRASY_WARMUP as readonly string[]).includes(sciezka);
}

/**
 * Czy żądanie kwalifikuje się do warmupu: wyłącznie `GET`/`HEAD` na trasie
 * z listy. `POST` i reszta metod idą normalną ścieżką (nigdy nie omijają auth).
 */
export function czyZadanieWarmup(metoda: string, sciezka: string): boolean {
  const m = metoda.toUpperCase();
  return (m === 'GET' || m === 'HEAD') && czyTrasaWarmup(sciezka);
}

/** Czy wewnętrzny nagłówek warmup jest ustawiony (czyta go layout i strona). */
export function czyWartoscWarmup(wartosc: string | null | undefined): boolean {
  return wartosc === '1';
}
