'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

/**
 * Wspólna akcja zapisu profilu — używana przez panel trenera (`/ustawienia`)
 * i panel rodzica (`/rodzic/ustawienia`).
 *
 * Leży w `lib/`, a nie w katalogu jednej z tras, bo oba moduły mają z niej
 * korzystać bez importowania siebie nawzajem (ta sama zasada co
 * `lib/auth-akcje.ts` przy wylogowaniu).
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
  revalidatePath('/ustawienia');
  revalidatePath('/profil');
  revalidatePath('/dashboard');
  revalidatePath('/rodzic');
  revalidatePath('/rodzic/ustawienia');

  return { success: true };
}
