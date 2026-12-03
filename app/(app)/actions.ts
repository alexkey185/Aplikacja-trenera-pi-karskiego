'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';

export async function zmienAktywnaDruzyne(id: string) {
  const cookieStore = await cookies();
  
  // Ustawiamy nowe ciasteczko z ID wybranej drużyny
  cookieStore.set(ACTIVE_DRUZYNA_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // Ważne przez rok
    secure: process.env.NODE_ENV === 'production',
  });

  // Odświeżamy cały layout, żeby serwer pobrał dane dla nowej drużyny
  revalidatePath('/', 'layout');
}