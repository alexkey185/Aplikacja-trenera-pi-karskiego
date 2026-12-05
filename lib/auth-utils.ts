import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import type { DruzynaRola } from '@/lib/druzyny-types';

export async function requireTeamRole(
  druzynaId: string,
  allowedRoles: DruzynaRola[],
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const { data: team, error: teamError } = await supabase
    .from('druzyny')
    .select('user_id')
    .eq('id', druzynaId)
    .maybeSingle();

  if (teamError) {
    throw new Error(`Nie udało się sprawdzić dostępu do drużyny: ${teamError.message}`);
  }
  if (!team) redirect('/druzyny');

  let rola: DruzynaRola | null = team.user_id === user.id ? 'admin' : null;
  if (!rola) {
    const { data: membership, error: membershipError } = await supabase
      .from('druzyna_czlonkowie')
      .select('rola')
      .eq('druzyna_id', druzynaId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (membershipError) {
      throw new Error(`Nie udało się sprawdzić roli w drużynie: ${membershipError.message}`);
    }

    if (membership?.rola === 'admin' || membership?.rola === 'trener') {
      rola = membership.rola;
    }
  }

  if (!rola || !allowedRoles.includes(rola)) {
    redirect('/dashboard');
  }

  return { user, rola };
}