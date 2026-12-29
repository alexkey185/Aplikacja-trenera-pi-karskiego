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
import { czyKontoDemo } from '@/lib/demo-guard';
import { NAZWA_CIASTECZKA_PANELU } from '@/lib/start-cel';
import { createClient } from '@/lib/supabase/server';

/**
 * Kończy sesję: zwykły użytkownik wraca na ekran logowania, a konto demo na
 * stronę główną.
 *
 * Poza `signOut()` czyścimy cookie aktywnej drużyny — bez tego po zalogowaniu
 * na inne konto aplikacja pokazałaby drużynę poprzedniego użytkownika.
 * Rozpoznanie demo jest wspólne z resztą akcji (`lib/demo-guard.ts`) i musi
 * nastąpić przed `signOut()`, bo wtedy sesja jeszcze istnieje.
 */
export async function wyloguj() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isDemo = czyKontoDemo(user);

  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  // Wskazówka ostatniego panelu dla `/start` też znika — inaczej po wylogowaniu
  // i zalogowaniu na inne konto splash wysłałby nowego użytkownika do panelu
  // poprzednika (samo `/rodzic` i tak odbiłoby na logowanie, ale bez sensu).
  cookieStore.delete(NAZWA_CIASTECZKA_PANELU);
  redirect(isDemo ? '/' : '/auth/login');
}
