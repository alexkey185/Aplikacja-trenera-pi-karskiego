'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getErrorMessage } from '@/lib/errors';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { czyKontoDemo } from '@/lib/demo-guard';

/**
 * Usuwanie konta — wspólne dla obu paneli, bo przycisk
 * (`components/DeleteAccountButton.tsx`) stoi i u trenera, i u rodzica.
 *
 * Wcześniej leżało w `app/(app)/profil/actions.ts` razem z akcją zapisu profilu,
 * przez co `components/` musiał importować plik z wnętrza trasy `(app)`, a
 * poprawka imienia/nazwiska istniała w dwóch kopiach. Teraz: jedna akcja profilu
 * (`lib/profil-akcje.ts`) i jedna akcja konta (ten plik).
 *
 * Wymaga `service_role` (tylko `auth.admin.deleteUser` potrafi usunąć użytkownika),
 * więc każdy błąd po drodze jest obsłużony i zwracany jako komunikat — żadna
 * gałąź nie może zostawić konta w połowie usuniętego bez informacji.
 */
export async function usunKonto(): Promise<{ error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const adminClient = createAdminClient();
  // Konto demo jest wspólne, więc jego usunięcie wyrzuciłoby wszystkich —
  // rozpoznanie konta jest wspólne z akcjami zaproszeń i logo (`lib/demo-guard.ts`).
  if (czyKontoDemo(user)) {
    return { error: 'Konto demonstracyjne jest wspólne i nie może zostać usunięte.' };
  }

  const { data: demoConfig, error: demoConfigError } = await adminClient
    .from('demo_config')
    .select('user_id')
    .eq('singleton', true)
    .maybeSingle();

  if (demoConfigError) {
    console.error('Nie udało się sprawdzić konta demo przed usunięciem konta:', demoConfigError);
    if (!['42P01', 'PGRST205'].includes(demoConfigError.code ?? '')) {
      return { error: 'Nie można bezpiecznie sprawdzić statusu konta demo. Spróbuj ponownie później.' };
    }
  }
  if (demoConfig?.user_id === user.id) {
    return { error: 'Konto demonstracyjne jest wspólne i nie może zostać usunięte.' };
  }

  const { data: druzyny } = await supabase
    .from('druzyny')
    .select('id')
    .eq('user_id', user.id);

  if (druzyny && druzyny.length > 0) {
    const filesToRemove: string[] = [];
    for (const d of druzyny) {
      const { data: files } = await supabase.storage.from('club-logos').list(d.id);
      if (files && files.length > 0) {
        for (const f of files) {
          filesToRemove.push(`${d.id}/${f.name}`);
        }
      }
    }
    if (filesToRemove.length > 0) {
      await supabase.storage.from('club-logos').remove(filesToRemove);
    }
  }

  const { error } = await adminClient.auth.admin.deleteUser(user.id);

  if (error) {
    return { error: getErrorMessage(error) };
  }

  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  revalidatePath('/');
  revalidatePath('/auth/login');
  redirect('/');
}
