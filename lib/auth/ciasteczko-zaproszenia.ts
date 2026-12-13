// lib/auth/ciasteczko-zaproszenia.ts
//
// Ciasteczko zapasowe z kontekstem zaproszenia (`pending_invite_next`).
//
// Incydent (rodzic z linku `/zaproszenia/<token>`, mail potwierdzający
// otwarty w WP Poczcie): klient poczty albo szablon Supabase gubił
// `?next=/zaproszenia/<token>` z `emailRedirectTo`, więc po potwierdzeniu
// e-maila rodzic lądował na pustym pulpicie trenera („Wybierz drużynę”).
//
// Metadane konta (`pending_team_invite_token`) ratują większość przypadków,
// ale nie wszystkie: konto mogło już istnieć, metadane mogły nie dojechać
// przy logowaniu Google, a sam link z maila bywa otwierany w innej karcie.
// Dlatego przy starcie rejestracji z zaproszenia zapisujemy ścieżkę
// w krótkim ciasteczku (30 min): `/auth/confirm` czyta je, gdy w linku nie ma
// `next`. Wartość przechodzi przez `safeNext()`, więc do ciasteczka nie trafi
// obcy host ani `javascript:`.
//
// Moduł jest czysty (żadnego `window` w funkcjach budujących), a zapis do
// przeglądarki i kasowanie po stronie serwera żyją w cienkich wrapperach.

import { tokenZaproszeniaZPath } from '@/lib/zaproszenia';
import { safeNext } from './safe-redirect';

/** Nazwa ciasteczka — czytana też przez `/auth/confirm` i akcję przyjęcia zaproszenia. */
export const COOKIE_ZAPROSZENIA = 'pending_invite_next';

/** Krótki TTL: zaproszenie ma wystarczyć na przejście przez mail, nie na tydzień. */
export const TTL_COOKIE_ZAPROSZENIA = 30 * 60;

/**
 * `next` → kanoniczna ścieżka zaproszenia (`/zaproszenia/<64 hex>`) albo `null`.
 *
 * Query string i hash zostają obcięte: ciasteczko ma nieść wyłącznie trasę.
 * `safeNext()` jest tu pierwszą bramką (obcy host, `//evil.com`, `javascript:`),
 * a `tokenZaproszeniaZPath()` drugą (tylko poprawny token).
 */
export function sciezkaZaproszeniaDoCiastka(
  rawNext: string | null | undefined,
): string | null {
  const next = safeNext(rawNext, '');
  const token = tokenZaproszeniaZPath(next);
  return token ? `/zaproszenia/${token}` : null;
}

/**
 * Wartość nagłówka `Set-Cookie` dla `next` z zaproszeniem.
 *
 * Zwraca `null`, gdy `next` nie jest zaproszeniem — wtedy nie ma czego
 * zapisywać i przeglądarka nie dostaje pustego ciasteczka.
 */
export function zbudujCookieZaproszenia(
  rawNext: string | null | undefined,
  secure = false,
): string | null {
  const sciezka = sciezkaZaproszeniaDoCiastka(rawNext);
  if (!sciezka) return null;

  const czesci = [
    `${COOKIE_ZAPROSZENIA}=${encodeURIComponent(sciezka)}`,
    'Path=/',
    `Max-Age=${TTL_COOKIE_ZAPROSZENIA}`,
    'SameSite=Lax',
  ];
  if (secure) czesci.push('Secure');
  return czesci.join('; ');
}

/** `Set-Cookie`, które usuwa ciasteczko (używane także w testach). */
export function zbudujUsuniecieCookieZaproszenia(): string {
  return `${COOKIE_ZAPROSZENIA}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Odczyt i walidacja wartości ciasteczka.
 *
 * Wartość z ciasteczka jest danymi od użytkownika, więc przechodzi przez
 * `safeNext()` i test kształtu zaproszenia — dokładnie tak samo jak `next`
 * z query stringu. Uszkodzone kodowanie procentowe nie może wywalić trasy.
 */
export function odczytajCookieZaproszenia(
  wartosc: string | null | undefined,
): string | null {
  if (!wartosc) return null;

  let odkodowana = wartosc;
  try {
    odkodowana = decodeURIComponent(wartosc);
  } catch {
    return null;
  }

  return sciezkaZaproszeniaDoCiastka(odkodowana);
}

/**
 * Zapis w przeglądarce (formularz rejestracji).
 *
 * `document` jest wstrzykiwany, żeby funkcja nie wywaliła się w środowisku
 * bez DOM (testy `environment: node`, render serwerowy). `Secure` dokładamy
 * tylko na HTTPS — inaczej lokalne `http://localhost:3000` odrzuciłoby cookie.
 */
export function zapiszCookieZaproszenia(
  rawNext: string | null | undefined,
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): boolean {
  if (!doc) return false;

  const cookie = zbudujCookieZaproszenia(
    rawNext,
    doc.location.protocol === 'https:',
  );
  if (!cookie) return false;

  doc.cookie = cookie;
  return true;
}
