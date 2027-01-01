'use server';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { dodajOgloszenieSchema } from '@/lib/schemas';
import { wygasaZaDni } from '@/lib/ogloszenia';
import { URL_PANELU_RODZICA } from '@/lib/powiadomienia-tresci';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import { wyslijPush } from '@/lib/push';

export type WynikOgloszenia = { ok: true; message: string } | { error: string };

/**
 * Nowe ogłoszenie drużyny (kadra: `admin` / `trener`).
 *
 * Zapisuje treść (1–280 znaków), opcjonalny termin ważności i — gdy trener
 * zostawił zaznaczone „Wyślij push” — po odpowiedzi wysyła powiadomienie do
 * rodziców drużyny poza autorem. Tag `ogloszenie-{id}` sprawia, że kolejne
 * ogłoszenie zastępuje poprzednie w pasku powiadomień.
 */
export async function dodajOgloszenie(wejscie: {
  druzynaId: string;
  tresc: string;
  dniWaznosci?: number | null;
  wyslijPush?: boolean;
}): Promise<WynikOgloszenia> {
  const parsed = dodajOgloszenieSchema.safeParse(wejscie);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { druzynaId, tresc, dniWaznosci, wyslijPush: czyWyslacPush } = parsed.data;

  // Rola sprawdzana wspólnym strażnikiem — RLS i tak nie wpuści obcego trenera,
  // ale jawny komunikat jest czytelniejszy niż „nie znaleziono drużyny”.
  await requireTeamRole(druzynaId, ['admin', 'trener']);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Musisz być zalogowany.' };

  try {
    await enforceRateLimit(`user:${user.id}`, 'dodajOgloszenie', 30, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { data, error } = await supabase
    .from('ogloszenia')
    .insert({
      druzyna_id: druzynaId,
      autor_id: user.id,
      tresc,
      wygasa_at: wygasaZaDni(dniWaznosci),
    })
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('[dodajOgloszenie] zapis:', error.message);
    return { error: getErrorMessage(error) };
  }

  const id = data?.id ?? null;
  if (czyWyslacPush !== false && id) {
    after(async () => {
      const odbiorcy = await rodziceDruzyny(druzynaId, user.id);
      if (odbiorcy.length === 0) return;
      await wyslijPush(odbiorcy, {
        title: 'Ogłoszenie od trenera',
        body: tresc.length > 140 ? `${tresc.slice(0, 137)}…` : tresc,
        url: URL_PANELU_RODZICA,
        tag: `ogloszenie-${id}`,
      });
    });
  }

  revalidatePath('/rodzic');
  revalidatePath('/dashboard');
  return { ok: true, message: 'Ogłoszenie opublikowane.' };
}

/**
 * Usunięcie ogłoszenia — tylko kadra drużyny, do której należy (RLS dopina
 * resztę). Rodzic nie ma tu żadnego wejścia.
 */
export async function usunOgloszenie(id: string): Promise<WynikOgloszenia> {
  if (typeof id !== 'string' || id.length < 8) return { error: 'Nieprawidłowe ogłoszenie.' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Musisz być zalogowany.' };

  const { data: ogloszenie, error: odczytError } = await supabase
    .from('ogloszenia')
    .select('id, druzyna_id')
    .eq('id', id)
    .maybeSingle();

  if (odczytError) return { error: getErrorMessage(odczytError) };
  if (!ogloszenie) return { error: 'Nie znaleziono ogłoszenia.' };

  await requireTeamRole(ogloszenie.druzyna_id, ['admin', 'trener']);

  const { error } = await supabase.from('ogloszenia').delete().eq('id', id);
  if (error) {
    console.error('[usunOgloszenie] usuwanie:', error.message);
    return { error: getErrorMessage(error) };
  }

  revalidatePath('/rodzic');
  revalidatePath('/dashboard');
  return { ok: true, message: 'Ogłoszenie usunięte.' };
}
