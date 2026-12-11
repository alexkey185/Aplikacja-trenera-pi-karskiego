import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import type { DruzynaRola } from '@/lib/druzyny-types';

/**
 * Sprawdza, czy zalogowany użytkownik ma jedną z podanych ról w drużynie.
 *
 * Stoi na początku **każdej** mutacji w drużynie, więc jej koszt widać w
 * każdym kliknięciu trenera:
 *
 *  - tożsamość bierzemy z `getAuthUser()` (weryfikacja podpisu JWT lokalnie,
 *    z JWKS w pamięci procesu), a nie z `supabase.auth.getUser()`, które
 *    dokłada żądanie HTTP do Supabase — wcześniej płaciliśmy je przed każdym
 *    sprawdzeniem roli,
 *  - właściciel drużyny i członkostwo to dwa niezależne odczyty, więc idą
 *    jednym `Promise.all`; wcześniej członkostwo czekało na wynik pierwszego
 *    zapytania i dokładało całą rundę do bazy.
 */
export async function requireTeamRole(druzynaId: string, allowedRoles: DruzynaRola[]) {
  const user = await getAuthUser();

  if (!user) {
    redirect('/auth/login');
  }

  const supabase = await createClient();

  const [{ data: team, error: teamError }, { data: membership, error: membershipError }] =
    await Promise.all([
      supabase.from('druzyny').select('user_id').eq('id', druzynaId).maybeSingle(),
      supabase
        .from('druzyna_czlonkowie')
        .select('rola')
        .eq('druzyna_id', druzynaId)
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

  if (teamError) {
    throw new Error(`Nie udało się sprawdzić dostępu do drużyny: ${teamError.message}`);
  }
  if (membershipError) {
    throw new Error(`Nie udało się sprawdzić roli w drużynie: ${membershipError.message}`);
  }
  if (!team) redirect('/druzyny');

  let rola: DruzynaRola | null = team.user_id === user.id ? 'admin' : null;
  if (!rola && (membership?.rola === 'admin' || membership?.rola === 'trener')) {
    rola = membership.rola;
  }

  if (!rola || !allowedRoles.includes(rola)) {
    redirect('/dashboard');
  }

  return { user, rola };
}
