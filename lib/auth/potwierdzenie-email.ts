// lib/auth/potwierdzenie-email.ts
//
// Orkiestracja `/auth/confirm`: weryfikacja jednorazowego tokenu z maila,
// ochrona przed podwójnym `POST /verify` i wybór celu po potwierdzeniu.
//
// Incydent z produkcji (logi Supabase Auth, 17:22:09): dwa `POST /verify`
// w tej samej sekundzie — pierwszy `200`, drugi `403 One-time token not found`.
// Drugi strzał nie jest błędem użytkownika: token jest jednorazowy, więc
// skaner poczty, podwójne kliknięcie albo druga karta zużywa go przed
// człowiekiem. Zamiast pokazywać „link nieprawidłowy” sprawdzamy, czy w tej
// samej przeglądarce pierwszy strzał zdążył zapisać sesję (`getUser()`),
// i jeśli tak — kończymy sukcesem. Chwilę czekamy, bo `Set-Cookie`
// z równoległego żądania może dojść tuż po odpowiedzi `verifyOtp`.
//
// Wybór transportu (GET vs POST) jest w `app/auth/confirm/page.tsx`:
// link z maila otwiera lekki ekran z przyciskiem, który dopiero wysyła POST.
// Dzięki temu automatyczny GET skanera poczty nigdy nie zużywa tokenu.
//
// Ten moduł nie importuje Nexta ani Supabase — dostaje klienta przez
// interfejs, więc każdy scenariusz z incydentu jest testem jednostkowym
// (`lib/auth/potwierdzenie-email.test.ts`).

import { type EmailOtpType } from '@supabase/supabase-js';
import {
  celPoPotwierdzeniu,
  odczytajTypOtp,
} from './cel-po-potwierdzeniu';
import { safeNext } from './safe-redirect';

/** Błąd zwracany przez Supabase Auth (kształt wystarczający do komunikatu). */
export type BladAuth = { message?: string; code?: string } | null;

/** Minimalny klient Supabase, którego potrzebuje potwierdzenie. */
export type KlientPotwierdzenia = {
  verifyOtp: (dane: {
    type: EmailOtpType;
    token_hash: string;
  }) => Promise<{ error: BladAuth }>;
  exchangeCodeForSession: (code: string) => Promise<{ error: BladAuth }>;
  getUser: () => Promise<{
    data: { user: { user_metadata?: unknown } | null };
  }>;
  /** `ensureConsentRecord()` — zapis zgody RODO przed przekierowaniem. */
  zapiszZgode: () => Promise<void>;
};

export type OpcjePotwierdzenia = {
  /** `?token_hash=` z linku (szablon własny Supabase). */
  token_hash?: string | null;
  /** `?code=` z linku (domyślny `{{ .ConfirmationURL }}`, PKCE). */
  code?: string | null;
  /** `?type=` z linku — przechodzi przez białą listę. */
  type?: string | null;
  /** `?next=` z linku lub pole formularza. */
  next?: string | null;
  /** `pending_invite_next` — fallback, gdy klient poczty obciął query. */
  cookieNext?: string | null;
  klient: KlientPotwierdzenia;
  /** Wstrzykiwane w testach, żeby retry sesji nie trwał realnych 400 ms. */
  czekaj?: (ms: number) => Promise<void>;
};

/** Ekran błędu weryfikacji (istniejąca trasa). */
export const SCIEZKA_BLEDU_POTWIERDZENIA = '/auth/error';

/** Endpoint POST, który konsumuje token (strona `/auth/confirm` tylko go renderuje). */
export const SCIEZKA_WERYFIKACJI = '/auth/confirm/verify';

export const KOMUNIKAT_BRAK_TOKENU = 'Brak tokenu lub nieprawidłowy typ';

export const KOMUNIKAT_WERYFIKACJI_NIEUDANEJ = 'Weryfikacja nie powiodła się';

/** Marker w `/auth/error`: token był już użyty albo wygasł. */
export const POWOD_ZUZYTY_LINK = 'link';

/** Ile razy i z jaką przerwą sprawdzamy sesję po błędzie `verifyOtp`. */
const LICZBA_PROB_SESJI = 3;
const PRZERWA_MIEDZY_PROBAMI_MS = 200;

