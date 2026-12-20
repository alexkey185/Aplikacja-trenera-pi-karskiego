'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { enforceRateLimit } from '@/lib/rate-limit';
import { requireTeamRole } from '@/lib/auth-utils';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { czyKontoDemo, KOMUNIKAT_DEMO_ZAPROSZENIE } from '@/lib/demo-guard';
import type { DruzynaRola } from '@/lib/druzyny-types';

const uuidSchema = z.string().uuid();
const emailSchema = z.string().trim().email().max(254);
const inviteRoleSchema = z.enum(['admin', 'trener']);

/**
 * Wpis do dziennika zmian klubu (best effort). Każdy wpis niesie
 * `druzyna_id` w `details`, bo po nim filtruje RPC `get_club_audit_log`.
 */
async function zapiszAudyt(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, Json>,
) {
  try {
    await supabase.rpc('log_audit', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_details: details,
    });
  } catch (blad) {
    console.error('Audit log failed:', blad);
  }
}

export async function createTeamInvite(
  druzynaId: string,
  rawEmail: string,
  rawRole = 'trener',
): Promise<{ url?: string; error?: string }> {
  if (!uuidSchema.safeParse(druzynaId).success) {
    return { error: 'Nieprawidłowe ID drużyny.' };
  }

  const parsedRole = inviteRoleSchema.safeParse(rawRole);
  if (!parsedRole.success) {
    return { error: 'Wybierz prawidłową rolę.' };
  }

  const parsedEmail = emailSchema.safeParse(rawEmail);
  if (!parsedEmail.success) {
    return { error: 'Podaj prawidłowy adres e-mail.' };
  }

  const { user } = await requireTeamRole(druzynaId, ['admin']);

  // S2: konto demo jest wspólne dla wszystkich odwiedzających `/demo`, a link
  // zaproszenia jest pełnym uprawnieniem do drużyny. Zaproszenie wysłane
  // z demo trafiłoby do skrzynki obcej osoby i dałoby jej rolę w drużynie —
  // której właścicielem jest wspólne konto demo.
  if (czyKontoDemo(user)) {
    return { error: KOMUNIKAT_DEMO_ZAPROSZENIE };
  }

  const rola = parsedRole.data satisfies DruzynaRola;
  const email = parsedEmail.data.toLowerCase();
  if (email === user.email?.toLowerCase()) {
    return { error: 'Nie możesz zaprosić własnego konta.' };
  }

  await enforceRateLimit(`user:${user.id}`, 'createTeamInvite', 20, 3600);

  const supabase = await createClient();
  const { data: team, error: teamError } = await supabase
    .from('druzyny')
    .select('user_id')
    .eq('id', druzynaId)
    .maybeSingle();

  if (teamError) {
    throw new Error(`Nie udało się sprawdzić właściciela drużyny: ${teamError.message}`);
  }
  if (!team) {
    return { error: 'Nie znaleziono drużyny.' };
  }

  const isOwner = team.user_id === user.id;
  if (rola === 'admin' && !isOwner) {
    return { error: 'Tylko właściciel drużyny może zapraszać kierowników.' };
  }

  const { data: existingMember, error: memberError } = await supabase
    .from('druzyna_czlonkowie')
    .select('id, rola')
    .eq('druzyna_id', druzynaId)
    .eq('email', email)
    .maybeSingle();

  if (memberError) {
    throw new Error(`Nie udało się sprawdzić członków drużyny: ${memberError.message}`);
  }
  // Rodzic może zostać dodatkowo zaproszony do kadry (awans roli), dlatego
  // blokujemy tylko konta, które już mają rolę trenera lub kierownika.
  if (existingMember && existingMember.rola !== 'rodzic') {
    return { error: 'Ten adres e-mail należy już do członka drużyny.' };
  }

  const { data: pendingInvitations, error: invitationsError } = await supabase
    .from('druzyna_zaproszenia')
    .select('id, rola')
    .eq('druzyna_id', druzynaId)
    .eq('email', email)
    .is('accepted_at', null)
    .is('revoked_at', null);

  if (invitationsError) {
    throw new Error(`Nie udało się sprawdzić poprzednich zaproszeń: ${invitationsError.message}`);
  }

  if (!isOwner && pendingInvitations?.some((invitation) => invitation.rola === 'admin')) {
    return {
      error: 'Tylko właściciel może cofnąć lub zastąpić oczekujące zaproszenie kierownika.',
    };
  }

  const invitationsToRevoke = (pendingInvitations ?? [])
    .filter((invitation) => isOwner || invitation.rola === 'trener')
    .map((invitation) => invitation.id);

  if (invitationsToRevoke.length > 0) {
    const { error: revokeError } = await supabase
      .from('druzyna_zaproszenia')
      .update({ revoked_at: new Date().toISOString() })
      .in('id', invitationsToRevoke);

    if (revokeError) {
      throw new Error(`Nie udało się odświeżyć poprzedniego zaproszenia: ${revokeError.message}`);
    }
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabase.from('druzyna_zaproszenia').insert({
    druzyna_id: druzynaId,
    email,
    token_hash: tokenHash,
    invited_by: user.id,
    expires_at: expiresAt,
    rola,
  });

  if (error) {
    throw new Error(`Nie udało się utworzyć zaproszenia: ${error.message}`);
  }

  await zapiszAudyt(supabase, 'invite_member', 'zaproszenie', druzynaId, {
    druzyna_id: druzynaId,
    rola,
    email,
  });

  revalidatePath(`/druzyny/${druzynaId}/edytuj`);
  return { url: `/zaproszenia/${token}` };
}

export async function removeTeamCoach(
  druzynaId: string,
  membershipId: string,
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(druzynaId).success || !uuidSchema.safeParse(membershipId).success) {
    return { error: 'Nieprawidłowe dane członkostwa.' };
  }

  await requireTeamRole(druzynaId, ['admin']);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('druzyna_czlonkowie')
    .delete()
    .eq('id', membershipId)
    .eq('druzyna_id', druzynaId)
    .eq('rola', 'trener')
    .select('id, email')
    .maybeSingle();

  if (error) {
    return { error: `Nie udało się usunąć trenera: ${error.message}` };
  }
  if (!data) {
    return { error: 'Nie znaleziono trenera lub brak uprawnień.' };
  }

  await zapiszAudyt(supabase, 'remove_member', 'druzyna_czlonkowie', druzynaId, {
    druzyna_id: druzynaId,
    rola: 'trener',
    email: data.email,
    membership_id: membershipId,
  });

  revalidatePath(`/druzyny/${druzynaId}/edytuj`);
  revalidatePath('/', 'layout');
  return {};
}

