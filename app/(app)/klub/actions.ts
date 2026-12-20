'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { getKontekstKlubu } from '@/lib/klub-serwer';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { czyKontoDemo, KOMUNIKAT_DEMO_ZMIANA } from '@/lib/demo-guard';
import { okresWolnySchema } from '@/lib/schemas';

export type HerbState = { error?: string; ok?: boolean; druzyny?: number } | null;
export type OkresKlubuState = { error?: string; ok?: boolean; druzyny?: number } | null;
export type PrzekazanieState = { error?: string; ok?: boolean };

const uuidSchema = z.string().uuid();
const ALLOWED_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const ROZSZERZENIE_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_DRUZYN_W_AKCJI = 50;

function wybraneDruzyny(
  formData: FormData,
  dostepneIds: ReadonlySet<string>,
): string[] {
  const wybrane = formData
    .getAll('druzyny')
    .filter((wartosc): wartosc is string => typeof wartosc === 'string')
    .filter((id) => uuidSchema.safeParse(id).success && dostepneIds.has(id));
  return [...new Set(wybrane)].slice(0, MAX_DRUZYN_W_AKCJI);
}

async function zapiszAudyt(
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, Json>,
) {
  try {
    const supabase = await createClient();
    await supabase.rpc('log_audit', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_details: details,
    });
  } catch (blad) {
    // Dziennik zmian nie może blokować operacji, która się już udała.
    console.error('[klub] log_audit:', blad);
  }
}

/**
 * Wspólny herb klubu: jeden plik trafia do każdej zaznaczonej drużyny
 * zarządzanej przez kierownika.
 *
 * Nie tworzymy osobnej tabeli `kluby` ani wspólnego folderu w Storage —
 * plik ląduje w istniejącym buckecie `club-logos` pod folderem każdej drużyny
 * (`{druzyna_id}/logo.{ext}`), więc polityki Storage i `druzyny.logo_url`
 * działają bez zmian, a każda drużyna dostaje ten sam adres herbu.
 */
