// ═══════════════════════════════════════════════════════════
// Centralne mapowanie błędów Supabase na polskie komunikaty
//
// Supabase zwraca błędy w formie obiektu z polami:
//   - message: surowy tekst (np. "Invalid login credentials")
//   - status: kod HTTP (400, 401, 500)
//   - code:   kod Supabase (np. "invalid_credentials")
//   - name:   "AuthApiError" itp.
//
// Mapujemy po fragmencie message (małe litery) oraz po code.
// ═══════════════════════════════════════════════════════════

type SupabaseError = {
  message?: string;
  code?: string;
  status?: number;
} | null | undefined;

// ── Mapa: fragment kodu/message → polski komunikat ──
const ERROR_MAP: Array<{ match: string[]; pl: string }> = [
  // ── Login ──
  { match: ['invalid login credentials', 'invalid_credentials'], pl: 'Nieprawidłowy email lub hasło' },
  { match: ['email not confirmed', 'email_not_confirmed'], pl: 'Najpierw potwierdź swój email (sprawdź skrzynkę)' },

  // ── Rejestracja ──
  { match: ['user already registered', 'already been registered', 'user_already_exists'], pl: 'Konto z tym adresem email już istnieje. Zaloguj się' },
  { match: ['signup disabled', 'signups not allowed'], pl: 'Rejestracja jest tymczasowo wyłączona' },
  { match: ['email_address_invalid', 'invalid email'], pl: 'Adres email jest nieprawidłowy' },

  // ── Hasło ──
  { match: ['password should be at least', 'password is too short', 'weak_password'], pl: 'Hasło jest za krótkie (min. 8 znaków)' },
  { match: ['password should contain', 'password_too_weak'], pl: 'Hasło musi zawierać litery, cyfry i znaki specjalne' },
  { match: ['same password', 'should be different'], pl: 'Nowe hasło musi się różnić od poprzedniego' },
  { match: ['password_too_long'], pl: 'Hasło jest za długie (max 72 znaki)' },

  // ── Logowanie Google (OAuth) ──
  { match: ['flow_state_not_found', 'flow_state_expired', 'flow state not found', 'invalid flow state', 'bad_oauth_state'], pl: 'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie' },
  { match: ['oauth_code_already_used', 'invalid_grant'], pl: 'Kod logowania został już użyty lub wygasł. Zaloguj się ponownie' },
  { match: ['oauth_exchange_failed'], pl: 'Nie udało się zalogować przez Google. Spróbuj ponownie' },

  // ── Sesja ──
  { match: ['session', 'not authenticated', 'jwt expired', 'invalid token'], pl: 'Sesja wygasła. Zaloguj się ponownie' },
  { match: ['refresh token', 'refresh_token_not_found'], pl: 'Sesja wygasła. Zaloguj się ponownie' },

  // ── Rate limit ──
  { match: ['too many requests', 'rate limit', 'over_request_rate_limit', 'over_email_send_rate_limit'], pl: 'Zbyt wiele prób. Spróbuj ponownie za chwilę' },

  // ── Potwierdzenie / linki ──
  { match: ['token has expired', 'otp_expired'], pl: 'Link wygasł. Poproś o nowy' },
  { match: ['invalid otp', 'otp_disabled'], pl: 'Nieprawidłowy kod weryfikacji' },
  { match: ['email link is invalid', 'otp_already_used', 'one-time token not found'], pl: 'Link został już użyty lub jest nieprawidłowy' },

  // ── Uprawnienia ──
  { match: ['not authorized', 'permission denied', 'rls'], pl: 'Brak dostępu do tego zasobu' },
  { match: ['forbidden'], pl: 'Brak dostępu' },

  // ── Baza / sieć ──
  { match: ['duplicate key', 'unique constraint'], pl: 'Taki wpis już istnieje' },
  { match: ['foreign key', 'foreign_key_violation'], pl: 'Nie można wykonać - powiązane dane nie istnieją' },
  { match: ['network', 'fetch', 'failed to fetch'], pl: 'Błąd połączenia. Sprawdź internet' },
  { match: ['timeout', 'timed out'], pl: 'Serwer nie odpowiada. Spróbuj ponownie' },
  { match: ['internal server error', 'server error'], pl: 'Błąd serwera. Spróbuj ponownie za chwilę' },

  // ── Niezgodny schemat bazy (brakująca migracja / stary cache PostgREST) ──
  // Np. `column treningi.obiekt_id does not exist` (42703) albo brak tabeli
  // w cache schematu (PGRST205). Surowy tekst zdradza nazwy tabel i kolumn,
  // a dla trenera i tak nie jest informacją, którą mógłby wykorzystać.
  {
    match: ['42703', 'pgrst205', 'does not exist', 'could not find the table'],
    pl: 'Funkcja jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
  },
];

/**
 * Komunikat dla błędu, którego nie znamy. Świadomie ogólny: surowy tekst
 * z bazy (`duplicate key value violates unique constraint "zawodnicy_…"`,
 * `new row violates row-level security policy for table "druzyny"`) zdradza
 * nazwy tabel, kolumn i ograniczeń — a bywa, że trafia do adresu URL.
 */
export const KOMUNIKAT_OGOLNY = 'Wystąpił nieoczekiwany błąd';

/** Końcowy komunikat ekranu `/auth/error`, gdy nie znamy ani kodu, ani tekstu. */
export const KOMUNIKAT_WERYFIKACJI =
  'Wystąpił błąd podczas weryfikacji. Spróbuj ponownie lub skontaktuj się z pomocą';

