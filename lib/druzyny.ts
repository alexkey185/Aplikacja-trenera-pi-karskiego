import { cache } from 'react';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import type { Druzyna } from './druzyny-types';
import { resolveDruzynaRola } from './druzyny-role';

export type { Druzyna };


// 1. Szybka ścieżka: pobiera ID drużyny prosto z cookie (bez odpytywania bazy)
export const getActiveDruzynaIdFast = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(ACTIVE_DRUZYNA_COOKIE)?.value ?? null;
  if (fromCookie) return fromCookie;
  return getActiveDruzynaId();
});

// 2. Pełna ścieżka: weryfikuje w bazie, czy użytkownik ma dostęp do drużyny z cookie
export const getActiveDruzynaId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  // ID użytkownika z lokalnie zweryfikowanego JWT (bez round-tripu do Supabase).
  const userId = await getAuthUserId();
  if (!userId) return null;

  const cookieStore = await cookies();
  const cookieId = cookieStore.get(ACTIVE_DRUZYNA_COOKIE)?.value ?? null;

  // RLS decides whether the current user can access the team.
  if (cookieId) {
    const { data: cookieDruzyna, error } = await supabase
      .from('druzyny')
      .select('id')
      .eq('id', cookieId)
      .maybeSingle();
    if (error) {
      throw new Error(`Nie udało się sprawdzić aktywnej drużyny: ${error.message}`);
    }
    if (cookieDruzyna) return cookieDruzyna.id;
  }

  const druzyny = await getDruzyny();
  return druzyny[0]?.id ?? null;
});

// 3. Pobiera pełne dane aktywnej drużyny
export const getActiveDruzyna = cache(async (): Promise<Druzyna | null> => {
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) return null;

  const druzyny = await getDruzyny();
  return druzyny.find((druzyna) => druzyna.id === druzynaId) ?? null;
});

// 4. Pobiera listę wszystkich drużyn użytkownika (używane w TopBar i /druzyny)
export const getDruzyny = cache(async (): Promise<Druzyna[]> => {
  const supabase = await createClient();
  const userId = await getAuthUserId();
  if (!userId) return [];

  const [{ data: teams, error: teamsError }, { data: memberships, error: membershipsError }] =
    await Promise.all([
      supabase
        .from('druzyny')
        .select('id, nazwa, rocznik, kolor, logo_url, user_id')
        .order('created_at', { ascending: true }),
      supabase
        .from('druzyna_czlonkowie')
        .select('druzyna_id, rola')
        .eq('user_id', userId),
    ]);

  if (teamsError) {
    throw new Error(`Nie udało się pobrać drużyn: ${teamsError.message}`);
  }
  if (membershipsError) {
    throw new Error(`Nie udało się pobrać ról drużyn: ${membershipsError.message}`);
  }

  const memberRoles = new Map(
    (memberships ?? []).map((membership) => [
      membership.druzyna_id,
      membership.rola,
    ] as const),
  );

  return (teams ?? []).map(({ user_id, ...team }) => ({
    ...team,
    rola: resolveDruzynaRola(user_id === userId, memberRoles.get(team.id)),
  }));
});


/**
 * Czy użytkownik jest WYŁĄCZNIE rodzicem (ma drużyny, ale w każdej tylko rolę
 * 'rodzic'). Tacy użytkownicy nie mają dostępu do panelu trenera i trafiają do
 * /rodzic. Użytkownik bez żadnej drużyny nie jest tu łapany — on ma zobaczyć
 * ekran tworzenia pierwszej drużyny.
 */
export const isParentOnly = cache(async (): Promise<boolean> => {
  const druzyny = await getDruzyny();
  return druzyny.length > 0 && druzyny.every((druzyna) => druzyna.rola === 'rodzic');
});



// 5. Zlicza zawodników w drużynach (używane w niektórych widżetach)
export const getZawodnicyCounts = cache(async (): Promise<Record<string, number>> => {
  const supabase = await createClient();
  const userId = await getAuthUserId();
  if (!userId) return {};

  const druzyny = await getDruzyny();
  if (druzyny.length === 0) return {};

  const ids = druzyny.map(d => d.id);
  
  const { data: zawodnicy } = await supabase
    .from('zawodnicy')
    .select('druzyna_id')
    .in('druzyna_id', ids);

  const counts: Record<string, number> = {};
  (zawodnicy ?? []).forEach(z => {
    if (z.druzyna_id) {
      counts[z.druzyna_id] = (counts[z.druzyna_id] ?? 0) + 1;
    }
  });

  return counts;
});