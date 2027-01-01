'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { normalizujNumer } from '@/lib/whatsapp';

export type KontaktRodzicomState = { error?: string; ok?: string } | null;

/**
 * „Kontakt dla rodziców” w Ustawieniach kadry: opcjonalny numer telefonu
 * i przełącznik zgody na pokazywanie go rodzicom (domyślnie WYŁĄCZONY).
 *
 * Dane idą do metadanych konta (`telefon_kontaktowy`, `pokazuj_telefon_rodzicow`)
 * — tak samo jak imię i nazwisko (`lib/profil.ts`), bo w repo nie ma tabeli
 * `profiles`. Rodzic czyta numer wyłącznie przy włączonej zgodzie
 * (`lib/trener-kontakt.ts` → `getKontaktKadry()`).
 */
export async function zapiszKontaktRodzicom(
  _poprzedni: KontaktRodzicomState,
  formData: FormData,
): Promise<KontaktRodzicomState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sesja wygasła. Zaloguj się ponownie.' };

  const telefon = String(formData.get('telefon_kontaktowy') ?? '').trim();
  const pokazuj = formData.get('pokazuj_telefon_rodzicow') === 'on';

  if (telefon.length > 24) return { error: 'Numer może mieć maksymalnie 24 znaki.' };
  if (telefon && !normalizujNumer(telefon)) return { error: 'Podaj poprawny numer telefonu.' };

  const { error } = await supabase.auth.updateUser({
    data: {
      telefon_kontaktowy: telefon || null,
      pokazuj_telefon_rodzicow: pokazuj && Boolean(telefon),
    },
  });

  if (error) {
    console.error('[zapiszKontaktRodzicom] zapis:', error.message);
    return { error: 'Nie udało się zapisać kontaktu. Spróbuj ponownie.' };
  }

  revalidatePath('/ustawienia');
  revalidatePath('/rodzic');
  return {
    ok: pokazuj && telefon ? 'Zapisano — numer widzą rodzice.' : 'Zapisano kontakt.',
  };
}