export async function ustawWspolnyHerb(
  _poprzedni: HerbState,
  formData: FormData,
): Promise<HerbState> {
  const { user, zarzadzane } = await getKontekstKlubu();
  if (!user) return { error: 'Musisz być zalogowany.' };
  if (zarzadzane.length === 0) return { error: 'Brak uprawnień kierownika klubu.' };
  if (czyKontoDemo(user)) return { error: KOMUNIKAT_DEMO_ZMIANA };

  try {
    await enforceRateLimit(`user:${user.id}`, 'wspolnyHerbKlubu', 10, 3600);
  } catch (err) {
    return { error: getErrorMessage(err) };
  }

  const dostepne = new Set(zarzadzane.map((druzyna) => druzyna.id));
  const cel = wybraneDruzyny(formData, dostepne);
  if (cel.length === 0) return { error: 'Wybierz przynajmniej jedną drużynę.' };

  const plik = formData.get('logo');
  if (!(plik instanceof File) || plik.size === 0) return { error: 'Nie wybrano pliku.' };
  if (plik.size > 2 * 1024 * 1024) {
    return { error: 'Plik jest za duży (maksymalnie 2 MB).' };
  }
  if (!ALLOWED_MIMES.includes(plik.type as (typeof ALLOWED_MIMES)[number])) {
    return { error: 'Dozwolone formaty: PNG, JPG, WEBP.' };
  }

  const ext = ROZSZERZENIE_MIME[plik.type] ?? 'png';
  const supabase = await createClient();
  const bledy: string[] = [];

  for (const druzynaId of cel) {
    const sciezka = `${druzynaId}/logo.${ext}`;
    try {
      const { data: istniejace } = await supabase.storage.from('club-logos').list(druzynaId);
      if (istniejace && istniejace.length > 0) {
        await supabase.storage
          .from('club-logos')
          .remove(istniejace.map((f) => `${druzynaId}/${f.name}`));
      }
    } catch (err) {
      console.error('[klub] czyszczenie starego logo:', err);
    }

    const { error: uploadError } = await supabase.storage
      .from('club-logos')
      .upload(sciezka, plik, { upsert: true, contentType: plik.type });
    if (uploadError) {
      bledy.push(getErrorMessage(uploadError));
      continue;
    }

    const { data: publicUrlData } = supabase.storage.from('club-logos').getPublicUrl(sciezka);
    const finalUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`;
    const { error: dbError } = await supabase
      .from('druzyny')
      .update({ logo_url: finalUrl })
      .eq('id', druzynaId);
    if (dbError) {
      bledy.push(getErrorMessage(dbError));
      continue;
    }
  }

  if (bledy.length === cel.length) {
    return { error: bledy[0] ?? 'Nie udało się zapisać herbu.' };
  }

  await zapiszAudyt('update_club_logo', 'druzyna', cel[0], {
    druzyna_id: cel[0],
    druzyny: cel.join(','),
    liczba_druzyn: cel.length,
  });

  revalidatePath('/', 'layout');
  revalidatePath('/klub');
  revalidatePath('/druzyny');

  if (bledy.length > 0) {
    return {
      error: `Herb zapisano częściowo (${cel.length - bledy.length} z ${cel.length} drużyn).`,
    };
  }
  return { ok: true, druzyny: cel.length };
}

/**
 * Wspólny okres wolny dla zaznaczonych drużyn klubu — wstawia wiersze do
 * istniejącej tabeli `okresy_wolne` (jedna przerwa = jeden wiersz na drużynę).
 * Walidacja jak przy pojedynczej przerwie trenera: nazwa 2–80 znaków,
 * `do_dnia >= od`, maksymalnie 366 dni.
 */
export async function dodajOkresKlubu(
  _poprzedni: OkresKlubuState,
  formData: FormData,
): Promise<OkresKlubuState> {
  const { user, zarzadzane } = await getKontekstKlubu();
  if (!user) return { error: 'Musisz być zalogowany.' };
  if (zarzadzane.length === 0) return { error: 'Brak uprawnień kierownika klubu.' };
  if (czyKontoDemo(user)) return { error: KOMUNIKAT_DEMO_ZMIANA };

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }
  const parsed = okresWolnySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nazwa, od, do_dnia: doDnia } = parsed.data;
  const dni = Math.round(
    (new Date(`${doDnia}T00:00:00`).getTime() - new Date(`${od}T00:00:00`).getTime()) /
      86_400_000,
  );
  if (dni > 366) return { error: 'Okres może trwać maksymalnie rok.' };

  const dostepne = new Set(zarzadzane.map((druzyna) => druzyna.id));
  const cel = wybraneDruzyny(formData, dostepne);
  if (cel.length === 0) return { error: 'Wybierz przynajmniej jedną drużynę.' };

  try {
    await enforceRateLimit(`user:${user.id}`, 'dodajOkresKlubu', 30, 3600);
  } catch (err) {
    return { error: getErrorMessage(err) };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('okresy_wolne')
    .insert(cel.map((druzynaId) => ({ druzyna_id: druzynaId, nazwa, od, do_dnia: doDnia })));
  if (error) return { error: getErrorMessage(error) };

  await zapiszAudyt('create_okres_wolny', 'okres_wolny', cel[0], {
    druzyna_id: cel[0],
    nazwa,
    od,
    do_dnia: doDnia,
    liczba_druzyn: cel.length,
  });

  revalidatePath('/', 'layout');
  revalidatePath('/kalendarz');
  revalidatePath('/klub');
  return { ok: true, druzyny: cel.length };
}

/**
 * Przekazanie roli Właściciela drużyny wybranemu kierownikowi.
 *
 * Cała operacja (walidacja, zmiana `druzyny.user_id`, przepisanie sztabu,
 * wpis w `audit_log`) dzieje się w jednej transakcji funkcji RPC
 * `transfer_team_ownership` — tutaj tylko wołamy RPC i odświeżamy widoki.
 */
export async function przekazWlasnosc(
  druzynaId: string,
  newOwnerId: string,
): Promise<PrzekazanieState> {
  if (!uuidSchema.safeParse(druzynaId).success || !uuidSchema.safeParse(newOwnerId).success) {
    return { error: 'Nieprawidłowe dane przekazania.' };
  }

  const { user, zarzadzane } = await getKontekstKlubu();
  if (!user) return { error: 'Musisz być zalogowany.' };
  if (!zarzadzane.some((druzyna) => druzyna.id === druzynaId)) {
    return { error: 'Brak uprawnień do tej drużyny.' };
  }
  if (czyKontoDemo(user)) return { error: KOMUNIKAT_DEMO_ZMIANA };

  try {
    await enforceRateLimit(`user:${user.id}`, 'przekazWlasnosc', 10, 3600);
  } catch (err) {
    return { error: getErrorMessage(err) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('transfer_team_ownership', {
    p_druzyna_id: druzynaId,
    p_new_owner_id: newOwnerId,
  });
  if (error) return { error: getErrorMessage(error) };

  revalidatePath('/', 'layout');
  revalidatePath('/klub');
  revalidatePath('/druzyny');
  return { ok: true };
}
