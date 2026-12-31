'use server';

import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { revalidateKalendarz } from '@/lib/action-result';
import { getErrorMessage } from '@/lib/errors';
import { odwolajWydarzenieSchema } from '@/lib/schemas';
import { wyslijPush } from '@/lib/push';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import {
  URL_PANELU_RODZICA,
  tagOdwolania,
  trescOdwolania,
  trescPrzywrocenia,
} from '@/lib/powiadomienia-tresci';

export async function przeniesTrening(
  id: number,
  newDate: string
): Promise<{ error?: string; success?: boolean }> {
  if (!Number.isInteger(id) || id <= 0) {
    return { error: 'Nieprawidłowe ID treningu.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
    return { error: 'Nieprawidłowy format daty.' };
  }
  const [y, m, d] = newDate.split('-').map(Number);
  const roundTrip = new Date(y, m - 1, d);
  if (
    roundTrip.getFullYear() !== y ||
    roundTrip.getMonth() !== m - 1 ||
    roundTrip.getDate() !== d
  ) {
    return { error: 'Nieprawidłowa data.' };
  }

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    try {
      await enforceRateLimit(`user:${user.id}`, 'przeniesTrening', 100, 3600);
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Za dużo operacji.' };
    }
  }

  const { data: updated, error } = await supabase
    .from('treningi')
    .update({ data: newDate })
    .eq('id', id)
    .eq('druzyna_id', druzynaId)
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('[przeniesTrening] zapis daty:', error);
    return { error: getErrorMessage(error) };
  }
  if (!updated) return { error: 'Nie znaleziono treningu.' };

  // RODO-03: audit log dla przeniesienia treningu. `druzyna_id` w `details`
  // jest kluczem filtra w dzienniku zmian klubu (`get_club_audit_log`).
  try {
    await supabase.rpc('log_audit', {
      p_action: 'move_trening',
      p_entity_type: 'trening',
      p_entity_id: String(id),
      p_details: { newDate, druzyna_id: druzynaId },
    });
  } catch (auditErr) {
    console.error('Audit log failed:', auditErr);
  }

  revalidateKalendarz();
  return { success: true };
}

// ═══════════════════════════════════════════════════════════════
// Odwołanie i przywrócenie wydarzenia (Sprint B, etap 2)
//
// Odwołane zajęcia ZOSTAJĄ w kalendarzu — z plakietką ODWOŁANE, przekreślonym
// tytułem i powodem. Usunięcie wydarzenia zabierałoby rodzicowi informację,
// że trening się nie odbędzie, a właśnie ta informacja jest tu najważniejsza.
//
// Push do rodziców idzie w `after()`: odpowiedź dla trenera nie czeka na
// dostarczenie powiadomień, a Vercel doczeka funkcji do końca. Wykonawca
// (`user.id`) jest wykluczony z odbiorców — trener, który jest też rodzicem,
// nie dostaje alertu o własnym kliknięciu.
// ═══════════════════════════════════════════════════════════════

export type WynikOdwolania = { ok: true; message: string } | { error: string };

type KontekstOdwolania = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string };
  trening: {
    id: number;
    data: string;
    godzina: string;
    typ: string;
    miejsce: string | null;
    druzyna_id: string;
    odwolany: boolean;
  };
};