export async function removeTeamManager(
  druzynaId: string,
  membershipId: string,
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(druzynaId).success || !uuidSchema.safeParse(membershipId).success) {
    return { error: 'Nieprawidłowe dane członkostwa.' };
  }

  const { user } = await requireTeamRole(druzynaId, ['admin']);
  const supabase = await createClient();
  const { data: team, error: teamError } = await supabase
    .from('druzyny')
    .select('user_id')
    .eq('id', druzynaId)
    .maybeSingle();

  if (teamError) {
    throw new Error(`Nie udało się sprawdzić właściciela drużyny: ${teamError.message}`);
  }
  if (!team || team.user_id !== user.id) {
    return { error: 'Tylko właściciel drużyny może usunąć kierownika.' };
  }

  const { data, error } = await supabase
    .from('druzyna_czlonkowie')
    .delete()
    .eq('id', membershipId)
    .eq('druzyna_id', druzynaId)
    .eq('rola', 'admin')
    .neq('user_id', user.id)
    .select('id, email')
    .maybeSingle();

  if (error) {
    return { error: `Nie udało się usunąć kierownika: ${error.message}` };
  }
  if (!data) {
    return { error: 'Nie znaleziono kierownika lub brak uprawnień.' };
  }

  await zapiszAudyt(supabase, 'remove_member', 'druzyna_czlonkowie', druzynaId, {
    druzyna_id: druzynaId,
    rola: 'admin',
    email: data.email,
    membership_id: membershipId,
  });

  revalidatePath(`/druzyny/${druzynaId}/edytuj`);
  revalidatePath('/', 'layout');
  return {};
}

export async function revokeTeamInvite(
  druzynaId: string,
  invitationId: string,
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(druzynaId).success || !uuidSchema.safeParse(invitationId).success) {
    return { error: 'Nieprawidłowe dane zaproszenia.' };
  }

  const { user } = await requireTeamRole(druzynaId, ['admin']);
  const supabase = await createClient();
  const { data: invitation, error: invitationError } = await supabase
    .from('druzyna_zaproszenia')
    .select('rola')
    .eq('id', invitationId)
    .eq('druzyna_id', druzynaId)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .maybeSingle();

  if (invitationError) {
    throw new Error(`Nie udało się sprawdzić zaproszenia: ${invitationError.message}`);
  }
  if (!invitation) {
    return { error: 'Zaproszenie nie jest już aktywne.' };
  }

  if (invitation.rola === 'admin') {
    const { data: team, error: teamError } = await supabase
      .from('druzyny')
      .select('user_id')
      .eq('id', druzynaId)
      .maybeSingle();

    if (teamError) {
      throw new Error(`Nie udało się sprawdzić właściciela drużyny: ${teamError.message}`);
    }
    if (!team || team.user_id !== user.id) {
      return { error: 'Tylko właściciel drużyny może cofnąć zaproszenie kierownika.' };
    }
  }

  const { data, error } = await supabase
    .from('druzyna_zaproszenia')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', invitationId)
    .eq('druzyna_id', druzynaId)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle();

  if (error) {
    return { error: `Nie udało się cofnąć zaproszenia: ${error.message}` };
  }
  if (!data) {
    return { error: 'Zaproszenie nie jest już aktywne.' };
  }

  await zapiszAudyt(supabase, 'revoke_invite', 'zaproszenie', invitationId, {
    druzyna_id: druzynaId,
    rola: invitation.rola,
  });

  revalidatePath(`/druzyny/${druzynaId}/edytuj`);
  return {};
}
