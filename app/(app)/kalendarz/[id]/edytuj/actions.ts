'use server';

import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { enforceRateLimit, checkRateLimit } from '@/lib/rate-limit';
import { aktualizujTreningSchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { revalidateKalendarz } from '@/lib/action-result';
import { komunikatKolizji } from '@/lib/kolizje-wydarzen';
import { sprawdzKolizje } from '@/lib/kolizje-wydarzen-serwer';
import { wyslijPush } from '@/lib/push';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import { rozwiazMiejsceWydarzenia } from '@/lib/obiekty';
import { pobierzObiektPoId } from '@/lib/obiekty-dane';
import {
  URL_PANELU_RODZICA,
  czyIstotnaZmianaPlanu,
  tagZmianyPlanu,
  tagZmianySerii,
  trescZmianyPlanu,
  trescZmianySerii,
} from '@/lib/powiadomienia-tresci';

export async function aktualizujTrening(
  id: number,
  scope: 'single' | 'all',
  formData: FormData
): Promise<{ success: true; scope: 'single' | 'all'; typ: string } | { error: string }> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  // `enforceRateLimit` rzuca wyjątkiem, a Next.js w buildzie produkcyjnym
  // podmienia treść wyjątku z Server Action na angielski komunikat techniczny.
  // Limit zamieniamy więc na `{ error }` — tak jak w `nowy/actions.ts`.
  if (user) {
    try {
      await enforceRateLimit(`user:${user.id}`, 'aktualizujTrening', 100, 3600);
    } catch (err) {
      return {
        error:
          err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj ponownie za chwilę.',
      };
    }
  }

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const parsed = aktualizujTreningSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Trening lokalizujemy po samym id — RLS (`team_role_is_member`) decyduje,
  // czy wolno go ruszać. Filtr aktywnej drużyny blokował edycję wydarzenia
  // innego rocznika tego samego trenera.
  const { data: trening, error: errFetch } = await supabase
    .from('treningi')
    .select('id, cykl_id, druzyna_id, data, godzina, miejsce')
    .eq('id', id)
    .single();

  if (errFetch || !trening) {
    if (errFetch) console.error('[aktualizujTrening] odczyt wydarzenia:', errFetch);
    return { error: 'Nie znaleziono wydarzenia lub brak do niego dostępu.' };
  }

  const { data, godzina, miejsce, obiekt_id, typ, przeciwnik, notatki, is_home, powiadom, czas_trwania_min } = parsed.data;

  // Obiekt musi należeć do drużyny wydarzenia (nie do „aktywnej” — trener
  // edytuje też wydarzenia innych roczników). Z obiektem `miejsce` dostaje
  // kanoniczną nazwę obiektu, bez obiektu zostaje wpisany tekst.
  const obiekt = obiekt_id ? await pobierzObiektPoId(supabase, obiekt_id) : null;
  const rozwiazane = rozwiazMiejsceWydarzenia({
    obiektId: obiekt_id,
    obiekt,
    miejsce,
    druzynaId: trening.druzyna_id,
  });
  if (!rozwiazane.ok) return { error: rozwiazane.blad };
  const miejsceDoZapisu = rozwiazane.miejsce;

  if (scope === 'single' || !trening.cykl_id) {
    // Walidacja przed zapisem: ta sama drużyna nie może mieć dwóch wydarzeń
    // o tej samej godzinie. Edytowane wydarzenie pomijamy — inaczej zapis bez
    // zmiany godziny kolidowałby sam ze sobą.
    const kolizja = await sprawdzKolizje(
      supabase,
      trening.druzyna_id,
      [{ data, godzina }],
      { pominId: id },
    );

    if (kolizja) return { error: komunikatKolizji(kolizja) };

    const { error } = await supabase
      .from('treningi')
      .update({
        data,
        godzina,
        miejsce: miejsceDoZapisu,
        // `obiekt_id` jest w bazie od migracji `20270101140000_obiekty.sql`,
        // a w generowanych typach dopiero po `npm run types:db` — stąd rzutowanie.
        obiekt_id: rozwiazane.obiekt_id,
        typ,
        przeciwnik,
        notatki,
        is_home,
        czas_trwania_min: czas_trwania_min ?? null,
      } as unknown as Database['public']['Tables']['treningi']['Update'])
      .eq('id', id)
      .eq('druzyna_id', trening.druzyna_id);

    if (error) {
      console.error('[aktualizujTrening] zapis (pojedyncze wydarzenie):', error);
      return { error: getErrorMessage(error) };
    }
  } else {
    // Przy całej serii dni zostają te same, zmienia się godzina — sprawdzamy
    // więc wszystkie terminy cyklu, pomijając jego własne wydarzenia.
    const { data: terminy, error: errTerminy } = await supabase
      .from('treningi')
      .select('data')
      .eq('cykl_id', trening.cykl_id);

    if (errTerminy) {
      console.error('[aktualizujTrening] odczyt terminów cyklu:', errTerminy);
      return { error: getErrorMessage(errTerminy) };
    }

    const kolizja = await sprawdzKolizje(
      supabase,
      trening.druzyna_id,
      (terminy ?? []).map((termin) => ({ data: termin.data, godzina })),
      { pominCyklId: trening.cykl_id },
    );

    if (kolizja) return { error: komunikatKolizji(kolizja) };

    const { error } = await supabase
      .from('treningi')
      .update({
        godzina,
        miejsce: miejsceDoZapisu,
        // Cała seria dostaje ten sam obiekt — `obiekt_id` jak wyżej (poza typami).
        obiekt_id: rozwiazane.obiekt_id,
        typ,
        przeciwnik,
        notatki,
        is_home,
        czas_trwania_min: czas_trwania_min ?? null,
      } as unknown as Database['public']['Tables']['treningi']['Update'])
      .eq('cykl_id', trening.cykl_id)
      .eq('druzyna_id', trening.druzyna_id);

    if (error) {
      console.error('[aktualizujTrening] zapis (cała seria):', error);
      return { error: getErrorMessage(error) };
    }
  }

  // ── Push do rodziców o istotnej zmianie planu (Sprint B, etap 2) ──────────
  //
  // Liczy się wyłącznie zmiana daty, godziny albo miejsca. Poprawa literówki
  // w nocie, zmiana przeciwnika czy typu wydarzenia nie wysyła nic — rodzic
  // dostawałby alert „zmiana w planie” o treści, która go nie dotyczy.
  //
  // Dla serii (`scope === 'all'`) leci JEDEN zbiorczy alert z tagiem
  // `seria-{cyklId}`: seria bywa dwumiesięczna, więc powiadomienie na każdy
  // termin zamieniłoby jedno kliknięcie trenera w kilkanaście alertów.
  //
  // `after()` — odpowiedź dla trenera nie czeka na usługę push, a Vercel
  // doczeka funkcji do końca. Wykonawca (`user.id`) nie dostaje własnego alertu.
  const seriaZmieniona = Boolean(trening.cykl_id) && scope === 'all';
  const istotnaZmiana = seriaZmieniona
    ? czyIstotnaZmianaPlanu(
        { data: trening.data, godzina: trening.godzina, miejsce: trening.miejsce },
        // Przy edycji serii dni zostają te same — zmieniają się godzina i miejsce.
        { data: trening.data, godzina, miejsce: miejsceDoZapisu },
      )
    : czyIstotnaZmianaPlanu(
        { data: trening.data, godzina: trening.godzina, miejsce: trening.miejsce },
        { data, godzina, miejsce: miejsceDoZapisu },
      );

  if (powiadom && istotnaZmiana) {
    const wykonawcaId = user?.id ?? null;
    const cyklId = trening.cykl_id;
    after(async () => {
      const odbiorcy = await rodziceDruzyny(trening.druzyna_id, wykonawcaId);
      if (odbiorcy.length === 0) return;

      if (seriaZmieniona && cyklId) {
        await wyslijPush(odbiorcy, {
          ...trescZmianySerii({ typ, godzina, miejsce: miejsceDoZapisu }),
          url: URL_PANELU_RODZICA,
          tag: tagZmianySerii(cyklId),
        });
        return;
      }

      await wyslijPush(odbiorcy, {
        ...trescZmianyPlanu({ typ, data, godzina, miejsce: miejsceDoZapisu }),
        url: URL_PANELU_RODZICA,
        tag: tagZmianyPlanu(id),
      });
    });
  }

  revalidateKalendarz();
  // `typ` wraca do formularza, żeby toast po zapisie mówił „Mecz zapisany”,
  // a nie „Trening zapisany” — decyduje serwer, czyli to, co poszło do bazy.
  return { success: true, scope: trening.cykl_id && scope === 'all' ? 'all' : 'single', typ };
}

