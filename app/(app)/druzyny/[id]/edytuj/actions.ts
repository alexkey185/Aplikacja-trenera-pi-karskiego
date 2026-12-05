'use server';

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants'; // <-- Poprawiony import
import { dodajDruzynaSchema, parseFormData } from '@/lib/schemas';
import { z } from 'zod';
import { requireTeamRole } from '@/lib/auth-utils';

const uuidSchema = z.string().uuid();

export async function aktualizujDruzyna(id: string, formData: FormData) {
  if (!uuidSchema.safeParse(id).success) {
    throw new Error('Nieprawidłowe ID drużyny.');
  }
  await requireTeamRole(id, ['admin']);

  const supabase = await createClient();
  const parsed = parseFormData(dodajDruzynaSchema, formData);
  const { nazwa, rocznik, kolor } = parsed;

  const { error } = await supabase
    .from('druzyny')
    .update({ nazwa, rocznik, kolor })
    .eq('id', id);

  if (error) throw new Error(error.message);

  revalidatePath('/', 'layout');
  revalidatePath('/druzyny');
  redirect('/druzyny?toast=druzyna_zapisana');
}

export async function usunDruzyna(formData: FormData) {
  const id = formData.get('id');
  if (typeof id !== 'string' || !uuidSchema.safeParse(id).success) {
    throw new Error('Nieprawidłowe ID drużyny.');
  }
  await requireTeamRole(id, ['admin']);

  const supabase = await createClient();
  const { error } = await supabase.from('druzyny').delete().eq('id', id);

  if (error) throw new Error(error.message);

  const cookieStore = await cookies();
  const activeId = cookieStore.get(ACTIVE_DRUZYNA_COOKIE)?.value;
  if (activeId === id) cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);

  revalidatePath('/', 'layout');
  redirect('/druzyny?toast=druzyna_usunieta');
}