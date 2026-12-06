import 'server-only';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

export type AuthUser = {
  id: string;
  email: string | null;
  user_metadata: Record<string, unknown>;
  app_metadata: Record<string, unknown>;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/**
 * Zwraca zalogowanego użytkownika BEZ sieciowego round-tripu do Supabase.
 *
 * `getClaims()` weryfikuje podpis JWT lokalnie, korzystając z kluczy JWKS
 * cache'owanych w pamięci procesu. Jeśli projekt używa jeszcze kluczy
 * symetrycznych (HS256), auth-js sam wykonuje fallback do `getUser()`,
 * więc tożsamość zawsze jest zweryfikowana przez Supabase — tylko przy
 * kluczach asymetrycznych (domyślne dla nowych projektów) nie płacimy
 * za to dodatkowym żądaniem HTTP.
 *
 * Wynik jest cache'owany per request (React `cache`), więc wiele wywołań
 * w jednym renderze (np. TopBar + page) to jedno sprawdzenie.
 */
export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const id = typeof claims?.sub === 'string' ? claims.sub : null;

  if (!error && id) {
    return {
      id,
      email: typeof claims?.email === 'string' ? claims.email : null,
      user_metadata: asRecord(claims?.user_metadata),
      app_metadata: asRecord(claims?.app_metadata),
    };
  }

  // Brak sesji — nie ma sensu pytać serwera Auth.
  if (error?.name === 'AuthSessionMissingError') return null;

  // Fallback (błąd weryfikacji / nietypowy token): pełna weryfikacja w Supabase.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  return {
    id: user.id,
    email: user.email ?? null,
    user_metadata: user.user_metadata ?? {},
    app_metadata: user.app_metadata ?? {},
  };
});

/** Samo ID użytkownika — dla zapytań i sprawdzeń dostępu. */
export const getAuthUserId = cache(async (): Promise<string | null> => {
  const user = await getAuthUser();
  return user?.id ?? null;
});