function domyslneCzekanie(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ścieżka `/auth/error` z zachowanym `next`.
 *
 * `next` dokładamy tylko wtedy, gdy różni się od domyślnego pulpitu —
 * inaczej każdy błąd nosiłby w adresie `&next=%2Fdashboard`, czyli szum
 * bez informacji. Wartość przechodzi przez `safeNext()`, więc ekran błędu
 * nie stanie się open redirectem.
 */
export function zbudujCelBleduPotwierdzenia({
  komunikat,
  next,
  powod,
}: {
  komunikat?: string | null;
  next?: string | null;
  powod?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set('error', komunikat?.trim() || KOMUNIKAT_WERYFIKACJI_NIEUDANEJ);

  const cel = safeNext(next, '/dashboard');
  if (cel !== '/dashboard') params.set('next', cel);
  if (powod) params.set('powod', powod);

  return `${SCIEZKA_BLEDU_POTWIERDZENIA}?${params.toString()}`;
}

/**
 * Sesja po błędzie weryfikacji — z krótkim retry.
 *
 * Pierwsze `getUser()` bywa puste, gdy równoległe żądanie dopiero zapisuje
 * ciasteczka sesji. Trzy próby po 200 ms mieszczą się w czasie, którego
 * użytkownik i tak nie zauważy, a ratują cały scenariusz podwójnego strzału.
 */
async function uzytkownikPoBledzie(
  klient: KlientPotwierdzenia,
  czekaj: (ms: number) => Promise<void>,
): Promise<{ user_metadata?: unknown } | null> {
  for (let proba = 0; proba < LICZBA_PROB_SESJI; proba += 1) {
    try {
      const { data } = await klient.getUser();
      if (data.user) return data.user;
    } catch (blad) {
      console.error('[auth/confirm] getUser po błędzie weryfikacji:', blad);
    }

    if (proba < LICZBA_PROB_SESJI - 1) {
      await czekaj(PRZERWA_MIEDZY_PROBAMI_MS);
    }
  }

  return null;
}

/**
 * Kończy potwierdzenie e-maila i zwraca **ścieżkę** docelową.
 *
 * Kolejność:
 *  1. `token_hash` + dozwolony `type` → `verifyOtp()`,
 *  2. `code` → `exchangeCodeForSession()` (parytet z `/auth/callback`),
 *  3. brak danych → `/auth/error` z komunikatem o niekompletnym linku.
 *
 * Po błędzie weryfikacji sprawdzamy sesję: jeśli pierwszy strzał ją zapisał,
 * traktujemy drugi jako sukces (bez ekranu błędu). Gdy sesji nie ma,
 * przekierowujemy na `/auth/error` z zachowanym `next` i markerem
 * `powod=link`, żeby ekran pokazał komunikat „link był już użyty” zamiast
 * ogólnego błędu.
 *
 * Przed każdym udanym przekierowaniem wołamy `zapiszZgode()`
 * (`ensureConsentRecord()`), tak jak dotychczasowa trasa.
 */
export async function potwierdzEmail({
  token_hash,
  code,
  type: rawType,
  next,
  cookieNext,
  klient,
  czekaj = domyslneCzekanie,
}: OpcjePotwierdzenia): Promise<string> {
  const type = odczytajTypOtp(rawType);
  // Ciasteczko jest wyłącznie fallbackiem: `next` z linku ma pierwszeństwo.
  const celZapasowy = next?.trim() ? next : cookieNext ?? null;

  let blad: BladAuth = null;
  let probaPodjeta = false;

  if (token_hash && type) {
    probaPodjeta = true;
    try {
      const wynik = await klient.verifyOtp({ type, token_hash });
      blad = wynik.error;
    } catch (wyjatek) {
      // Wyjątek sieci nie może wywalić trasy błędem 500 — traktujemy go jak
      // nieudaną weryfikację i nadal sprawdzamy sesję (pierwszy strzał mógł
      // zdążyć ją zapisać, zanim połączenie zostało zerwane).
      console.error('[auth/confirm] verifyOtp rzucił wyjątek:', wyjatek);
      blad = { message: KOMUNIKAT_WERYFIKACJI_NIEUDANEJ };
    }
  } else if (code) {
    probaPodjeta = true;
    try {
      const wynik = await klient.exchangeCodeForSession(code);
      blad = wynik.error;
    } catch (wyjatek) {
      console.error('[auth/confirm] exchangeCodeForSession rzucił wyjątek:', wyjatek);
      blad = { message: KOMUNIKAT_WERYFIKACJI_NIEUDANEJ };
    }
  }

  if (!probaPodjeta) {
    return zbudujCelBleduPotwierdzenia({
      komunikat: KOMUNIKAT_BRAK_TOKENU,
      next: celZapasowy,
    });
  }

  if (blad) {
    const user = await uzytkownikPoBledzie(klient, czekaj);

    if (!user) {
      return zbudujCelBleduPotwierdzenia({
        komunikat: blad.message,
        next: celZapasowy,
        powod: POWOD_ZUZYTY_LINK,
      });
    }

    // Sesja już jest (pierwsze żądanie zdążyło ją zapisać) — to nie błąd.
    await klient.zapiszZgode();
    return celPoPotwierdzeniu({
      next: celZapasowy,
      type,
      userMetadata: user.user_metadata,
    });
  }

  await klient.zapiszZgode();

  // Sesja jest już zapisana, więc awaria `getUser()` nie może wywrócić
  // przekierowania — bez metadanych cel i tak wyjdzie z `next`/ciasteczka.
  let userMetadata: unknown;
  try {
    const { data } = await klient.getUser();
    userMetadata = data.user?.user_metadata;
  } catch (blad) {
    console.error('[auth/confirm] getUser po sukcesie:', blad);
  }

  return celPoPotwierdzeniu({
    next: celZapasowy,
    type,
    userMetadata,
  });
}
