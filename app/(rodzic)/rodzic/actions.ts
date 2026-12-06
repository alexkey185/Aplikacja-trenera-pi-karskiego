'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { isEventStartPassed } from '@/lib/dates';
import { POWODY_VALUES, type PowodNieobecnosci } from '@/lib/nieobecnosci';
import { powiadomKadreOZgloszeniu } from '@/lib/powiadomienia-wysylka';

// ═══════════════════════════════════════════════════════════════
// F3 — zgłoszenia nieobecności po stronie rodzica.
//
// Reguły (lustrzane do RLS z 20261206120000_parent_module.sql):
//  • zgłasza wyłącznie opiekun zawodnika (RLS + jawna weryfikacja),
//  • status startowy zawsze 'zgloszone', rozpatrzyl_id pusty,
//  • termin: najpóźniej do godziny rozpoczęcia zajęć,
//  • duplikat dla tego samego wydarzenia jest blokowany.
// ═══════════════════════════════════════════════════════════════

export type NieobecnoscState = { error?: string; ok?: string } | null;

const MAX_KOMENTARZ = 500;

function tekstWartosci(formData: FormData, klucz: string): string {
  const wartosc = formData.get(klucz);
  return typeof wartosc === 'string' ? wartosc.trim() : '';
}

function idWartosci(formData: FormData, klucz: string): number | null {
  const liczba = Number(tekstWartosci(formData, klucz));
  return Number.isInteger(liczba) && liczba > 0 ? liczba : null;
}

export async function zglosNieobecnosc(
  _poprzedni: NieobecnoscState,
  formData: FormData,
): Promise<NieobecnoscState> {
  const userId = await getAuthUserId();
  if (!userId) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };

  const zawodnikId = idWartosci(formData, 'zawodnikId');
  const treningId = idWartosci(formData, 'treningId');
  if (!zawodnikId) return { error: 'Nieprawidłowy zawodnik.' };
  if (!treningId) return { error: 'Nieprawidłowe wydarzenie.' };

  const powod = tekstWartosci(formData, 'powod') as PowodNieobecnosci;
  if (!POWODY_VALUES.includes(powod)) return { error: 'Wybierz powód nieobecności.' };

  const komentarzRaw = tekstWartosci(formData, 'komentarz');
  if (komentarzRaw.length > MAX_KOMENTARZ) {
    return { error: `Komentarz może mieć maksymalnie ${MAX_KOMENTARZ} znaków.` };
  }
  const komentarz = komentarzRaw === '' ? null : komentarzRaw;

  const supabase = await createClient();

  // Dostęp: wyłącznie własne dziecko (RLS i tak by to odfiltrowało,
  // ale chcemy czytelny komunikat zamiast pustego wyniku).
  const { data: opieka, error: opiekaError } = await supabase
    .from('zawodnik_opiekunowie')
    .select('zawodnik_id')
    .eq('user_id', userId)
    .eq('zawodnik_id', zawodnikId)
    .maybeSingle();

  if (opiekaError) {
    console.error('[zglosNieobecnosc] opieka error:', opiekaError);
    return { error: 'Nie udało się zweryfikować powiązania z dzieckiem.' };
  }
  if (!opieka) return { error: 'Brak dostępu do tego zawodnika.' };

  const { data: zawodnik, error: zawodnikError } = await supabase
    .from('zawodnicy')
    .select('id, druzyna_id, imie, nazwisko')
    .eq('id', zawodnikId)
    .maybeSingle();

  if (zawodnikError || !zawodnik) {
    console.error('[zglosNieobecnosc] zawodnik error:', zawodnikError);
    return { error: 'Nie udało się pobrać danych zawodnika.' };
  }

  const { data: trening, error: treningError } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, przeciwnik, druzyna_id')
    .eq('id', treningId)
    .maybeSingle();

  if (treningError || !trening) {
    console.error('[zglosNieobecnosc] trening error:', treningError);
    return { error: 'Nie znaleziono wydarzenia.' };
  }
  if (trening.druzyna_id !== zawodnik.druzyna_id) {
    return { error: 'Wydarzenie nie dotyczy drużyny tego zawodnika.' };
  }

  // Termin: do godziny rozpoczęcia zajęć (timezone Europe/Warsaw).
  if (isEventStartPassed(trening.data, trening.godzina)) {
    return { error: 'Zgłoszenie nieobecności możliwe tylko przed rozpoczęciem zajęć.' };
  }

  const { data: istniejace, error: istniejaceError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select('id, status')
    .eq('zawodnik_id', zawodnikId)
    .eq('trening_id', treningId)
    .neq('status', 'odrzucone')
    .limit(1);

  if (istniejaceError) {
    console.error('[zglosNieobecnosc] duplikat error:', istniejaceError);
    return { error: 'Nie udało się sprawdzić istniejących zgłoszeń.' };
  }
  if ((istniejace ?? []).length > 0) {
    return { error: 'Nieobecność na te zajęcia jest już zgłoszona.' };
  }

  await enforceRateLimit(`user:${userId}`, 'zglosNieobecnosc', 40, 3600);

  const { error: insertError } = await supabase.from('zgloszenia_nieobecnosci').insert({
    zawodnik_id: zawodnikId,
    trening_id: treningId,
    zglaszajacy_id: userId,
    data_od: trening.data,
    data_do: trening.data,
    powod,
    komentarz,
    status: 'zgloszone',
  });

  if (insertError) {
    console.error('[zglosNieobecnosc] insert error:', insertError);
    return { error: `Nie udało się zgłosić nieobecności: ${insertError.message}` };
  }

  // Kadra dostaje push od razu — bez tego trener dowiaduje się o zgłoszeniu
  // dopiero przy wejściu w pulpit przed treningiem.
  await powiadomKadreOZgloszeniu({
    druzynaId: zawodnik.druzyna_id,
    zawodnik: `${zawodnik.imie} ${zawodnik.nazwisko}`.trim(),
    powod,
    dataOd: trening.data,
    dataDo: trening.data,
  });

  revalidatePath('/rodzic');
  revalidatePath(`/rodzic/dziecko/${zawodnikId}`);
  revalidatePath('/rodzic/kalendarz');

  return { ok: 'Nieobecność zgłoszona. Trener zobaczy ją przed zajęciami.' };
}

