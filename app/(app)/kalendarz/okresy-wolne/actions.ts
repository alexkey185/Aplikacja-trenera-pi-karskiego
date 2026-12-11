'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId, getDruzyny } from '@/lib/druzyny';
import { enforceRateLimit } from '@/lib/rate-limit';
import { okresWolnySchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { revalidateKalendarz } from '@/lib/action-result';

export type OkresWolnyState = {
  error?: string;
  /** Ile drużyn dostało przerwę — komunikat sukcesu mówi to wprost. */
  ok?: boolean;
  druzyny?: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Górna granica drużyn w jednym zapisie — tyle samo, ile wierszy na grupę. */
const MAX_DRUZYN = 50;

/**
 * Dodanie okresu wolnego od treningów (np. „Wakacje 2026”).
 *
 * Przerwa może dotyczyć **wszystkich** drużyn trenera albo tylko wybranych —
 * trener zgłaszał, że wakacje wpisane „gdzieś” nie pojawiały się w kalendarzu
 * drugiej drużyny, a nie było jak zaznaczyć, kogo przerwa dotyczy. Pole
 * `zakres` mówi, który tryb wybrano:
 *  • `wszystkie` (domyślnie, także gdy pola brak) — wiersz dla każdej drużyny,
 *  • `wybrane` — wiersz tylko dla drużyn z checkboxów `druzyny`.
 *
 * Baza trzyma `okresy_wolne.druzyna_id NOT NULL`, więc „wszystkie” to kilka
 * wierszy z tą samą nazwą i zakresem; `grupujOkresy` składa je na liście
 * z powrotem w jedną pozycję.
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

  // Lista drużyn z RLS — trener nie może wpisać przerwy drużynie, do której
  // nie ma dostępu, nawet gdy podmieni ID w formularzu.
  const druzyny = await getDruzyny();
  const dostepne = new Set(druzyny.map((druzyna) => druzyna.id));

  const zakres = raw.zakres === 'wybrane' ? 'wybrane' : 'wszystkie';
  let cel: string[];
  if (zakres === 'wybrane') {
    const wybrane = formData
      .getAll('druzyny')
      .filter((wartosc): wartosc is string => typeof wartosc === 'string')
      .filter((id) => UUID.test(id) && dostepne.has(id));
    cel = [...new Set(wybrane)].slice(0, MAX_DRUZYN);
    if (cel.length === 0) return { error: 'Wybierz przynajmniej jedną drużynę.' };
  } else {
    cel = [...dostepne].slice(0, MAX_DRUZYN);
    if (cel.length === 0) return { error: 'Brak drużyn do zapisania przerwy.' };
  }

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

  const { error } = await supabase.from('okresy_wolne').insert(
    cel.map((id) => ({ druzyna_id: id, nazwa, od, do_dnia: doDnia })),
  );

  if (error) return { error: getErrorMessage(error) };

  revalidateKalendarz();
  return { ok: true, druzyny: cel.length };
}

/**
 * Usunięcie okresu wolnego — trener odwołuje wakacje albo poprawia literówkę.
 *
 * Formularz wysyła WSZYSTKIE wiersze grupy (`id` powtórzone), bo przerwa „dla
 * wszystkich drużyn” to kilka rekordów. Kasujemy jednym zapytaniem; RLS i tak
 * ogranicza usuwanie do drużyn, w których trener jest członkiem.
 */
export async function usunOkresWolny(formData: FormData): Promise<void> {
  const ids = [
    ...new Set(
      formData
        .getAll('id')
        .filter((wartosc): wartosc is string => typeof wartosc === 'string')
        .filter((id) => UUID.test(id)),
    ),
  ].slice(0, MAX_DRUZYN);
  if (ids.length === 0) return;

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return;

  const supabase = await createClient();
  const { error } = await supabase.from('okresy_wolne').delete().in('id', ids);

  if (error) throw new Error(getErrorMessage(error));

  // `revalidatePath` zamiast `revalidateKalendarz`: usuwanie nie zmienia
  // statystyk, więc nie ma po co czyścić pozostałych ekranów.
  revalidatePath('/kalendarz');
}
