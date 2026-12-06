'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { powiadomOpiekunowODecyzji } from '@/lib/powiadomienia-wysylka';

/**
 * Rozpatrywanie zgłoszeń nieobecności przez kadrę (F3).
 *
 * RLS `absence_reports_update_coach` dopuszcza UPDATE dla trenera drużyny
 * zawodnika; tutaj dodatkowo pilnujemy aktywnej drużyny i zapisujemy
 * `rozpatrzyl_id` / `rozpatrzono_at`, czego RLS nie wypełnia samo.
 *
 * Po decyzji rodzic dostaje powiadomienie (push + e-mail) — best effort,
 * nigdy nie blokuje zapisu.
 */

export type DecyzjaNieobecnosci = 'zaakceptowane' | 'odrzucone';

/** `cofnij` przywraca zgłoszenie do stanu „oczekuje na decyzję”. */
export type DecyzjaFormularza = DecyzjaNieobecnosci | 'cofnij';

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
  if (decyzja !== 'zaakceptowane' && decyzja !== 'odrzucone' && decyzja !== 'cofnij') {
    return { error: 'Wybierz decyzję: akceptacja, odrzucenie albo cofnięcie.' };
  }

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const supabase = await createClient();

  const { data: zgloszenie, error: selectError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select(
      'id, zawodnik_id, trening_id, status, data_od, data_do, powod, ' +
        'zawodnicy!inner(druzyna_id, imie, nazwisko)',
    )
    .eq('id', id)
    .maybeSingle();

  if (selectError || !zgloszenie) {
    console.error('[rozpatrzNieobecnosc] select error:', selectError);
    return { error: 'Nie znaleziono zgłoszenia.' };
  }

  const powiazanie = zgloszenie as unknown as {
    zawodnik_id: number;
    trening_id: number | null;
    status: string;
    data_od: string;
    data_do: string;
    powod: string;
    zawodnicy: { druzyna_id: string; imie: string; nazwisko: string } | null;
  };
  if (powiazanie.zawodnicy?.druzyna_id !== druzynaId) {
    return { error: 'Zgłoszenie dotyczy innej drużyny.' };
  }
  if (powiazanie.status === decyzja) {
    return { ok: 'Status był już ustawiony — nic nie zmieniono.' };
  }
  if (decyzja === 'cofnij' && powiazanie.status === 'zgloszone') {
    return { ok: 'Zgłoszenie i tak czeka na decyzję — nic nie zmieniono.' };
  }

  try {
    await enforceRateLimit(`user:${userId}`, 'rozpatrzNieobecnosc', 120, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const cofniecie = decyzja === 'cofnij';

  const { error: updateError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .update(
      cofniecie
        ? { status: 'zgloszone', rozpatrzyl_id: null, rozpatrzono_at: null }
        : {
            status: decyzja,
            rozpatrzyl_id: userId,
            rozpatrzono_at: new Date().toISOString(),
          },
    )
    .eq('id', id);

  if (updateError) {
    console.error('[rozpatrzNieobecnosc] update error:', updateError);
    return { error: `Nie udało się zapisać decyzji: ${updateError.message}` };
  }

  // Akceptacja = obecność usprawiedliwiona. Nie nadpisujemy 'obecny'/'spozniony',
  // bo to znaczy, że zawodnik jednak był na zajęciach.
  // Cofnięcie decyzji przywraca 'nieobecny', ale tylko wtedy, gdy wpis nadal
  // jest 'usprawiedliwiony' — stanu ustawionego później przez trenera nie ruszamy.
  if (powiazanie.trening_id) {
    try {
      const { data: wpis } = await supabase
        .from('obecnosc')
        .select('status')
        .eq('trening_id', powiazanie.trening_id)
        .eq('zawodnik_id', powiazanie.zawodnik_id)
        .maybeSingle();

      const nowyStatus =
        decyzja === 'zaakceptowane' && (!wpis || wpis.status === 'nieobecny')
          ? 'usprawiedliwiony'
          : cofniecie && wpis?.status === 'usprawiedliwiony'
            ? 'nieobecny'
            : null;

      if (nowyStatus) {
        const { error: rpcError } = await supabase.rpc('zapisz_obecnosc', {
          trening_id_param: powiazanie.trening_id,
          statusy_param: [{ zawodnik_id: powiazanie.zawodnik_id, status: nowyStatus }],
        });
        if (rpcError) {
          console.error('[rozpatrzNieobecnosc] zapisz_obecnosc error:', rpcError);
        }
      }
    } catch (err) {
      // Decyzja jest już zapisana — brak wpisu obecności nie może jej cofnąć.
      console.error('[rozpatrzNieobecnosc] auto-usprawiedliwienie:', err);
    }
  }

  // Powiadomienie do opiekunów tylko przy realnej decyzji — cofnięcie to
  // wewnętrzna korekta trenera, nie informacja dla rodzica.
  if (!cofniecie) {
    const statusDecyzji: DecyzjaNieobecnosci =
      decyzja === 'zaakceptowane' ? 'zaakceptowane' : 'odrzucone';
    const zawodnik = powiazanie.zawodnicy
      ? `${powiazanie.zawodnicy.imie} ${powiazanie.zawodnicy.nazwisko}`
      : `Zawodnik #${powiazanie.zawodnik_id}`;

    await powiadomOpiekunowODecyzji({
      zawodnikId: powiazanie.zawodnik_id,
      zawodnik,
      status: statusDecyzji,
      dataOd: powiazanie.data_od,
      dataDo: powiazanie.data_do,
      powod: powiazanie.powod,
    });
  }

  if (powiazanie.trening_id) {
    revalidatePath(`/kalendarz/${powiazanie.trening_id}/obecnosc`);
  }
  revalidatePath('/dashboard');
  revalidatePath('/kalendarz');
  revalidatePath('/rodzic');

  if (cofniecie) {
    return { ok: 'Decyzja cofnięta — zgłoszenie znów czeka na rozpatrzenie.' };
  }

  return {
    ok:
      decyzja === 'zaakceptowane'
        ? 'Zaakceptowano — zawodnik oznaczony jako usprawiedliwiony.'
        : 'Nieobecność odrzucona.',
  };
}
