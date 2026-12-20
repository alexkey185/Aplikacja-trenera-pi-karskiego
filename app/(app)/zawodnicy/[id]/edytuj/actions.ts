'use server';

import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { dodajZawodnikaSchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type { FormState } from '@/lib/action-result';

export async function aktualizujZawodnika(
  id: number,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const supabase = await createClient();

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const result = dodajZawodnikaSchema.safeParse(raw);
  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    result.error.issues.forEach((issue) => {
      const key = String(issue.path[0]);
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    });
    return { fieldErrors };
  }

  const { imie, nazwisko, rocznik, pozycja, numer, kontakt_rodzica, notatki } = result.data;

  const { error } = await supabase
    .from('zawodnicy')
    .update({
      imie,
      nazwisko,
      rocznik: rocznik ?? null,
      pozycja: pozycja ?? null,
      numer: numer ?? null,
      kontakt_rodzica: kontakt_rodzica ?? null,
      notatki: notatki ?? null,
    })
    .eq('id', id)
    .eq('druzyna_id', druzynaId);

  if (error) return { error: getErrorMessage(error) };

  revalidatePath('/', 'layout');
  revalidatePath('/kadra');
  revalidatePath(`/zawodnicy/${id}`);
  redirect(`/zawodnicy/${id}?toast=zawodnik_zapisany`);
}

export async function usunZawodnika(formData: FormData) {
  const idStr = formData.get('id') as string;
  const id = parseInt(idStr, 10);

  if (!id || isNaN(id)) throw new Error('Nieprawidłowe ID zawodnika.');

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) throw new Error('Brak aktywnej drużyny.');

  const supabase = await createClient();

  const { data: zawodnik, error: errFetch } = await supabase
    .from('zawodnicy')
    .select('id, imie, nazwisko')
    .eq('id', id)
    .eq('druzyna_id', druzynaId)
    .single();

  if (errFetch || !zawodnik) throw new Error('Nie znaleziono zawodnika w aktywnej drużynie.');

  const { error, count } = await supabase
    .from('zawodnicy')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('druzyna_id', druzynaId);

  if (error) throw new Error(getErrorMessage(error));
  if (!count || count === 0) throw new Error('Nie usunięto żadnego wiersza.');

  // Dziennik zmian klubu (`/klub?tab=dziennik`): filtr po drużynie czyta
  // `details.druzyna_id`, więc musi być w każdym wpisie. Best effort — wpis
  // audytu nie może przewrócić akcji, która już usunęła zawodnika.
  try {
    await supabase.rpc('log_audit', {
      p_action: 'delete_zawodnik',
      p_entity_type: 'zawodnik',
      p_entity_id: String(id),
      p_details: {
        druzyna_id: druzynaId,
        imie: zawodnik.imie,
        nazwisko: zawodnik.nazwisko,
      },
    });
  } catch (auditErr) {
    console.error('Audit log failed:', auditErr);
  }

  revalidatePath('/', 'layout');
  revalidatePath('/kadra');
  revalidatePath('/kalendarz');
  revalidatePath('/statystyki');
  redirect('/kadra?toast=zawodnik_usuniety');
}