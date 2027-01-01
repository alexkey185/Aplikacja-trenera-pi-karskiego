'use server';

import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { enforceRateLimit } from '@/lib/rate-limit';
import { dodajTreningSchema, TYPY_TRENINGU_CYKLICZNEGO } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { revalidateKalendarz, type FormState } from '@/lib/action-result';
import { komunikatKolizji } from '@/lib/kolizje-wydarzen';
import { sprawdzKolizje } from '@/lib/kolizje-wydarzen-serwer';
import { rozwiazMiejsceWydarzenia } from '@/lib/obiekty';
import { pobierzObiektPoId } from '@/lib/obiekty-dane';
import { redirect } from 'next/navigation';

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Dodanie wydarzenia (formularz „Nowe wydarzenie”).
 *
 * Akcja zwraca stan zamiast rzucać wyjątkiem: wcześniej każde odrzucenie
 * („Wybierz datę końcową”, „O tej godzinie drużyna ma już…”) kończyło się
 * ekranem „Coś poszło nie tak” zamiast komunikatu pod formularzem.
 */
export async function dodajTrening(
  _poprzedniStan: FormState,
  formData: FormData,
): Promise<FormState> {
  const supabase = await createClient();

  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return { error: 'Brak aktywnej drużyny.' };

  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    try {
      await enforceRateLimit(`user:${user.id}`, 'dodajTrening', 60, 3600);
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
    }
  }

  const raw: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string') raw[key] = value;
  }

  const parsed = dodajTreningSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data, godzina, miejsce, obiekt_id, typ, przeciwnik, notatki, cykl, is_home, data_do: dataDo, czas_trwania_min } = parsed.data;

  // Para (`obiekt_id`, `miejsce`) ustalana w jednym miejscu: wybrany obiekt
  // z bazy daje kanoniczną nazwę w `miejsce`, a bez obiektu zostaje tekst
  // wpisany ręcznie. Obiekt z innej drużyny jest odrzucany jeszcze przed
  // sprawdzaniem kolizji (i tak zablokowałby go trigger w bazie).
  const obiekt = obiekt_id ? await pobierzObiektPoId(supabase, obiekt_id) : null;
  const rozwiazane = rozwiazMiejsceWydarzenia({
    obiektId: obiekt_id,
    obiekt,
    miejsce,
    druzynaId,
  });
  if (!rozwiazane.ok) return { error: rozwiazane.blad };
  const miejsceDoZapisu = rozwiazane.miejsce;

  const cyklDostepny =
    (TYPY_TRENINGU_CYKLICZNEGO as readonly string[]).includes(typ) && cykl !== 'nie_powtarzaj';
  const dates: string[] = [];

  if (!cyklDostepny) {
    dates.push(data);
  } else {
    if (!dataDo) return { error: 'Wybierz datę końcową.' };
    const startDate = new Date(data + 'T00:00:00');
    const endDate = new Date(dataDo + 'T00:00:00');

    if (endDate < startDate) return { error: 'Data końcowa musi być po dacie startu.' };

    const stepDays = cykl === 'co_2_tygodnie' ? 14 : 7;
    const liczba = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24) / stepDays) + 1;

    if (liczba < 2) return { error: 'Data końcowa daje tylko 1 wystąpienie.' };
    if (liczba > 52) return { error: 'Maksymalna liczba wystąpień to 52 (rok).' };

    for (let i = 0; i < liczba; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i * stepDays);
      dates.push(toISODate(d));
    }
  }

  // Jedna drużyna = jedna godzina. Przy cyklu sprawdzamy wszystkie terminy serii,
  // więc „Trening 18:00 co tydzień” nie wejdzie na istniejący mecz o 18:00.
  const kolizja = await sprawdzKolizje(
    supabase,
    druzynaId,
    dates.map((dzien) => ({ data: dzien, godzina })),
  );

  if (kolizja) return { error: komunikatKolizji(kolizja) };

  const cyklId = cyklDostepny ? crypto.randomUUID() : null;
  const rows = dates.map((d) => ({ 
    data: d, 
    godzina, 
    miejsce: miejsceDoZapisu, 
    obiekt_id: rozwiazane.obiekt_id,
    typ, 
    przeciwnik, 
    notatki, 
    cykl_id: cyklId, 
    druzyna_id: druzynaId,
    is_home: is_home ?? true,
    // Czas trwania idzie na KAŻDY termin serii — rodzic ma widzieć przedział
    // także przy treningach cyklicznych, nie tylko przy pierwszym.
    czas_trwania_min: czas_trwania_min ?? null,
  }));

  // `treningi.obiekt_id` jest w bazie od migracji `20270101140000_obiekty.sql`,
  // a `database.types.ts` generuje się z bazy dopiero po jej wgraniu
  // (`npm run types:db`). Do tego czasu rzutujemy wiersze na generowany typ.
  const { error } = await supabase
    .from('treningi')
    .insert(rows as unknown as Database['public']['Tables']['treningi']['Insert'][]);
  if (error) {
    console.error('Nie udało się dodać wydarzenia:', error.message);
    return { error: getErrorMessage(error) };
  }

  revalidateKalendarz();
  // Toast rysuje się dopiero po przekierowaniu, więc typ musi pojechać
  // w adresie — inaczej trener zapisujący mecz usłyszy „Trening dodany”.
  redirect(`/kalendarz?toast=wydarzenie_dodane&typ=${typ}`);
}