export async function usunTreningZakres(
  id: number,
  scope: 'single' | 'all'
): Promise<{ success: true; count: number } | { error: string }> {
  if (!Number.isInteger(id) || id <= 0) {
    return { error: 'Nieprawidłowe ID wydarzenia.' };
  }
  if (scope !== 'single' && scope !== 'all') {
    return { error: 'Nieprawidłowy zakres usuwania.' };
  }

  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Musisz być zalogowany.' };

  const rl = await checkRateLimit(`user:${user.id}`, 'usunTreningZakres', 50, 3600);
  if (!rl.allowed) {
    return {
      error: `Za dużo operacji. Spróbuj ponownie za ${Math.ceil(rl.retryAfter / 60)} min.`,
    };
  }

  const { data: trening, error: errFetch } = await supabase
    .from('treningi')
    .select('id, cykl_id, druzyna_id, data, typ')
    .eq('id', id)
    .single();

  if (errFetch || !trening) {
    return { error: 'Nie znaleziono wydarzenia lub brak do niego dostępu.' };
  }

  let count = 0;

  if (scope === 'all' && trening.cykl_id) {
    const { error, count: deletedCount } = await supabase
      .from('treningi')
      .delete({ count: 'exact' })
      .eq('cykl_id', trening.cykl_id)
      .eq('druzyna_id', trening.druzyna_id);
    if (error) return { error: getErrorMessage(error) };
    count = deletedCount ?? 0;
  } else {
    const { error, count: deletedCount } = await supabase
      .from('treningi')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('druzyna_id', trening.druzyna_id);
    if (error) return { error: getErrorMessage(error) };
    count = deletedCount ?? 0;
  }

  if (count === 0) {
    return { error: 'Wydarzenie nie zostało usunięte. Odśwież stronę i spróbuj ponownie.' };
  }

  // Dziennik zmian klubu: usunięcie wydarzenia (pojedynczego albo całej serii).
  try {
    await supabase.rpc('log_audit', {
      p_action: 'delete_trening',
      p_entity_type: 'trening',
      p_entity_id: String(id),
      p_details: {
        druzyna_id: trening.druzyna_id,
        typ: trening.typ,
        data: trening.data,
        zakres: scope,
        liczba: count,
      },
    });
  } catch (auditErr) {
    console.error('Audit log failed:', auditErr);
  }

  revalidateKalendarz();
  return { success: true, count };
}