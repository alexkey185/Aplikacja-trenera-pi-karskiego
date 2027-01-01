'use server';

import { after } from 'next/server';
import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { requireTeamRole } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { getDruzyny } from '@/lib/druzyny';
import { dodajOgloszenieSchema } from '@/lib/schemas';
import { wygasaZaDni, type ZasiegOgloszenia } from '@/lib/ogloszenia';
import { URL_PANELU_RODZICA } from '@/lib/powiadomienia-tresci';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import { wyslijPush } from '@/lib/push';

export type WynikOgloszenia = { ok: true; message: string; id?: string } | { error: string };

/**
 * Nowe ogłoszenie drużyny (kadra: `admin` / `trener`).
 *
 * Zapisuje treść (1–280 znaków), opcjonalny termin ważności i — gdy trener
 * zostawił zaznaczone „Wyślij push” — po odpowiedzi wysyła powiadomienie do
 * rodziców drużyny poza autorem. Tag `ogloszenie-{id}` sprawia, że kolejne
 * ogłoszenie zastępuje poprzednie w pasku powiadomień.
 *
 * Zasięg `wszystkie` (kierownik z kilkoma drużynami): tabela `ogloszenia` ma
 * jeden wiersz na drużynę, więc fan-out robimy tutaj — po jednym wpisie dla
 * każdej drużyny, w której użytkownik jest kadrą. Jeden push na rodzica
 * (suma zbiorów odbiorców), żeby rodzic z dziećmi w dwóch drużynach nie dostał
 * dwóch powiadomień o tej samej treści.
 */
export async function dodajOgloszenie(wejscie: {
  druzynaId: string;
  tresc: string;
  dniWaznosci?: number | null;
  wyslijPush?: boolean;
  zasieg?: ZasiegOgloszenia;
}): Promise<WynikOgloszenia> {
  const parsed = dodajOgloszenieSchema.safeParse(wejscie);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { druzynaId, tresc, dniWaznosci, wyslijPush: czyWyslacPush, zasieg } = parsed.data;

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

  // Zasięg „wszystkie moje drużyny” liczymy z listy drużyn kadry — RLS na
  // `ogloszenia` i tak odrzuci insert do drużyny bez roli, a cała paczka leci
  // jednym `insert`, więc nie zostaje połowiczny zapis.
  let druzynyDoZapisu: string[] = [druzynaId];
  if (zasieg === 'wszystkie') {
    const kadra = (await getDruzyny())
      .filter((druzyna) => druzyna.rola === 'admin' || druzyna.rola === 'trener')
      .map((druzyna) => druzyna.id);
    if (kadra.length > 1) druzynyDoZapisu = kadra;
  }

  const wygasaAt = wygasaZaDni(dniWaznosci);
  const { data, error } = await supabase
    .from('ogloszenia')
    .insert(
      druzynyDoZapisu.map((druzyna) => ({
        druzyna_id: druzyna,
        autor_id: user.id,
        tresc,
        wygasa_at: wygasaAt,
      })),
    )
    .select('id');

  if (error) {
    console.error('[dodajOgloszenie] zapis:', error.message);
    return { error: getErrorMessage(error) };
  }

  const id = data?.[0]?.id ?? null;
  if (czyWyslacPush !== false && id) {
    after(async () => {
      const odbiorcy = new Set<string>();
      for (const druzyna of druzynyDoZapisu) {
        const rodzice = await rodziceDruzyny(druzyna, user.id);
        for (const rodzic of rodzice) odbiorcy.add(rodzic);
      }
      if (odbiorcy.size === 0) return;
      await wyslijPush([...odbiorcy], {
        title: 'Ogłoszenie od trenera',
        body: tresc.length > 140 ? `${tresc.slice(0, 137)}…` : tresc,
        url: URL_PANELU_RODZICA,
        tag: `ogloszenie-${id}`,
      });
    });
  }

  revalidatePath('/rodzic');
  revalidatePath('/dashboard');
  return {
    ok: true,
    message:
      druzynyDoZapisu.length > 1
        ? `Ogłoszenie opublikowane we wszystkich Twoich drużynach (${druzynyDoZapisu.length}).`
        : 'Ogłoszenie opublikowane.',
    ...(id ? { id } : {}),
  };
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