/** Wyciąga `message` i `code` z różnych form błędów (string, obiekt, null). */
function rozbierzBlad(error: unknown): { message: string; code: string } {
  if (typeof error === 'string') return { message: error, code: '' };
  if (error && typeof error === 'object') {
    const e = error as SupabaseError;
    return { message: e?.message ?? '', code: e?.code ?? '' };
  }
  return { message: '', code: '' };
}

/**
 * Tłumaczy błąd na polski **tylko wtedy, gdy go rozpoznaje**.
 *
 * Zwraca `null` dla nieznanych błędów — dzięki temu wołający decyduje, co
 * pokazać (komunikat ogólny, komunikat weryfikacji), zamiast dostać surowy
 * tekst z bazy i wstawić go do UI.
 */
export function mapKnownError(error: unknown): string | null {
  const { message, code } = rozbierzBlad(error);
  const haystack = `${code} ${message}`.toLowerCase();

  for (const entry of ERROR_MAP) {
    if (entry.match.some((m) => haystack.includes(m))) {
      return entry.pl;
    }
  }

  return null;
}

/**
 * Tłumaczy błąd Supabase (lub dowolny Error) na polski komunikat.
 *
 * Użycie:
 *   try {
 *     const { error } = await supabase.auth.signInWithPassword({...});
 *     if (error) throw error;
 *   } catch (err) {
 *     setError(getErrorMessage(err));
 *   }
 *
 * Nieznany błąd kończy się komunikatem ogólnym — surowy tekst NIE wychodzi
 * do interfejsu. Nie tracimy go jednak zupełnie: leci do konsoli, skąd Sentry
 * bierze go jako breadcrumb (bez danych osobowych, tylko `code` + `message`).
 */
export function getErrorMessage(error: unknown): string {
  const znany = mapKnownError(error);
  if (znany) return znany;

  const { message, code } = rozbierzBlad(error);
  if (!message && !code) return KOMUNIKAT_OGOLNY;

  console.error('[errors] nieznany błąd (komunikat ogólny w UI)', { code, message });
  return KOMUNIKAT_OGOLNY;
}


// ═══════════════════════════════════════════════════════════
// Komunikaty z parametru ?error= w URL (dla /auth/error)
// Mapujemy kody/tokeny żeby nie wyświetlać surowego tekstu
// ═══════════════════════════════════════════════════════════
const URL_ERROR_MAP: Record<string, string> = {
  'no token hash or type': 'Brak wymaganych danych w linku weryfikacyjnym',
  'no_token_hash_or_type': 'Brak wymaganych danych w linku weryfikacyjnym',
  'invalid_token': 'Link weryfikacyjny jest nieprawidłowy lub wygasł',
  'expired_token': 'Link weryfikacyjny wygasł. Poproś o nowy',
  'otp_expired': 'Kod weryfikacyjny wygasł. Poproś o nowy',
  'one-time token not found': 'Ten link był już użyty lub wygasł',
  'access_denied': 'Dostęp został zablokowany',
  'email_not_confirmed': 'Email nie został jeszcze potwierdzony',
  'user_not_found': 'Nie znaleziono konta',
  // ── Logowanie Google (OAuth) — kody z `/auth/callback` ──
  'brak kodu autoryzacji': 'Brak kodu autoryzacji. Spróbuj zalogować się ponownie',
  'flow_state_not_found': 'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie',
  'invalid flow state': 'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie',
  'oauth_code_already_used': 'Kod logowania został już użyty lub wygasł. Zaloguj się ponownie',
  'oauth_exchange_failed': 'Nie udało się zalogować przez Google. Spróbuj ponownie',
};

/**
 * Zwarty kod z adresu (`access_denied`, `otp_expired`) — tyle można pokazać
 * w „Kod: …” na ekranie błędu, żeby dało się go podać w zgłoszeniu.
 *
 * Wszystko, co wygląda na zdanie (spacje, cudzysłowy, nazwy tabel), jest
 * odrzucane: to nie kod, tylko proza z bazy, która nie ma prawa trafić na ekran.
 */
export function kodDiagnostyczny(raw?: string | null): string | null {
  if (!raw) return null;
  const oczyszczony = raw.trim().toLowerCase();
  if (!/^[a-z0-9_.:-]{1,40}$/.test(oczyszczony)) return null;
  return oczyszczony;
}

/**
 * Tłumaczy surowy tekst z URL na czytelny polski komunikat.
 * Używa się w /auth/error/page.tsx
 *
 * Surowy tekst z `?error=` **nigdy** nie trafia na ekran — to najkrótsza droga,
 * żeby w adresie i na stronie wylądowały nazwy tabel albo opis polityki RLS.
 */
export function translateUrlError(raw: string | null | undefined): string {
  if (!raw) return 'Wystąpił nieznany błąd';

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Niepoprawne kodowanie (np. urwane „%E0”) — nie ma czego tłumaczyć,
    // ale ekran błędu nie może się przez to wywalić.
    return KOMUNIKAT_WERYFIKACJI;
  }
  decoded = decoded.toLowerCase().trim();

  // Znajdź pierwszy pasujący wpis URL
  for (const [key, pl] of Object.entries(URL_ERROR_MAP)) {
    if (decoded.includes(key.replace(/_/g, ' ')) || decoded.includes(key)) {
      return pl;
    }
  }

  // Fallback - najpierw spróbuj tłumaczyć przez ogólną mapę
  return mapKnownError({ message: raw }) ?? KOMUNIKAT_WERYFIKACJI;
}
