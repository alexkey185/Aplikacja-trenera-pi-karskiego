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
  if (type === 'email_change' || type === 'email') return '/profil';
  return '/dashboard';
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
  const zaproszenie = getPendingTeamInvitePath(userMetadata);
  const fallback = zaproszenie ?? domyslnyCelPoPotwierdzeniu(type);
  return bezPetliPotwierdzenia(safeNext(next, fallback), fallback);
}
