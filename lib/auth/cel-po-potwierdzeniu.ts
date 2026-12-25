// lib/auth/cel-po-potwierdzeniu.ts
//
// Wybór trasy po kliknięciu linku z maila (`/auth/confirm`).
//
// Trasa była wcześniej logiką w route handlerze — a route handlery Next
// przyjmują wyłącznie znane eksporty, więc nie dało się jej przetestować
// jednostkowo. Tutaj jest czysta funkcja: biała lista typów OTP, domyślny cel
// per typ i fallback zaproszenia z metadanych konta.
//
// Fallback z metadanych jest kluczowy: szablony maili Supabase bywają
// skonfigurowane bez `{{ .RedirectTo }}`, więc `?next=` z `emailRedirectTo`
// nie dociera. Wtedy `pending_team_invite_token` (zapisany przy rejestracji)
// odbudowuje powrót na `/zaproszenia/<token>` zamiast `/dashboard`.

import { type EmailOtpType } from '@supabase/supabase-js';
import {
  getPendingTeamInvitePath,
  safeNext,
  SCIEZKA_POTWIERDZENIA,
} from './safe-redirect';

/** Typy OTP, które `/auth/confirm` przyjmuje (reszta → strona błędu). */
export const DOZWOLONE_TYPY_OTP: ReadonlySet<EmailOtpType> = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

/** `?type=` z maila → dozwolony typ OTP albo `null`. */
export function odczytajTypOtp(surowy: string | null | undefined): EmailOtpType | null {
  if (!surowy) return null;
  return DOZWOLONE_TYPY_OTP.has(surowy as EmailOtpType)
    ? (surowy as EmailOtpType)
    : null;
}

/** Domyślny cel, gdy w mailu nie ma `next` i konto nie ma zaproszenia. */
export function domyslnyCelPoPotwierdzeniu(type: EmailOtpType | null): string {
  if (type === 'recovery') return '/auth/update-password';
  // Potwierdzenie zmiany e-maila wraca tam, gdzie widać dane konta —
  // `/profil` jest tylko przekierowaniem na `/ustawienia`.
  if (type === 'email_change' || type === 'email') return '/ustawienia';
  return '/dashboard';
}

/**
 * `?next=` z linku potwierdzającego → bezpieczna ścieżka albo `null`.
 *
 * Pusty i nieprawidłowy parametr traktujemy jak **brak** `next`, a nie jak
 * `/dashboard`. To rozróżnienie jest istotne: `/auth/confirm` renderuje
 * ukryte pole tylko wtedy, gdy wynik jest różny od `null`. Gdyby strona
 * podstawiała `/dashboard`, nadpisywałaby ciasteczko `pending_invite_next`
 * i token zaproszenia z metadanych konta — czyli dokładnie te fallbacki,
 * które powstały po incydencie z obciętym query w kliencie poczty.
 */
export function celZLinkuPotwierdzenia(
  raw: string | null | undefined,
): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const cel = safeNext(raw, '');
  return cel || null;
}

/**
 * `next` wskazujący z powrotem na `/auth/confirm` to zapętlenie, nie cel.
 *
 * Szablon „Confirm signup” z `&next={{ .RedirectTo }}` wstawia tam pełny URL
 * `https://…/auth/confirm?next=…`; po `safeNext` zostaje ścieżka tej samej
 * trasy bez tokenu, czyli strona błędu. Traktujemy taki cel jak brak `next`
 * i wracamy do fallbacku (zaproszenie z metadanych albo domyślny pulpit).
 */
function bezPetliPotwierdzenia(cel: string, fallback: string): string {
  return cel.split(/[?#]/, 1)[0] === SCIEZKA_POTWIERDZENIA ? fallback : cel;
}

/**
 * Cel po udanym potwierdzeniu e-maila.
 *
 * Kolejność: `?next=` z linku (po `safeNext`) → zaproszenie zapisane
 * w metadanych konta → domyślny cel dla typu OTP. Dzięki temu zaproszenie
 * przeżyje zarówno obcięty query string w szablonie maila, jak i klienta
 * poczty, który otwiera link w okrojonej formie.
 */
export function celPoPotwierdzeniu({
  next,
  type,
  userMetadata,
}: {
  next: string | null;
  type: EmailOtpType | null;
  userMetadata?: unknown;
}): string {
  /**
   * Reset hasła zawsze kończy się na ekranie ustawiania nowego hasła — nawet
   * gdy `next` prowadzi na zaproszenie albo do profilu. Kontekst nie ginie:
   * ląduje w `?next=` ekranu nowego hasła, a formularz przenosi go dalej na
   * logowanie. Wcześniej `next` był ignorowany, więc rodzic z zaproszenia po
   * resecie hasła trafiał na ogólne logowanie trenera.
   *
   * Świadomie **nie** sięgamy tu po metadane konta: stary
   * `pending_team_invite_token` mógł zostać na koncie po przyjętym zaproszeniu
   * i nie ma nic wspólnego z resetem hasła. Cookie zaproszenia jest już
   * podstawione jako `next` przez `potwierdzEmail()`.
   */
  if (type === 'recovery') {
    const kontekst = safeNext(next, '');
    return kontekst && kontekst !== '/dashboard' && kontekst !== '/auth/update-password'
      ? `/auth/update-password?next=${encodeURIComponent(kontekst)}`
      : '/auth/update-password';
  }

  const zaproszenie = getPendingTeamInvitePath(userMetadata);
  const fallback = zaproszenie ?? domyslnyCelPoPotwierdzeniu(type);
  return bezPetliPotwierdzenia(safeNext(next, fallback), fallback);
}
