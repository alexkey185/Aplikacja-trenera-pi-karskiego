'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAuthUserId } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { isEventStartPassed } from '@/lib/dates';
import { getErrorMessage } from '@/lib/errors';
import {
  jestStatusemDeklaracji,
  powodNieobecnosci,
  POWOD_LABEL,
  type PowodNieobecnosci,
} from '@/lib/deklaracje';
import { powiadomKadreOZgloszeniu } from '@/lib/powiadomienia-wysylka';
import { deklaracjaNotatkaSchema } from '@/lib/schemas';
import { czyPowiadomicKadre } from '@/lib/powiadomienia-tresci';

// ═══════════════════════════════════════════════════════════════
// Deklaracje obecności po stronie rodzica.
//
// Reguły (lustrzane do RLS z 20261207120000_deklaracje_obecnosci.sql):
//  • deklaruje wyłącznie opiekun zawodnika (RLS + jawna weryfikacja),
//  • jedno wydarzenie = jeden wiersz (upsert po trening_id + zawodnik_id),
//  • powód jest opcjonalny (tylko przy nieobecności i tylko wtedy widoczny),
//  • termin: najpóźniej do godziny rozpoczęcia zajęć,
//  • ten sam przycisk drugi raz = wycofanie odpowiedzi.
//
// Nie ma już decyzji trenera: kadra tylko czyta licznik zgłoszeń.
// ═══════════════════════════════════════════════════════════════

export type DeklaracjaState = { error?: string; ok?: string } | null;

type Kontekst = {
  userId: string;
  zawodnikId: number;
  treningId: number;
  supabase: Awaited<ReturnType<typeof createClient>>;
  zawodnik: { imie: string; nazwisko: string; druzyna_id: string };
};

function tekstWartosci(formData: FormData, klucz: string): string {
  const wartosc = formData.get(klucz);
  return typeof wartosc === 'string' ? wartosc.trim() : '';
}

function idWartosci(formData: FormData, klucz: string): number | null {
  const liczba = Number(tekstWartosci(formData, klucz));
  return Number.isInteger(liczba) && liczba > 0 ? liczba : null;
}

function odswiezWidoki(zawodnikId: number, treningId: number): void {
  revalidatePath('/rodzic');
  revalidatePath(`/rodzic/dziecko/${zawodnikId}`);
  revalidatePath('/rodzic/kalendarz');
  revalidatePath('/dashboard');
  revalidatePath(`/kalendarz/${treningId}/obecnosc`);
}

/**
 * Wspólna walidacja: zalogowany opiekun + poprawny zawodnik i wydarzenie.
 * Zwraca `{ blad }` zamiast rzucać, bo każda akcja pokazuje komunikat w UI.
 */
async function kontekst(formData: FormData): Promise<Kontekst | { blad: string }> {
  const userId = await getAuthUserId();
  if (!userId) return { blad: 'Sesja wygasła. Zaloguj się ponownie.' };

  const zawodnikId = idWartosci(formData, 'zawodnikId');
  const treningId = idWartosci(formData, 'treningId');
  if (!zawodnikId) return { blad: 'Nieprawidłowy zawodnik.' };
  if (!treningId) return { blad: 'Nieprawidłowe wydarzenie.' };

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
    console.error('[deklaracje] opieka error:', opiekaError);
    return { blad: 'Nie udało się zweryfikować powiązania z dzieckiem.' };
  }
  if (!opieka) return { blad: 'Brak dostępu do tego zawodnika.' };

  const { data: zawodnik, error: zawodnikError } = await supabase
    .from('zawodnicy')
    .select('id, imie, nazwisko, druzyna_id')
    .eq('id', zawodnikId)
    .maybeSingle();

  if (zawodnikError || !zawodnik) {
    console.error('[deklaracje] zawodnik error:', zawodnikError);
    return { blad: 'Nie udało się pobrać danych zawodnika.' };
  }

  return { userId, zawodnikId, treningId, supabase, zawodnik };
}

/**
 * Wydarzenie musi istnieć, dotyczyć drużyny zawodnika i jeszcze się nie
 * zaczynać. Wydzielone, bo pilnują tego oba wejścia: zapis deklaracji
 * i jej wycofanie. Wcześniej `usunDeklaracje` nie sprawdzało czasu — rodzic
 * mógł wyczyścić odpowiedź po pierwszym gwizdku, choć kadra miała już przed
 * sobą policzone zgłoszenia.
 *
 * Zwraca `{ blad }` zamiast rzucać, tak jak `kontekst()`. Przy powodzeniu
 * oddaje `data` wydarzenia — z niej `powiadomKadreOZgloszeniu()` buduje
 * `dataOd`/`dataDo` pusha, więc nie ma po co czytać treningu drugi raz.
 */