/** Wspólne sprawdzenie: poprawne id, sesja, limit, dostęp do wydarzenia. */
async function wydarzenieDoOdwolania(
  id: number,
): Promise<{ blad: string } | KontekstOdwolania> {
  if (!Number.isInteger(id) || id <= 0) return { blad: 'Nieprawidłowe ID wydarzenia.' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { blad: 'Musisz być zalogowany.' };

  try {
    await enforceRateLimit(`user:${user.id}`, 'odwolajWydarzenie', 60, 3600);
  } catch (err) {
    return { blad: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { data: trening, error } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, miejsce, druzyna_id, odwolany')
    .eq('id', id)
    .maybeSingle();

  if (error) return { blad: getErrorMessage(error) };
  if (!trening) return { blad: 'Nie znaleziono wydarzenia lub brak do niego dostępu.' };

  // Rola sprawdzana wspólnym strażnikiem (właściciel drużyny = admin,
  // członkowie `trener`/`admin`). RLS i tak nie puści obcego trenera, ale
  // jawny komunikat jest czytelniejszy niż „wydarzenie nie istnieje”.
  await requireTeamRole(trening.druzyna_id, ['admin', 'trener']);

  return { supabase, user, trening };
}

/**
 * Odwołanie wydarzenia: zapisuje flagę, czas i opcjonalny powód, a potem
 * (już po odpowiedzi) wysyła push do rodziców drużyny.
 */
export async function odwolajWydarzenie(
  id: number,
  powod?: string | null,
): Promise<WynikOdwolania> {
  const parsed = odwolajWydarzenieSchema.safeParse({ powod: powod ?? '' });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const dane = await wydarzenieDoOdwolania(id);
  if ('blad' in dane) return { error: dane.blad };
  const { supabase, user, trening } = dane;

  if (trening.odwolany) {
    return { ok: true, message: 'Te zajęcia są już odwołane.' };
  }

  const { error } = await supabase
    .from('treningi')
    .update({
      odwolany: true,
      odwolany_at: new Date().toISOString(),
      powod_odwolania: parsed.data.powod ?? null,
    })
    .eq('id', id)
    .eq('druzyna_id', trening.druzyna_id);

  if (error) {
    console.error('[odwolajWydarzenie] zapis:', error.message);
    return { error: getErrorMessage(error) };
  }

  try {
    await supabase.rpc('log_audit', {
      p_action: 'cancel_trening',
      p_entity_type: 'trening',
      p_entity_id: String(id),
      p_details: {
        druzyna_id: trening.druzyna_id,
        typ: trening.typ,
        data: trening.data,
        powod: parsed.data.powod ?? null,
      },
    });
  } catch (auditErr) {
    console.error('Audit log failed:', auditErr);
  }

  const powodDoPusha = parsed.data.powod ?? null;
  after(async () => {
    const odbiorcy = await rodziceDruzyny(trening.druzyna_id, user.id);
    if (odbiorcy.length === 0) return;
    await wyslijPush(odbiorcy, {
      ...trescOdwolania({
        typ: trening.typ,
        data: trening.data,
        godzina: trening.godzina,
        powod: powodDoPusha,
      }),
      url: URL_PANELU_RODZICA,
      tag: tagOdwolania(id),
    });
  });

  revalidateKalendarz();
  return { ok: true, message: 'Zajęcia odwołane — rodzice dostali powiadomienie.' };
}

/**
 * Przywrócenie odwołanych zajęć: zeruje flagę, czas i powód, a rodzic dostaje
 * push z tym samym tagiem co odwołanie (nowy alert zastępuje stary).
 */
export async function przywrocWydarzenie(id: number): Promise<WynikOdwolania> {
  const dane = await wydarzenieDoOdwolania(id);
  if ('blad' in dane) return { error: dane.blad };
  const { supabase, user, trening } = dane;

  if (!trening.odwolany) {
    return { ok: true, message: 'Te zajęcia nie są odwołane.' };
  }

  const { error } = await supabase
    .from('treningi')
    .update({ odwolany: false, odwolany_at: null, powod_odwolania: null })
    .eq('id', id)
    .eq('druzyna_id', trening.druzyna_id);

  if (error) {
    console.error('[przywrocWydarzenie] zapis:', error.message);
    return { error: getErrorMessage(error) };
  }

  try {
    await supabase.rpc('log_audit', {
      p_action: 'restore_trening',
      p_entity_type: 'trening',
      p_entity_id: String(id),
      p_details: { druzyna_id: trening.druzyna_id, typ: trening.typ, data: trening.data },
    });
  } catch (auditErr) {
    console.error('Audit log failed:', auditErr);
  }

  after(async () => {
    const odbiorcy = await rodziceDruzyny(trening.druzyna_id, user.id);
    if (odbiorcy.length === 0) return;
    await wyslijPush(odbiorcy, {
      ...trescPrzywrocenia({
        typ: trening.typ,
        data: trening.data,
        godzina: trening.godzina,
      }),
      url: URL_PANELU_RODZICA,
      tag: tagOdwolania(id),
    });
  });

  revalidateKalendarz();
  return { ok: true, message: 'Zajęcia przywrócone — rodzice dostali powiadomienie.' };
}