'use server';

import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { revalidatePath } from 'next/cache';

type Status = 'obecny' | 'nieobecny' | 'spozniony' | 'usprawiedliwiony';

const VALID_STATUSES: readonly Status[] = [
  'obecny',
  'nieobecny',
  'spozniony',
  'usprawiedliwiony',
] as const;

/**
 * Zapisuje obecność JEDNEGO zawodnika.
 * Wywoływane natychmiast po tapnięciu — bez czekania na "Zapisz wszystko".
 * Idempotentne: można wywołać wielokrotnie dla tego samego (trening, zawodnik).
 */
export async function zapiszJednaObecnosc(
  treningId: number,
  zawodnikId: number,
  status: Status,
) {
  if (!Number.isInteger(treningId) || treningId <= 0) {
    throw new Error('Nieprawidłowe ID treningu.');
  }
  if (!Number.isInteger(zawodnikId) || zawodnikId <= 0) {
    throw new Error('Nieprawidłowe ID zawodnika.');
  }
  if (!VALID_STATUSES.includes(status)) {
    throw new Error('Nieprawidłowy status.');
  }

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) throw new Error('Brak aktywnej drużyny.');

  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    await enforceRateLimit(`user:${user.id}`, 'zapiszObecnosc', 200, 3600);
  }

  const { error } = await supabase.rpc('zapisz_obecnosc', {
    trening_id_param: treningId,
    statusy_param: [{ zawodnik_id: zawodnikId, status }],
  });

  if (error) {
    console.error('[zapiszJednaObecnosc] RPC error:', error);
    throw new Error('Nie udało się zapisać.');
  }

  revalidatePath(`/kalendarz/${treningId}/obecnosc`);
}

/**
 * Batch — zachowane dla kompatybilności (np. import CSV).
 * W UI obecności nie używane.
 */
export async function zapiszObecnosc(treningId: number, formData: FormData) {
  if (!Number.isInteger(treningId) || treningId <= 0) {
    throw new Error('Nieprawidłowe ID treningu.');
  }

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) throw new Error('Brak aktywnej drużyny.');

  const { data: { user } } = await supabase.auth.getUser();
  if (user) await enforceRateLimit(`user:${user.id}`, 'zapiszObecnosc', 200, 3600);

  const updates: { zawodnik_id: number; status: string }[] = [];

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('status_')) continue;
    const zawodnikId = Number(key.slice('status_'.length));
    if (
      Number.isInteger(zawodnikId) &&
      zawodnikId > 0 &&
      typeof value === 'string' &&
      VALID_STATUSES.includes(value as Status)
    ) {
      updates.push({ zawodnik_id: zawodnikId, status: value });
    }
  }

  if (updates.length > 0) {
    const { error } = await supabase.rpc('zapisz_obecnosc', {
      trening_id_param: treningId,
      statusy_param: updates,
    });
    if (error) {
      console.error('[zapiszObecnosc] RPC error:', error);
      throw new Error('Nie udało się zapisać obecności.');
    }
  }

  revalidatePath('/kalendarz');
  revalidatePath(`/kalendarz/${treningId}/obecnosc`);
  revalidatePath('/dashboard');
  revalidatePath('/statystyki');
}

// ═══════════════════════════════════════════════════════════════
// F3 — rozpatrywanie zgłoszeń nieobecności przez kadrę.
//
// RLS `absence_reports_update_coach` dopuszcza UPDATE dla trenera drużyny
// zawodnika; tutaj dodatkowo pilnujemy aktywnej drużyny i zapisujemy
// `rozpatrzyl_id` / `rozpatrzono_at`, czego RLS nie wypełnia samo.
// ═══════════════════════════════════════════════════════════════

export type DecyzjaNieobecnosci = 'zaakceptowane' | 'odrzucone';

export type DecyzjaState = { error?: string; ok?: string } | null;

export async function rozpatrzNieobecnosc(
  _poprzedni: DecyzjaState,
  formData: FormData,
): Promise<DecyzjaState> {
  const userId = await getAuthUserId();
  if (!userId) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };

  const id = String(formData.get('id') ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: 'Nieprawidłowe zgłoszenie.' };

  const decyzja = formData.get('decyzja');
  if (decyzja !== 'zaakceptowane' && decyzja !== 'odrzucone') {
    return { error: 'Wybierz decyzję: akceptacja albo odrzucenie.' };
  }

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const supabase = await createClient();

  const { data: zgloszenie, error: selectError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select('id, trening_id, status, zawodnicy!inner(druzyna_id)')
    .eq('id', id)
    .maybeSingle();

  if (selectError || !zgloszenie) {
    console.error('[rozpatrzNieobecnosc] select error:', selectError);
    return { error: 'Nie znaleziono zgłoszenia.' };
  }

  const powiazanie = zgloszenie as unknown as {
    trening_id: number | null;
    status: string;
    zawodnicy: { druzyna_id: string } | null;
  };
  if (powiazanie.zawodnicy?.druzyna_id !== druzynaId) {
    return { error: 'Zgłoszenie dotyczy innej drużyny.' };
  }
  if (powiazanie.status === decyzja) {
    return { ok: 'Status był już ustawiony — nic nie zmieniono.' };
  }

  try {
    await enforceRateLimit(`user:${userId}`, 'rozpatrzNieobecnosc', 120, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { error: updateError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .update({
      status: decyzja,
      rozpatrzyl_id: userId,
      rozpatrzono_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (updateError) {
    console.error('[rozpatrzNieobecnosc] update error:', updateError);
    return { error: `Nie udało się zapisać decyzji: ${updateError.message}` };
  }

  if (powiazanie.trening_id) {
    revalidatePath(`/kalendarz/${powiazanie.trening_id}/obecnosc`);
  }
  revalidatePath('/kalendarz');
  revalidatePath('/dashboard');

  return {
    ok: decyzja === 'zaakceptowane' ? 'Nieobecność zaakceptowana.' : 'Nieobecność odrzucona.',
  };
}
