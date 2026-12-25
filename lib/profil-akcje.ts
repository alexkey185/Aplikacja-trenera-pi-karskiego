'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

/**
 * Wspólna akcja zapisu profilu — jedyne miejsce, które pisze `user_metadata`
 * (imię/nazwisko). Używają jej dwa ekrany: `/ustawienia` i `/rodzic/ustawienia`,
 * przez ten sam komponent `components/ProfilForm.tsx` (`/profil` jest tylko
 * przekierowaniem na `/ustawienia`).
 *
 * Leży w `lib/`, a nie w katalogu jednej z tras, bo oba panele mają z niej
 * korzystać bez importowania siebie nawzajem (ta sama zasada co
 * `lib/auth-akcje.ts` przy wylogowaniu i `lib/konto-akcje.ts` przy usuwaniu).
 *
 * Historia: do 2026-12-08 istniała druga, starsza akcja
 * `zaktualizujProfil(prevState, formData)` w `app/(app)/profil/actions.ts`
 * razem z duplikatem formularza. Poprawka imienia musiała wtedy trafić w oba
 * miejsca — patrz `09-znane-rozbieznosci.md` §5.
 */
export type ProfilWynik = { error?: string; success?: boolean };

const profilSchema = z.object({
  imie: z.string().trim().max(50, 'Imię może mieć maksymalnie 50 znaków'),
  nazwisko: z.string().trim().max(50, 'Nazwisko może mieć maksymalnie 50 znaków'),
});

export async function aktualizujProfil(formData: FormData): Promise<ProfilWynik> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Brak autoryzacji.' };

  const parsed = profilSchema.safeParse({
    imie: formData.get('imie') ?? '',
    nazwisko: formData.get('nazwisko') ?? '',
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { error } = await supabase.auth.updateUser({ data: parsed.data });

  if (error) {
    return { error: 'Nie udało się zapisać danych. Spróbuj ponownie.' };
  }

  // Imię z metadanych wita użytkownika na obu pulpitach, więc odświeżamy
  // również trasy drugiego modułu — inaczej powitanie zostaje ze starym imieniem.
  // Lista jest sumą obu paneli (trener + rodzic); wcześniej każda z dwóch akcji
  // rewalidowała tylko swoje trasy, więc zapis u trenera zostawiał stary nagłówek
  // w `/kadra` i `/kalendarz`.
  revalidatePath('/ustawienia');
  revalidatePath('/profil');
  revalidatePath('/dashboard');
  revalidatePath('/kadra');
  revalidatePath('/kalendarz');
  revalidatePath('/rodzic');
  revalidatePath('/rodzic/ustawienia');

  return { success: true };
}
