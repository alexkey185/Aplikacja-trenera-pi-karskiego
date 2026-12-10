import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Dane do testu ścieżki rodzica (zgłoszenie → decyzja → powiadomienie).
 *
 * Cały „wsad" (konto rodzica, dziecko, powiązanie opiekuna, przyszły trening)
 * przygotowujemy kluczem service-role, bo:
 *   • zaproszenie rodzica to osobny, mailowy flow (testowany gdzie indziej),
 *   • DatePicker w formularzu wydarzenia to własny kalendarz-portal, więc
 *     „wypełnienie daty" przez UI byłoby testem komponentu, nie logiki.
 *
 * Test przez UI przechodzi natomiast to, co naprawdę chcemy chronić:
 * zgłoszenie nieobecności przez rodzica, decyzję trenera i powiadomienie
 * z plakietką „nowe” po stronie rodzica.
 */

export type DaneRodzica = {
  email: string;
  haslo: string;
  zawodnikId: number;
  treningId: number;
  nazwisko: string;
  /** Przerwa świąteczna/ferie dopisane do drużyny — `null`, gdy test jej nie zamawiał. */
  okresWolnyId: string | null;
};

const HASLO_RODZICA = 'Testowe123!';
const TRENER_EMAIL = 'test@test.pl';

function wczytajEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  try {
    const tresc = readFileSync(join(process.cwd(), '.env.local'), 'utf8');
    for (const linia of tresc.split(/\r?\n/)) {
      if (!linia.includes('=') || linia.trimStart().startsWith('#')) continue;
      const idx = linia.indexOf('=');
      env[linia.slice(0, idx).trim()] = linia
        .slice(idx + 1)
        .trim()
        .replace(/^"|"$/g, '');
    }
  } catch {
    // Brak .env.local — polegamy na zmiennych środowiskowych (CI).
  }
  return env;
}

export function klientAdmin(): SupabaseClient {
  const env = wczytajEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const klucz = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !klucz) {
    throw new Error(
      'Brak NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — fixture E2E nie ma czym pisać do bazy.',
    );
  }

  return createClient(url, klucz, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function idUzytkownika(
  admin: SupabaseClient,
  email: string,
  haslo: string,
  metadane: Record<string, string>,
): Promise<string> {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`listUsers: ${error.message}`);

  const istniejacy = data.users.find((u) => u.email?.toLowerCase() === email);

  if (istniejacy) {
    const { error: bladHasla } = await admin.auth.admin.updateUserById(istniejacy.id, {
      password: haslo,
      email_confirm: true,
    });
    if (bladHasla) throw new Error(`reset hasła ${email}: ${bladHasla.message}`);
    return istniejacy.id;
  }

  const { data: nowy, error: bladTworzenia } = await admin.auth.admin.createUser({
    email,
    password: haslo,
    email_confirm: true,
    user_metadata: metadane,
  });
  if (bladTworzenia) throw new Error(`createUser ${email}: ${bladTworzenia.message}`);
  return nowy.user.id;
}