export async function anulujNieobecnosc(
  _poprzedni: NieobecnoscState,
  formData: FormData,
): Promise<NieobecnoscState> {
  const userId = await getAuthUserId();
  if (!userId) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };

  const id = tekstWartosci(formData, 'id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: 'Nieprawidłowe zgłoszenie.' };

  const supabase = await createClient();

  const { data: zgloszenie, error: zgloszenieError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .select('id, zawodnik_id, zglaszajacy_id, status')
    .eq('id', id)
    .maybeSingle();

  if (zgloszenieError || !zgloszenie) {
    console.error('[anulujNieobecnosc] select error:', zgloszenieError);
    return { error: 'Nie znaleziono zgłoszenia.' };
  }
  if (zgloszenie.zglaszajacy_id !== userId) {
    return { error: 'Możesz anulować tylko własne zgłoszenie.' };
  }
  if (zgloszenie.status !== 'zgloszone') {
    return { error: 'Rozpatrzonego zgłoszenia nie można anulować.' };
  }

  try {
    await enforceRateLimit(`user:${userId}`, 'anulujNieobecnosc', 40, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { error: deleteError } = await supabase
    .from('zgloszenia_nieobecnosci')
    .delete()
    .eq('id', id)
    .eq('zglaszajacy_id', userId)
    .eq('status', 'zgloszone');

  if (deleteError) {
    console.error('[anulujNieobecnosc] delete error:', deleteError);
    return { error: `Nie udało się anulować zgłoszenia: ${deleteError.message}` };
  }

  revalidatePath('/rodzic');
  revalidatePath(`/rodzic/dziecko/${zgloszenie.zawodnik_id}`);
  revalidatePath('/rodzic/kalendarz');

  return { ok: 'Zgłoszenie anulowane.' };
}
