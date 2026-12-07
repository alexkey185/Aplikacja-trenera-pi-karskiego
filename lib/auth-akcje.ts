'use server';

// Akcje sesji wspólne dla obu obszarów aplikacji: panelu trenera `(app)`
// i panelu rodzica `(rodzic)`.
//
// Dlaczego tutaj, a nie w `app/(app)/profil/actions.ts`: tamten moduł importuje
// `createAdminClient` (klucz service role) i `zod`, bo obsługuje usuwanie konta.
// Moduł rodzica potrzebuje wyłącznie wylogowania, więc nie ma powodu ciągnąć
// tych zależności — a przy okazji kierunek zależności jest czytelny:
// oba panele → `lib/`, nigdy panel rodzica → panel trenera.

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';

/**
 * Kończy sesję i wraca na ekran logowania.
 *
 * Poza `signOut()` czyścimy cookie aktywnej drużyny — bez tego po zalogowaniu
 * na inne konto aplikacja pokazałaby drużynę poprzedniego użytkownika.
 */
export async function wyloguj() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  redirect('/auth/login');
}
