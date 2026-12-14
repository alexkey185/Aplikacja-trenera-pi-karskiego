// lib/auth/callback-oauth.ts
//
// Orkiestracja powrotu z Google OAuth (`/auth/callback?code=…&next=…`).
//
// Incydenty z produkcji, które ten moduł obsługuje:
//
//  1. `flow_state_not_found` („invalid flow state: flow state not found”) —
//     Supabase nie widzi ciasteczka z `code_verifier` z chwili rozpoczęcia
//     loginu. Najczęstsze przyczyny: login startował na gołym `talentapp.pl`,
//     a Google/Supabase wróciły na `www.talentapp.pl` (albo odwrotnie),
//     użytkownik otworzył link w innej przeglądarce lub ciasteczko wygasło.
//     Zamiast surowego tekstu z Supabase użytkownik dostaje konkretny
//     komunikat (`flow_state_not_found` → `lib/errors.ts`).
//
//  2. Podwójne zużycie tego samego `code` (np. odświeżenie karty z
//     `/auth/callback?code=…`). Drugie żądanie dostaje od Supabase błąd, ale
//     pierwsze zdążyło już zapisać sesję. Sprawdzamy wtedy `getUser()`
//     (z krótkim retry, bo `Set-Cookie` z równoległego żądania może dojść
//     tuż po odpowiedzi) — jeśli sesja jest, kończymy sukcesem.
//
// Moduł nie importuje Nexta ani Supabase — dostaje klienta przez interfejs,
// więc każdy scenariusz jest testem jednostkowym
// (`lib/auth/callback-oauth.test.ts`).

import { getPendingTeamInvitePath, safeNext } from './safe-redirect';
import {
  zbudujCelBleduPotwierdzenia,
  type BladAuth,
} from './potwierdzenie-email';

/** Minimalny klient Supabase, którego potrzebuje callback OAuth. */
export type KlientCallbackOAuth = {
  exchangeCodeForSession: (code: string) => Promise<{ error: BladAuth }>;
  getUser: () => Promise<{
    data: { user: { user_metadata?: unknown } | null };
  }>;
  /** `ensureConsentRecord()` — zapis zgody RODO przed przekierowaniem. */
  zapiszZgode: () => Promise<void>;
};

export type OpcjeCallbackOAuth = {
  /** `?code=` z powrotu Google → Supabase. */
  code?: string | null;
  /** `?next=` z `redirectTo` (ścieżka po zalogowaniu). */
  next?: string | null;
  /** `pending_invite_next` — fallback, gdy klient poczty obciął query. */
  cookieNext?: string | null;
  klient: KlientCallbackOAuth;
  /** Wstrzykiwane w testach, żeby retry sesji nie trwał realnych 400 ms. */
  czekaj?: (ms: number) => Promise<void>;
};

/** Kody błędów trafiające do `/auth/error?error=` (mapowane w `lib/errors.ts`). */
export const KOD_BLEDU_BRAK_KODU = 'brak kodu autoryzacji';
export const KOD_BLEDU_FLOW_STATE = 'flow_state_not_found';
export const KOD_BLEDU_KOD_ZUZYTY = 'oauth_code_already_used';
export const KOD_BLEDU_WYMIANY = 'oauth_exchange_failed';

/**
 * Komunikaty Supabase, które znaczą „brak stanu przepływu PKCE” — ciasteczko
 * z `code_verifier` nie dotarło do callbacku (zły host, inna przeglądarka,
 * wygasło). GoTrue zwraca to raz jako `flow_state_not_found`, raz jako
 * `invalid flow state: flow state not found`.
 */
const WZOR_BRAK_STANU =
  /flow_state_not_found|flow_state_expired|flow state not found|invalid flow state|bad_oauth_state/;

/** Komunikaty drugiego zużycia tego samego kodu PKCE (`invalid_grant` itp.). */
const WZOR_ZUZYTY_KOD =
  /already been used|already used|invalid_grant|one-time token not found|code verifier|code_verifier/;

/** Ile razy i z jaką przerwą sprawdzamy sesję po błędzie wymiany kodu. */
const LICZBA_PROB_SESJI = 3;
const PRZERWA_MIEDZY_PROBAMI_MS = 200;

