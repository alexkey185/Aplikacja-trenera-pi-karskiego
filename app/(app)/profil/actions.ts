'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getErrorMessage } from '@/lib/errors';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';

export type ProfilFormState = {
  error?: string;
  success?: boolean;
} | null;

const profilSchema = z.object({
  imie: z.string().trim().max(50, 'Imię może mieć maksymalnie 50 znaków').optional(),
  nazwisko: z.string().trim().max(50, 'Nazwisko może mieć maksymalnie 50 znaków').optional(),
});

export async function zaktualizujProfil(
  prevState: ProfilFormState,
  formData: FormData
): Promise<ProfilFormState> {
  const supabase = await createClient();

  const raw = {
    imie: formData.get('imie'),
    nazwisko: formData.get('nazwisko'),
  };

  const parsed = profilSchema.safeParse(raw);

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      imie: parsed.data.imie ?? '',
      nazwisko: parsed.data.nazwisko ?? '',
    },
  });

  if (error) {
    return { error: getErrorMessage(error) };
  }

  revalidatePath('/profil');
  revalidatePath('/dashboard');
  revalidatePath('/kadra');
  revalidatePath('/kalendarz');

  return { success: true };
}

export async function wyloguj() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);
  redirect('/auth/login');
}

export async function usunKonto(): Promise<{ error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const adminClient = createAdminClient();
  const demoEmail = (
    process.env.DEMO_ACCOUNT_EMAIL ?? 'demo@example.com'
  ).toLowerCase();
  if (
    user.app_metadata?.is_demo === true ||
    user.email?.toLowerCase() === demoEmail
  ) {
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