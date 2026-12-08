'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { enforceRateLimit } from '@/lib/rate-limit';
import { okresWolnySchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { revalidateKalendarz } from '@/lib/action-result';

export type OkresWolnyState = {
  error?: string;
  ok?: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Dodanie okresu wolnego od treningów (np. „Wakacje 2026”).
 *
 * Zakres może być długi (całe wakacje), ale ograniczamy go do roku — dłuższy
 * wpis to zwykle pomyłka w dacie i blokowałby kalendarz na zawsze.
 */
export async function dodajOkresWolny(
  _poprzedni: OkresWolnyState,
  formData: FormData,
): Promise<OkresWolnyState> {
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const parsed = okresWolnySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nazwa, od, do_dnia: doDnia } = parsed.data;
  const dni = Math.round(
    (new Date(`${doDnia}T00:00:00`).getTime() - new Date(`${od}T00:00:00`).getTime()) / 86_400_000,
  );
  if (dni > 366) return { error: 'Okres może trwać maksymalnie rok.' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    try {
      await enforceRateLimit(`user:${user.id}`, 'dodajOkresWolny', 40, 3600);
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Za dużo operacji.' };
    }
  }

  const { error } = await supabase
    .from('okresy_wolne')
    .insert({ druzyna_id: druzynaId, nazwa, od, do_dnia: doDnia });

  if (error) return { error: getErrorMessage(error) };

  revalidateKalendarz();
  return { ok: true };
}

/** Usunięcie okresu wolnego — trener odwołuje wakacje albo poprawia literówkę. */
export async function usunOkresWolny(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) return;

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from('okresy_wolne')
    .delete()
    .eq('id', id)
    .eq('druzyna_id', druzynaId);

  if (error) throw new Error(getErrorMessage(error));

  // `revalidatePath` zamiast `revalidateKalendarz`: usuwanie nie zmienia
  // statystyk, więc nie ma po co czyścić pozostałych ekranów.
  revalidatePath('/kalendarz');
}