function domyslneCzekanie(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function kodBleduDoUrl(blad: BladAuth): string {
  const tekst = `${blad?.code ?? ''} ${blad?.message ?? ''}`.toLowerCase();
  if (WZOR_BRAK_STANU.test(tekst)) return KOD_BLEDU_FLOW_STATE;
  if (WZOR_ZUZYTY_KOD.test(tekst)) return KOD_BLEDU_KOD_ZUZYTY;
  return KOD_BLEDU_WYMIANY;
}

/**
 * Sesja po błędzie wymiany — z krótkim retry.
 *
 * Pierwsze `getUser()` bywa puste, gdy równoległe żądanie (np. odświeżenie
 * karty) dopiero zapisuje ciasteczka sesji. Trzy próby po 200 ms mieszczą się
 * w czasie, którego użytkownik i tak nie zauważy, a ratują cały scenariusz.
 */
async function uzytkownikPoBledzie(
  klient: KlientCallbackOAuth,
  czekaj: (ms: number) => Promise<void>,
): Promise<{ user_metadata?: unknown } | null> {
  for (let proba = 0; proba < LICZBA_PROB_SESJI; proba += 1) {
    try {
      const { data } = await klient.getUser();
      if (data.user) return data.user;
    } catch (blad) {
      console.error('[auth/callback] getUser po błędzie wymiany:', blad);
    }

    if (proba < LICZBA_PROB_SESJI - 1) {
      await czekaj(PRZERWA_MIEDZY_PROBAMI_MS);
    }
  }

  return null;
}

/**
 * Cel po zalogowaniu: zaproszenie z metadanych konta ma pierwszeństwo przed
 * `next`/ciasteczkiem (tam siedzi kontekst `/zaproszenia/<token>`), a całość
 * przechodzi przez `safeNext()` — callback nie może stać się open redirectem.
 */
function celPoZalogowaniu(
  userMetadata: unknown,
  celZapasowy: string | null | undefined,
): string {
  const zaproszenie = getPendingTeamInvitePath(userMetadata);
  return zaproszenie ?? safeNext(celZapasowy, '/dashboard');
}

/**
 * Kończy logowanie Google i zwraca **ścieżkę** docelową.
 *
 * Kolejność:
 *  1. brak `code` → `/auth/error` z kodem `brak kodu autoryzacji`,
 *  2. `exchangeCodeForSession()` — błąd nie kończy od razu porażką: sprawdzamy
 *     sesję (`getUser()`), bo drugi callback po tym samym kodzie trafia tu,
 *     gdy pierwszy już ją zapisał,
 *  3. sesja jest → `zapiszZgode()` i przekierowanie na cel,
 *  4. sesji nie ma → `/auth/error` z kodem rozpoznanego błędu
 *     (`flow_state_not_found`, `oauth_code_already_used`, `oauth_exchange_failed`)
 *     i zachowanym `next`.
 */
export async function obsluzCallbackOAuth({
  code,
  next,
  cookieNext,
  klient,
  czekaj = domyslneCzekanie,
}: OpcjeCallbackOAuth): Promise<string> {
  // Ciasteczko jest wyłącznie fallbackiem: `next` z linku ma pierwszeństwo.
  const celZapasowy = next?.trim() ? next : cookieNext ?? null;
  const kod = code?.trim();

  if (!kod) {
    return zbudujCelBleduPotwierdzenia({
      komunikat: KOD_BLEDU_BRAK_KODU,
      next: celZapasowy,
    });
  }

  let blad: BladAuth = null;
  try {
    const wynik = await klient.exchangeCodeForSession(kod);
    blad = wynik.error;
  } catch (wyjatek) {
    // Wyjątek sieci nie może wywalić trasy błędem 500 — traktujemy go jak
    // nieudaną wymianę i nadal sprawdzamy sesję.
    console.error('[auth/callback] exchangeCodeForSession rzucił wyjątek:', wyjatek);
    blad = { message: KOD_BLEDU_WYMIANY };
  }

  if (blad) {
    console.error('OAuth callback error:', blad);
    const user = await uzytkownikPoBledzie(klient, czekaj);

    if (!user) {
      return zbudujCelBleduPotwierdzenia({
        komunikat: kodBleduDoUrl(blad),
        next: celZapasowy,
      });
    }

    // Sesja już jest (pierwsze żądanie zdążyło ją zapisać) — to nie błąd.
    await klient.zapiszZgode();
    return celPoZalogowaniu(user.user_metadata, celZapasowy);
  }

  await klient.zapiszZgode();

  // Sesja jest już zapisana, więc awaria `getUser()` nie może wywrócić
  // przekierowania — bez metadanych cel i tak wyjdzie z `next`/ciasteczka.
  let userMetadata: unknown;
  try {
    const { data } = await klient.getUser();
    userMetadata = data.user?.user_metadata;
  } catch (wyjatek) {
    console.error('[auth/callback] getUser po sukcesie:', wyjatek);
  }

  return celPoZalogowaniu(userMetadata, celZapasowy);
}
