'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import { getAuthUserId } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { czyUuid } from '@/lib/ids';

/**
 * Ustawia drużynę, w której pracuje trener.
 *
 * `id` przychodzi z przeglądarki, więc trzeba sprawdzić dwie rzeczy, zanim
 * ciasteczko trafi do przeglądarki: że to w ogóle UUID (inaczej zapytanie
 * kończy się błędem `22P02`) i że użytkownik ma dostęp do tej drużyny.
 * Drugi warunek załatwia RLS — obcy `id` po prostu nie zwróci wiersza,
 * więc ciasteczko zostaje po staremu, a klient dostaje komunikat.
 */
export async function zmienAktywnaDruzyne(id: string): Promise<{ error: string | null }> {
  const odmowa = { error: 'Nie masz dostępu do tej drużyny' };

  if (!czyUuid(id)) return odmowa;

  const userId = await getAuthUserId();
  if (!userId) return { error: 'Sesja wygasła. Zaloguj się ponownie' };

  const supabase = await createClient();
  const { data: druzyna, error } = await supabase
    .from('druzyny')
    .select('id')
    .eq('id', id)
    .maybeSingle();

  // `error` przy poprawnym UUID oznacza awarię bazy; w obu przypadkach nie
  // ustawiamy ciasteczka na drużynę, której nie potwierdziliśmy.
  if (error || !druzyna) return odmowa;

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_DRUZYNA_COOKIE, druzyna.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    secure: process.env.NODE_ENV === 'production',
  });

  revalidatePath('/', 'layout');

  return { error: null };
}
