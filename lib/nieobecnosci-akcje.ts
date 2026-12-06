'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';

/**
 * Rozpatrywanie zgłoszeń nieobecności przez kadrę (F3).
 *
 * RLS `absence_reports_update_coach` dopuszcza UPDATE dla trenera drużyny
 * zawodnika; tutaj dodatkowo pilnujemy aktywnej drużyny i zapisujemy
 * `rozpatrzyl_id` / `rozpatrzono_at`, czego RLS nie wypełnia samo.
 */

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
  revalidatePath('/dashboard');
  revalidatePath('/kalendarz');

  return {
    ok: decyzja === 'zaakceptowane' ? 'Nieobecność zaakceptowana.' : 'Nieobecność odrzucona.',
  };
}
