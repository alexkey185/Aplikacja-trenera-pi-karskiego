'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function aktualizujProfil(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: 'Brak autoryzacji.' };

  const imie = formData.get('imie') as string;
  const nazwisko = formData.get('nazwisko') as string;

  const { error } = await supabase.auth.updateUser({
    data: { imie, nazwisko }
  });

  if (error) {
    return { error: 'Nie udało się zapisać danych. Spróbuj ponownie.' };
  }

  revalidatePath('/ustawienia');
  return { success: true };
}