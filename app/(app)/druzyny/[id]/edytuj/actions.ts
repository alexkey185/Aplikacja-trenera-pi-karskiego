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
  const { user } = await requireTeamRole(id, ['admin']);

  const supabase = await createClient();

  // Usuwanie drużyny należy wyłącznie do właściciela (`druzyny.user_id`).
  // Polityka RLS `teams_delete_owner` egzekwuje to samo w bazie — sprawdzenie
  // tutaj daje czytelny komunikat zamiast po cichu skasowanego 0 wierszy.
  const { data: team, error: teamError } = await supabase
    .from('druzyny')
    .select('user_id')
    .eq('id', id)
    .maybeSingle();
  if (teamError) throw new Error(teamError.message);
  if (!team) throw new Error('Nie znaleziono drużyny.');
  if (team.user_id !== user.id) {
    throw new Error('Tylko właściciel drużyny może ją usunąć.');
  }

  const { error } = await supabase.from('druzyny').delete().eq('id', id);

  if (error) throw new Error(error.message);

  const cookieStore = await cookies();
  const activeId = cookieStore.get(ACTIVE_DRUZYNA_COOKIE)?.value;
  if (activeId === id) cookieStore.delete(ACTIVE_DRUZYNA_COOKIE);

  revalidatePath('/', 'layout');
  redirect('/druzyny?toast=druzyna_usunieta');
}