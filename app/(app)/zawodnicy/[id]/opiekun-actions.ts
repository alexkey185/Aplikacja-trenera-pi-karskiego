'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';

// ═══════════════════════════════════════════════════════════════
// Zaproszenia dla rodziców (z karty zawodnika).
// Zaproszenie ma rolę 'rodzic' i wskazuje konkretnego zawodnika —
// po przyjęciu powstaje wpis w zawodnik_opiekunowie (patrz migracja).
// ═══════════════════════════════════════════════════════════════

const emailSchema = z.string().trim().email().max(254);
const uuidSchema = z.string().uuid();
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createParentInvite(
  zawodnikId: number,
  rawEmail: string,
): Promise<{ url?: string; error?: string }> {
  if (!Number.isInteger(zawodnikId) || zawodnikId <= 0) {
    return { error: 'Nieprawidłowy zawodnik.' };
  }

  const parsedEmail = emailSchema.safeParse(rawEmail);
  if (!parsedEmail.success) {
    return { error: 'Podaj prawidłowy adres e-mail.' };
  }
  const email = parsedEmail.data.toLowerCase();

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const { user } = await requireTeamRole(druzynaId, ['admin', 'trener']);
  if (email === user.email?.toLowerCase()) {
    return { error: 'Nie możesz zaprosić własnego konta.' };
  }

  try {
    await enforceRateLimit(`user:${user.id}`, 'createParentInvite', 20, 3600);
  } catch (err) {
    return { error: getErrorMessage(err) };
  }

  const supabase = await createClient();
  const { data: zawodnik, error: zawodnikError } = await supabase
    .from('zawodnicy')
    .select('id, imie, nazwisko')
    .eq('id', zawodnikId)
    .eq('druzyna_id', druzynaId)
    .maybeSingle();

  if (zawodnikError) {
    throw new Error(`Nie udało się sprawdzić zawodnika: ${zawodnikError.message}`);
  }
  if (!zawodnik) {
    return { error: 'Nie znaleziono zawodnika w aktywnej drużynie.' };
  }

  // Jeden aktywny link na parę (dziecko, e-mail) — poprzedni unieważniamy.
  const { data: pending, error: pendingError } = await supabase
    .from('druzyna_zaproszenia')
    .select('id')
    .eq('druzyna_id', druzynaId)
    .eq('zawodnik_id', zawodnik.id)
    .eq('email', email)
    .is('accepted_at', null)
    .is('revoked_at', null);

  if (pendingError) {
    throw new Error(`Nie udało się sprawdzić poprzednich zaproszeń: ${pendingError.message}`);
  }

  if (pending && pending.length > 0) {
    const { error: revokeError } = await supabase
      .from('druzyna_zaproszenia')
      .update({ revoked_at: new Date().toISOString() })
      .in('id', pending.map((zaproszenie) => zaproszenie.id));

    if (revokeError) {
      throw new Error(`Nie udało się odświeżyć poprzedniego zaproszenia: ${revokeError.message}`);
    }
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const { error } = await supabase.from('druzyna_zaproszenia').insert({
    druzyna_id: druzynaId,
    zawodnik_id: zawodnik.id,
    email,
    token_hash: tokenHash,
    invited_by: user.id,
    expires_at: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
    rola: 'rodzic',
  });

  if (error) {
    throw new Error(`Nie udało się utworzyć zaproszenia: ${error.message}`);
  }

  revalidatePath(`/zawodnicy/${zawodnik.id}`);
  return { url: `/zaproszenia/${token}` };
}

export async function revokeParentInvite(
  zawodnikId: number,
  invitationId: string,
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(invitationId).success) {
    return { error: 'Nieprawidłowe dane zaproszenia.' };
  }

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  await requireTeamRole(druzynaId, ['admin', 'trener']);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('druzyna_zaproszenia')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', invitationId)
    .eq('zawodnik_id', zawodnikId)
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

  revalidatePath(`/zawodnicy/${zawodnikId}`);
  return {};
}

export async function removePlayerGuardian(
  zawodnikId: number,
  guardianUserId: string,
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(guardianUserId).success) {
    return { error: 'Nieprawidłowe dane opiekuna.' };
  }

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  await requireTeamRole(druzynaId, ['admin', 'trener']);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('zawodnik_opiekunowie')
    .delete()
    .eq('zawodnik_id', zawodnikId)
    .eq('user_id', guardianUserId)
    .select('id')
    .maybeSingle();

  if (error) {
    return { error: `Nie udało się odłączyć opiekuna: ${error.message}` };
  }
  if (!data) {
    return { error: 'Nie znaleziono powiązania lub brak uprawnień.' };
  }

  revalidatePath(`/zawodnicy/${zawodnikId}`);
  return {};
}