/** Data „za kilka dni" w formacie ISO (bez stref). */
export function dataZaDni(dni: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dni);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(
    data.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * Termin „za ~30 minut” — czyli najbliższe przyszłe zajęcia.
 *
 * Dlaczego nie „za 5 dni”: strona dziecka pokazuje tylko 5 najbliższych
 * wydarzeń (`lib/rodzic.ts`, `.limit(5)`), a pozostałe testy E2E dorzucają
 * do tej samej drużyny własne treningi. Termin tuż przed nami gwarantuje,
 * że nasz trening znajdzie się na liście — i nadal jest w przyszłości,
 * więc zgłoszenie nieobecności jest dozwolone.
 */
export function najblizszyTermin(): { data: string; godzina: string } {
  const moment = new Date(Date.now() + 30 * 60 * 1000);
  const data = `${moment.getFullYear()}-${String(moment.getMonth() + 1).padStart(2, '0')}-${String(
    moment.getDate(),
  ).padStart(2, '0')}`;
  const godzina = `${String(moment.getHours()).padStart(2, '0')}:${String(
    moment.getMinutes(),
  ).padStart(2, '0')}`;
  return { data, godzina };
}


/**
 * Tworzy komplet danych dla jednego przebiegu testu. Nazwisko ma sufiks czasu,
 * żeby powtórzone przebiegi nie myliły się na listach trenera.
 *
 * `opcje.miejsce` pozwala oznaczyć wydarzenie unikalną nazwą obiektu — testy
 * rodzica dzielą jedno konto, więc po tekście miejsca najłatwiej trafić w swoją
 * kartę na liście „Najbliższe wydarzenia”.
 *
 * `opcje.okresWolny` dopisuje przerwę (ferie, święta) do drużyny — kalendarz
 * rodzica ma ją pokazać tak samo jak kalendarz trenera, a przez UI da się to
 * zrobić tylko z panelu kadry.
 */
export async function przygotujDaneRodzica(
  opcje: {
    miejsce?: string;
    okresWolny?: { nazwa: string; od: string; doDnia: string };
  } = {},
): Promise<DaneRodzica> {
  const admin = klientAdmin();

  const { data: lista, error: bladListy } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (bladListy) throw new Error(`listUsers: ${bladListy.message}`);

  const trenerId = lista.users.find((u) => u.email?.toLowerCase() === TRENER_EMAIL)?.id;
  if (!trenerId) {
    throw new Error(`Brak konta trenera ${TRENER_EMAIL} — uruchom scripts/create-test-user.mjs.`);
  }

  const { data: druzyny, error: bladDruzyn } = await admin
    .from('druzyny')
    .select('id')
    .eq('user_id', trenerId)
    .limit(1);
  if (bladDruzyn) throw new Error(`druzyny: ${bladDruzyn.message}`);
  if (!druzyny || druzyny.length === 0) {
    throw new Error('Konto trenera testowego nie ma drużyny — uruchom scripts/create-test-user.mjs.');
  }
  const druzynaId = druzyny[0].id;

  const emailRodzica = 'rodzic@test.pl';
  const rodzicId = await idUzytkownika(admin, emailRodzica, HASLO_RODZICA, {
    imie: 'Rodzic',
    nazwisko: 'Testowy',
  });

  const nazwisko = `E2E${Date.now()}`;
  // `numer` jest opcjonalny (NULL), a unikalny w obrębie drużyny — losowanie
  // numeru przy każdym przebiegu w końcu trafia w kolizję z poprzednim testem.
  const { data: zawodnik, error: bladZawodnika } = await admin
    .from('zawodnicy')
    .insert({
      druzyna_id: druzynaId,
      imie: 'Ala',
      nazwisko,
      rocznik: 2015,
      numer: null,
    })
    .select('id')
    .single();
  if (bladZawodnika) throw new Error(`zawodnicy: ${bladZawodnika.message}`);

  const { error: bladOpiekuna } = await admin
    .from('zawodnik_opiekunowie')
    .insert({ zawodnik_id: zawodnik.id, user_id: rodzicId });
  if (bladOpiekuna) throw new Error(`zawodnik_opiekunowie: ${bladOpiekuna.message}`);

  const { error: bladCzlonka } = await admin
    .from('druzyna_czlonkowie')
    .insert({ druzyna_id: druzynaId, user_id: rodzicId, rola: 'rodzic', email: emailRodzica });
  if (bladCzlonka) throw new Error(`druzyna_czlonkowie: ${bladCzlonka.message}`);

  const termin = najblizszyTermin();
  const { data: trening, error: bladTreningu } = await admin
    .from('treningi')
    .insert({
      druzyna_id: druzynaId,
      data: termin.data,
      godzina: termin.godzina,
      typ: 'trening',
      miejsce: opcje.miejsce ?? 'Boisko E2E',
    })
    .select('id')
    .single();
  if (bladTreningu) throw new Error(`treningi: ${bladTreningu.message}`);

  // Przerwa świąteczna / ferie — rodzic ma ją zobaczyć na siatce i pod nią.
  let okresWolnyId: string | null = null;
  if (opcje.okresWolny) {
    const { data: okres, error: bladOkresu } = await admin
      .from('okresy_wolne')
      .insert({
        druzyna_id: druzynaId,
        nazwa: opcje.okresWolny.nazwa,
        od: opcje.okresWolny.od,
        do_dnia: opcje.okresWolny.doDnia,
      })
      .select('id')
      .single();
    if (bladOkresu) throw new Error(`okresy_wolne: ${bladOkresu.message}`);
    okresWolnyId = okres.id;
  }

  return {
    email: emailRodzica,
    haslo: HASLO_RODZICA,
    zawodnikId: zawodnik.id,
    treningId: trening.id,
    nazwisko,
    okresWolnyId,
  };
}

/** Sprząta po teście: zgłoszenia, obecności, trening, dziecko, powiązania. */
export async function posprzatajDaneRodzica(dane: DaneRodzica): Promise<void> {
  const admin = klientAdmin();

  const { data: zawodnik } = await admin
    .from('zawodnicy')
    .select('id, druzyna_id')
    .eq('id', dane.zawodnikId)
    .maybeSingle();

  await admin.from('deklaracje_obecnosci').delete().eq('trening_id', dane.treningId);
  await admin.from('obecnosc').delete().eq('trening_id', dane.treningId);
  await admin.from('treningi').delete().eq('id', dane.treningId);
  if (dane.okresWolnyId) {
    await admin.from('okresy_wolne').delete().eq('id', dane.okresWolnyId);
  }
  await admin.from('zawodnik_opiekunowie').delete().eq('zawodnik_id', dane.zawodnikId);
  await admin.from('zawodnicy').delete().eq('id', dane.zawodnikId);

  if (zawodnik?.druzyna_id) {
    const { data: rodzic } = await admin
      .from('druzyna_czlonkowie')
      .select('id')
      .eq('druzyna_id', zawodnik.druzyna_id)
      .eq('email', dane.email)
      .maybeSingle();

    if (rodzic) {
      await admin.from('druzyna_czlonkowie').delete().eq('id', rodzic.id);
    }
  }
}
