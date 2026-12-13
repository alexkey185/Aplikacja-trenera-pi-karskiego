'use server';

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { enforceRateLimit } from '@/lib/rate-limit';
import { dodajDruzynaSchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import type { FormState } from '@/lib/action-result';

export async function dodajDruzyna(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Musisz być zalogowany.' };

  try {
    await enforceRateLimit(`user:${user.id}`, 'dodajDruzyna', 10, 3600);
  } catch (err) {
    return { error: getErrorMessage(err) };
  }

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const parsed = dodajDruzynaSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.issues.forEach((issue) => {
      const key = String(issue.path[0]);
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    });
    return { fieldErrors };
  }

  const { nazwa, rocznik, kolor } = parsed.data;

  // `user_id` przekazujemy jawnie, mimo triggera `set_user_id`: polityka
  // `teams_insert_owner` sprawdza je w WITH CHECK, a jawna wartość nie zależy
  // od tego, czy trigger jest podpięty na danym środowisku.
  const { data: nowa, error } = await supabase
    .from('druzyny')
    .insert({ user_id: user.id, nazwa, rocznik, kolor })
    .select('id')
    .single();

  if (error || !nowa) {
    console.error('[dodajDruzyna] Supabase error:', error);
    return { error: getErrorMessage(error) };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_DRUZYNA_COOKIE, nowa.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NODE_ENV === 'production',
  });

  revalidatePath('/', 'layout');
  revalidatePath('/dashboard');
  revalidatePath('/druzyny');
  revalidatePath('/kadra');
  revalidatePath('/kalendarz');

  redirect('/dashboard');
}