async function sprawdzWydarzenie({
  supabase,
  treningId,
  druzynaId,
}: {
  supabase: Kontekst['supabase'];
  treningId: number;
  druzynaId: string;
}): Promise<{ trening: { data: string } } | { blad: string }> {
  const { data: trening, error } = await supabase
    .from('treningi')
    .select('id, data, godzina, druzyna_id, odwolany')
    .eq('id', treningId)
    .maybeSingle();

  if (error || !trening) {
    console.error('[deklaracje] trening error:', error);
    return { blad: 'Nie znaleziono wydarzenia.' };
  }
  if (trening.druzyna_id !== druzynaId) {
    return { blad: 'Wydarzenie nie dotyczy drużyny tego zawodnika.' };
  }

  // Odwołane zajęcia nie odbędą się — deklaracja obecności nie ma tu sensu,
  // a zapisany wiersz myliłby trenera na liście obecności (i liczyłby się do
  // frekwencji, gdyby ktoś później cofnął odwołanie).
  if (trening.odwolany) {
    return { blad: 'Zajęcia zostały odwołane — nie trzeba zgłaszać obecności.' };
  }

  // Po rozpoczęciu zajęć obecność zapisuje trener — rodzic nie nadpisuje listy.
  if (isEventStartPassed(trening.data, trening.godzina)) {
    return { blad: 'Zajęcia już się zaczęły — obecność zapisuje trener.' };
  }

  return { trening };
}

