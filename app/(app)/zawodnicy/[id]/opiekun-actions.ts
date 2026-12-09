'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { zbudujKontaktZaproszenia } from '@/lib/zaproszenia';

// ═══════════════════════════════════════════════════════════════
// Zaproszenia dla rodziców (z karty zawodnika).
// Zaproszenie ma rolę 'rodzic' i wskazuje konkretnego zawodnika —
// po przyjęciu powstaje wpis w zawodnik_opiekunowie (patrz migracja).
//
// Kontakt: e-mail, numer telefonu albo oba. Numer jest tym, co trener
// naprawdę ma pod ręką (`zawodnicy.kontakt_rodzica`), a e-mail nie zawsze,
// dlatego przy zaproszeniu „na numer” uprawnieniem jest sam token z linku —
// tak samo jak w magic linku (`accept_team_invite` sprawdza e-mail tylko
// wtedy, gdy zaproszenie go ma).
// ═══════════════════════════════════════════════════════════════

const uuidSchema = z.string().uuid();
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createParentInvite(
  zawodnikId: number,
  kontaktWejsciowy: { email?: string | null; telefon?: string | null },
): Promise<{ url?: string; error?: string }> {
  if (!Number.isInteger(zawodnikId) || zawodnikId <= 0) {
    return { error: 'Nieprawidłowy zawodnik.' };
  }

  const { kontakt, error: kontaktError } = zbudujKontaktZaproszenia(kontaktWejsciowy);
  if (!kontakt || kontaktError) {
    return { error: kontaktError ?? 'Podaj dane kontaktowe rodzica.' };
  }

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const { user } = await requireTeamRole(druzynaId, ['admin', 'trener']);
  if (kontakt.email && kontakt.email === user.email?.toLowerCase()) {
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

  // Jeden aktywny link na parę (dziecko, kontakt) — poprzedni unieważniamy.
  // Klucz zależy od tego, co trener podał: przy zaproszeniu „na numer” dwa
  // różne e-maile pod tym samym numerem to nadal ten sam rodzic, więc
  // unieważniamy po `telefon`, a nie po `email`.
  const zapytanie = supabase
    .from('druzyna_zaproszenia')
    .select('id')
    .eq('druzyna_id', druzynaId)
    .eq('zawodnik_id', zawodnik.id)
    .is('accepted_at', null)
    .is('revoked_at', null);

  const { data: pending, error: pendingError } = kontakt.email
    ? await zapytanie.eq('email', kontakt.email)
    : await zapytanie.eq('telefon', kontakt.telefon ?? '');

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
    email: kontakt.email,
    telefon: kontakt.telefon,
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
