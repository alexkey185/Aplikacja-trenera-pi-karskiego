// lib/auth/logowanie-haslem.ts
//
// Logowanie e-mailem i hasłem — jedna ścieżka z gwarancją, że formularz
// nigdy nie zostaje w stanie „Logowanie...”.
//
// Incydent (iPhone, PWA ze schowka): `POST /auth/v1/token` wracał **200 OK**,
// a potem nie leciało już żadne żądanie — ani RSC do Vercela, ani
// `/rest/v1/...` — i przycisk wisiał na „Logowanie...” bez końca. Powód był
// podwójny:
//
//  1. po `signInWithPassword()` szło `router.push(next)` **i od razu**
//     `router.refresh()`. Odświeżenie wywołane w tej samej klatce co `push`
//     potrafi anulować nawigację, której App Router jeszcze nie wysłał —
//     w trybie standalone Safari zostaje wtedy pusty ekran i brak żądań,
//  2. cała obsługa nie miała `try/catch`. Wyjątek z `signInWithPassword()`
//     (np. zablokowany zapis ciasteczka sesji w Safari) kończył funkcję
//     **przed** `setIsLoading(false)`, więc stan ładowania zostawał na zawsze.
//
// Dlatego po sukcesie robimy **twardą nawigację** (`window.location.assign`):
// przeglądarka wysyła świeżo zapisane ciasteczka sesji i sama obsługuje
// ewentualne `307` (`/dashboard` → `/rodzic`, bo layout trenera przekierowuje
// opiekuna) — bez udziału App Routera, który na iOS PWA potrafi się zaciąć.
//
// Ten moduł jest czystą logiką (bez importu Reacta i bez `@/lib/supabase`),
// więc regresję pokrywa `lib/auth/logowanie-haslem.test.ts` — łącznie z tym,
// że `zalogujHaslem()` **nigdy nie rzuca** (formularz zawsze zdejmie
// „Logowanie...”).
//
// `przekierujTwardo()` obsługuje też **rejestrację** (`app/auth/sign-up`):
// `signUp()` z auto-potwierdzeniem kończy się tym samym zapisem ciasteczek
// sesji, więc `router.push()` + `router.refresh()` miało tam identyczne ryzyko
// zawieszenia formularza na iOS PWA.

import { safeNext } from './safe-redirect';

/** Domyślny cel po logowaniu — stąd layout `(app)` odsyła rodzica na `/rodzic`. */
export const CEL_PO_ZALOGOWANIU = '/dashboard';

/**
 * Komunikat dla odrzuconych danych. Świadomie jeden tekst dla „złe hasło”
 * i „nie ma takiego konta” (Supabase i tak ich nie rozróżnia), żeby nie
 * zdradzać, które adresy mają konto.
 */
export const BLAD_BLEDNE_DANE = 'Nieprawidłowy e-mail lub hasło.';

/** Komunikat, gdy `signInWithPassword()` rzucił wyjątek (sieć, Safari, storage). */
export const BLAD_POLACZENIA = 'Błąd połączenia. Sprawdź internet i spróbuj ponownie.';

/** Komunikat, gdy sesja jest, ale przeglądarka nie przyjęła przekierowania. */
export const BLAD_NAWIGACJI = 'Zalogowano, ale nie udało się otworzyć panelu. Odśwież stronę.';

export type WynikLogowania =
  | { ok: true; cel: string }
  | { ok: false; komunikat: string };

type OdpowiedzSignIn = { error: unknown };

export type OpcjeLogowaniaHaslem = {
  email: string;
  haslo: string;
  /** Wartość `?next=` z adresu logowania (może być `null`). */
  next?: string | null;
  /** `supabase.auth.signInWithPassword` — wstrzykiwane, żeby dało się testować. */
  signIn: (dane: { email: string; password: string }) => Promise<OdpowiedzSignIn>;
  /** Domyślnie `window.location.assign` (twarda nawigacja). */
  assign?: (cel: string) => void;
};

/** Twarda nawigacja: nowy dokument, świeże ciasteczka, 307 obsługuje przeglądarka. */
function twardaNawigacja(cel: string): void {
  window.location.assign(cel);
}

/**
 * Twarda nawigacja po zapisaniu sesji — wspólna dla logowania i rejestracji.
 *
 * Obie ścieżki kończą się ciasteczkami sesji zapisanymi w przeglądarce, więc
 * pełne przeładowanie dokumentu jest pewniejsze niż `router.push()` (App Router
 * na iOS PWA potrafi nie wysłać żądania RSC — patrz nagłówek pliku).
 *
 * Zwraca `false`, gdy przeglądarka odrzuciła nawigację (np. polityka), żeby
 * formularz mógł pokazać „odśwież stronę” zamiast wisieć na spinnerze.
 */
export function przekierujTwardo(
  cel: string,
  assign?: (cel: string) => void,
): boolean {
  try {
    (assign ?? twardaNawigacja)(cel);
    return true;
  } catch (blad) {
    console.error('[auth] nie udało się przekierować po zapisaniu sesji', blad);
    return false;
  }
}

/**
 * Bezpieczny cel po logowaniu — te same reguły co dla linków w mailach
 * (blokada `//evil.com`, `javascript:` i obcych hostów).
 */
export function celPoLogowaniu(next?: string | null): string {
  // `typeof` zamiast samego `safeNext`: parametr może przyjść z `searchParams`
  // i z ręcznie sklejonego adresu, a `safeNext` woła `startsWith` — na czymś,
  // co nie jest tekstem, wywaliłby całe logowanie po udanym POST.
  return typeof next === 'string' ? safeNext(next, CEL_PO_ZALOGOWANIU) : CEL_PO_ZALOGOWANIU;
}

/**
 * Loguje e-mailem i hasłem, po sukcesie **przeładowuje** aplikację na `cel`.
 *
 * Funkcja nie rzuca: błąd Supabase, wyjątek sieci i wyjątek samej nawigacji
 * wracają jako `{ ok: false, komunikat }`, żeby formularz mógł zdjąć stan
 * ładowania i pokazać toast zamiast wisieć na „Logowanie...” (patrz nagłówek).
 */
export async function zalogujHaslem({
  email,
  haslo,
  next,
  signIn,
  assign,
}: OpcjeLogowaniaHaslem): Promise<WynikLogowania> {
  const cel = celPoLogowaniu(next);

  let odpowiedz: OdpowiedzSignIn;
  try {
    odpowiedz = await signIn({ email, password: haslo });
  } catch (blad) {
    // Bez tego `catch` wyjątek leciał jako nieobsłużone odrzucenie obietnicy:
    // ani toastu, ani nawigacji, a przycisk zostawał w „Logowanie...”.
    console.error('[auth] logowanie hasłem rzuciło wyjątek', blad);
    return { ok: false, komunikat: BLAD_POLACZENIA };
  }

  if (odpowiedz?.error) {
    return { ok: false, komunikat: BLAD_BLEDNE_DANE };
  }

  if (!przekierujTwardo(cel, assign)) {
    // Nawigacja zablokowana (np. polityka przeglądarki). Sesja już jest —
    // mówimy wprost, że trzeba odświeżyć, zamiast zostawiać spinner.
    return { ok: false, komunikat: BLAD_NAWIGACJI };
  }

  return { ok: true, cel };
}