export async function ustawDeklaracje(
  _poprzedni: DeklaracjaState,
  formData: FormData,
): Promise<DeklaracjaState> {
  const dane = await kontekst(formData);
  if ('blad' in dane) return { error: dane.blad };
  const { userId, zawodnikId, treningId, supabase, zawodnik } = dane;

  const status = tekstWartosci(formData, 'status');
  if (!jestStatusemDeklaracji(status)) {
    return { error: 'Wybierz obecność albo nieobecność.' };
  }

  // Powód jest OPCJONALNY: „Nieobecny” zapisuje się jednym kliknięciem, bez
  // wymuszania wyboru powodu. Lista powodów stoi pod przyciskami tylko przy
  // nieobecności, więc rodzic może ją uzupełnić w tym samym miejscu (każde
  // kliknięcie powodu to UPDATE tej samej deklaracji).
  const powod: PowodNieobecnosci | null =
    status === 'nieobecny' ? powodNieobecnosci(tekstWartosci(formData, 'powod')) : null;

  const wydarzenie = await sprawdzWydarzenie({
    supabase,
    treningId,
    druzynaId: zawodnik.druzyna_id,
  });
  if ('blad' in wydarzenie) return { error: wydarzenie.blad };
  const { trening } = wydarzenie;

  try {
    await enforceRateLimit(`user:${userId}`, 'ustawDeklaracje', 80, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { data: istniejaca, error: istniejacaError } = await supabase
    .from('deklaracje_obecnosci')
    // `updated_at` potrzebny jest tylko do deduplikacji pusha — patrz
    // `czyPowiadomicKadre()`.
    .select('id, status, updated_at, notatka')
    .eq('trening_id', treningId)
    .eq('zawodnik_id', zawodnikId)
    .maybeSingle();

  if (istniejacaError) {
    console.error('[ustawDeklaracje] odczyt deklaracji:', istniejacaError);
    return { error: 'Nie udało się sprawdzić istniejącej deklaracji.' };
  }

  // Drugie kliknięcie w zaznaczony „Obecny” = powrót do stanu neutralnego.
  // Nieobecność ma osobne „Wyczyść”, bo jej przycisk otwiera wybór powodu.
  if (istniejaca?.status === status && status === 'obecny') {
    const { error: deleteError } = await supabase
      .from('deklaracje_obecnosci')
      .delete()
      .eq('id', istniejaca.id);

    if (deleteError) {
      console.error('[ustawDeklaracje] delete error:', deleteError);
      return { error: getErrorMessage(deleteError) };
    }

    odswiezWidoki(zawodnikId, treningId);
    return { ok: 'Deklaracja cofnięta.' };
  }

  // Dopiska dla trenera („Odbierze dziadek”, „Spóźni się”) — opcjonalna,
  // max 100 znaków. Pole wysyłają tylko formularze z dopiskiem, więc brak
  // pola = zostawiamy dotychczasową treść (samo tapnięcie „Obecny” nie może
  // kasować dopiski, którą rodzic wpisał wcześniej).
  const maPoleNotatki = formData.has('notatka');
  const notatkaParsed = deklaracjaNotatkaSchema.safeParse({
    notatka: tekstWartosci(formData, 'notatka'),
  });
  if (!notatkaParsed.success) {
    return { error: notatkaParsed.error.issues[0].message };
  }
  const notatka = maPoleNotatki
    ? (notatkaParsed.data.notatka ?? null)
    : (istniejaca?.notatka ?? null);

  const wartosci = { status, powod, notatka, zglaszajacy_id: userId };

  // Upsert zamiast rozgałęzienia INSERT/UPDATE. Wcześniej akcja czytała wiersz,
  // a potem zapisywała go osobnym żądaniem — dwa tapnięcia w ten sam przycisk
  // (albo ponowienie na słabym łączu) trafiały w unique
  // `deklaracje_obecnosci_trening_zawodnik_key` i kończyły się błędem.
  // Teraz Postgres rozstrzyga kolizję jednym `ON CONFLICT`, a drugi zapis po
  // prostu nadpisuje pierwszy. Cel jest kolumnowy, nie nazwą constraintu —
  // tak jak w `accept_team_invite`, gdzie rozjazd nazwy wywalił produkcję.
  //
  // Odczyt wyżej zostaje: bez niego nie wiadomo, czy wysłać push
  // (deduplikacja `czyPowiadomicKadre`) ani czy drugie tapnięcie ma cofać wpis.
  const { error } = await supabase.from('deklaracje_obecnosci').upsert(
    {
      trening_id: treningId,
      zawodnik_id: zawodnikId,
      ...wartosci,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'trening_id,zawodnik_id' },
  );

  if (error) {
    console.error('[ustawDeklaracje] zapis:', error);
    return { error: getErrorMessage(error) };
  }

  // Kadra dostaje push przy każdej zmianie deklaracji — zarówno nieobecności,
  // jak i potwierdzonej obecności. Bez tego trener dowiaduje się o odpowiedzi
  // rodzica dopiero przy wejściu w pulpit przed treningiem.
  //
  // Wysyłka idzie w `after()`, czyli PO odpowiedzi dla rodzica: deklaracja jest
  // już w bazie, a czekanie na kilka urządzeń kadry tylko wydłużałoby
  // kliknięcie. `after` na Vercelu doczeka do końca funkcji, więc push nie ginie.
  //
  // `czyPowiadomicKadre()` dorzuca okno deduplikacji: kliknięcia
  // „nieobecny → obecny → nieobecny” w kilka sekund nie zamulą telefonów kadry
  // serią identycznych alertów.
  const wyslacPush = czyPowiadomicKadre({
    nowyStatus: status,
    poprzedniStatus: istniejaca?.status ?? null,
    poprzedniaZmiana: istniejaca?.updated_at ?? null,
  });

  if (wyslacPush) {
    const zgloszenie = {
      druzynaId: zawodnik.druzyna_id,
      treningId,
      zawodnikId,
      zawodnik: `${zawodnik.imie} ${zawodnik.nazwisko}`.trim(),
      status,
      // Powód ma sens tylko przy nieobecności i tylko gdy rodzic go wybrał —
      // przy obecności zostaje `null`, żeby treść pusha nie mówiła „Choroba”
      // o dziecku, które przyszło. Brak powodu nie blokuje zgłoszenia.
      powod:
        status === 'nieobecny' && powod ? (POWOD_LABEL[powod] ?? 'Inne') : null,
      dataOd: trening.data,
      dataDo: trening.data,
      // Zgłaszający nie dostaje pusha o własnym zgłoszeniu.
      zglaszajacyId: userId,
    };
    after(async () => {
      await powiadomKadreOZgloszeniu(zgloszenie);
    });
  }

  odswiezWidoki(zawodnikId, treningId);

  return {
    ok: status === 'obecny' ? 'Zapisane: obecny.' : 'Zapisane: nieobecny.',
  };
}

export async function usunDeklaracje(
  _poprzedni: DeklaracjaState,
  formData: FormData,
): Promise<DeklaracjaState> {
  const dane = await kontekst(formData);
  if ('blad' in dane) return { error: dane.blad };
  const { userId, zawodnikId, treningId, supabase, zawodnik } = dane;

  // Ten sam warunek co przy zapisie: po rozpoczęciu zajęć listę czyta już
  // trener, więc rodzic nie wycofuje odpowiedzi „po fakcie”.
  const wydarzenie = await sprawdzWydarzenie({
    supabase,
    treningId,
    druzynaId: zawodnik.druzyna_id,
  });
  if ('blad' in wydarzenie) return { error: wydarzenie.blad };

  try {
    await enforceRateLimit(`user:${userId}`, 'usunDeklaracje', 80, 3600);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Za dużo operacji. Spróbuj później.' };
  }

  const { error } = await supabase
    .from('deklaracje_obecnosci')
    .delete()
    .eq('trening_id', treningId)
    .eq('zawodnik_id', zawodnikId);

  if (error) {
    console.error('[usunDeklaracje] delete error:', error);
    return { error: getErrorMessage(error) };
  }

  odswiezWidoki(zawodnikId, treningId);
  return { ok: 'Deklaracja usunięta.' };
}
