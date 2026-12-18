'use server';

import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { enforceRateLimit } from '@/lib/rate-limit';
import { czyKontoDemo } from '@/lib/demo-guard';
import {
  klasyfikujUrzadzenie,
  kluczDeduplikacjiZadania,
  zapiszMetrykeDemo,
} from '@/lib/demo-metrics';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { after } from 'next/server';

type Status = 'obecny' | 'nieobecny' | 'spozniony' | 'usprawiedliwiony';

const VALID_STATUSES: readonly Status[] = [
  'obecny',
  'nieobecny',
  'spozniony',
  'usprawiedliwiony',
] as const;

/**
 * Odświeżenie wszystkich ekranów, na których widać frekwencję.
 *
 * Do 2026-12-08 robił to wyłącznie nieużywany w UI batch `zapiszObecnosc`,
 * a tap-to-save (`zapiszJednaObecnosc`) odświeżał tylko listę obecności.
 * Skutek: trener odhaczał zawodników, wracał na pulpit i widział stare
 * plakietki (`✓ 2 │ ✗ 0`) — bo trasa `/dashboard` nie została unieważniona
 * w cache routera, mimo że dane w bazie były już nowe. Rodzic miał to
 * odwrotnie: jego deklaracja odświeża pulpit trenera (`odswiezWidoki`
 * w `app/(rodzic)/rodzic/actions.ts`), więc oba kierunki muszą być symetryczne.
 *
 * Pozycje po kolei:
 *  • `/kalendarz` i `/kalendarz/{id}/obecnosc` — lista obecności i kalendarz,
 *  • `/dashboard` — plakietki frekwencji, kafel „frekwencja miesiąca” i pigułki
 *    deklaracji w „Nadchodzące” (szary stan = kadra minus zgłoszenia),
 *  • `/statystyki` — frekwencja liczona z tych samych wpisów,
 *  • `/rodzic*` — panel opiekuna pokazuje frekwencję dziecka, a tap trenera
 *    ma tam dojść bez ręcznego odświeżania (przy batchu nie znamy zawodnika,
 *    więc `zawodnikId` jest opcjonalny).
 */
function odswiezWidoki(treningId: number, zawodnikId?: number): void {
  revalidatePath('/kalendarz');
  revalidatePath(`/kalendarz/${treningId}/obecnosc`);
  revalidatePath('/dashboard');
  revalidatePath('/statystyki');
  revalidatePath('/rodzic');
  revalidatePath('/rodzic/kalendarz');
  if (zawodnikId) revalidatePath(`/rodzic/dziecko/${zawodnikId}`);
}

/**
 * Zapisuje obecność JEDNEGO zawodnika.
 * Wywoływane natychmiast po tapnięciu — bez czekania na "Zapisz wszystko".
 * Idempotentne: można wywołać wielokrotnie dla tego samego (trening, zawodnik).
 *
 * Odświeża wszystkie widoki frekwencji (nie tylko tę listę) — inaczej pulpit
 * po powrocie z obecności pokazywał stare plakietki, dopóki trener nie
 * odświeżył strony ręcznie.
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

    // Analityka demo (RODO): „czy odwiedzający użył akcji w demo” — liczymy
    // pierwsze odhaczenie obecności w oknie deduplikacji, nie każde tapnięcie.
    // Poza kontem demo ten blok nie robi nic.
    if (czyKontoDemo(user)) {
      const naglowki = await headers();
      after(() =>
        zapiszMetrykeDemo('demo_action_used', klasyfikujUrzadzenie(naglowki.get('user-agent')), {
          kluczDeduplikacji: kluczDeduplikacjiZadania(naglowki),
        }),
      );
    }
  }

  const { error } = await supabase.rpc('zapisz_obecnosc', {
    trening_id_param: treningId,
    statusy_param: [{ zawodnik_id: zawodnikId, status }],
  });

  if (error) {
    console.error('[zapiszJednaObecnosc] RPC error:', error);
    throw new Error('Nie udało się zapisać.');
  }

  odswiezWidoki(treningId, zawodnikId);
}

/**
 * Cofnięcie wpisu trenera — odhaczenie statusu z powrotem do „Nieodnotowano”.
 *
 * Zgłoszenie trenera z pulpitów (grudzień 2026): raz postawiony status nie dało
 * się zdjąć. Tapnięcie w zaznaczony przycisk nic nie robiło, a w bazie zostawał
 * wiersz `obecnosc`, więc pomyłka (nie ten zawodnik, nie ten trening) wymagała
 * wejścia do Supabase i ręcznego kasowania. Teraz tap w aktywny przycisk
 * usuwa wiersz trenera — wiersz wraca do stanu „Nieodnotowano”, a jeśli rodzic
 * zdążył coś zgłosić, znowu widać jego status (ostatni zapis wygrywa).
 *
 * Usuwamy wyłącznie `obecnosc` (wpis trenera). Zgłoszenie rodzica (osobna
 * tabela deklaracji) zostaje nietknięte — trener nie odpowiada za rodzica.
 * Do korekty służy tap w drugi status: trener zapisuje własny, nowszy wpis
 * i wiersz pokazuje jego decyzję.
 */
export async function usunObecnosc(treningId: number, zawodnikId: number) {
  if (!Number.isInteger(treningId) || treningId <= 0) {
    throw new Error('Nieprawidłowe ID treningu.');
  }
  if (!Number.isInteger(zawodnikId) || zawodnikId <= 0) {
    throw new Error('Nieprawidłowe ID zawodnika.');
  }

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) throw new Error('Brak aktywnej drużyny.');

  const { data: { user } } = await supabase.auth.getUser();
  if (user) await enforceRateLimit(`user:${user.id}`, 'usunObecnosc', 200, 3600);

  const { error } = await supabase
    .from('obecnosc')
    .delete()
    .eq('trening_id', treningId)
    .eq('zawodnik_id', zawodnikId);

  if (error) {
    console.error('[usunObecnosc] delete error:', error);
    throw new Error('Nie udało się cofnąć wpisu.');
  }

  odswiezWidoki(treningId, zawodnikId);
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

  odswiezWidoki(treningId);
}

