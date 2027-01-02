import 'server-only';

import * as Sentry from '@sentry/nextjs';
import { createAdminClient } from '@/lib/supabase/admin';
import type { StatusDeklaracji } from '@/lib/deklaracje';
import { wyslijPush } from '@/lib/push';
import {
  tagNieobecnosci,
  tagObecnosci,
  trescNowejNieobecnosci,
  trescZgloszonejObecnosci,
  urlObecnosci,
} from '@/lib/powiadomienia-tresci';

/**
 * Rozsyłanie powiadomień: kadra dostaje push, gdy rodzic zmieni deklarację
 * obecności dziecka — zgłosi nieobecność **albo** potwierdzi przyjście.
 *
 * Funkcja działa „best effort” i nie rzuca wyjątków: deklaracja jest już
 * zapisana w bazie, więc awaria pusha nie może jej cofnąć ani pokazać
 * użytkownikowi błędu.
 *
 * E-maila tu celowo nie ma — przy kilkunastu zgłoszeniach w tygodniu
 * skrzynka trenera zamieniłaby się w szum.
 */

export type DeklaracjaDoPowiadomienia = {
  druzynaId: string;
  /** Id wydarzenia — z niego budujemy cel kliknięcia w powiadomienie. */
  treningId: number;
  /** Id zawodnika — tylko po to, żeby tag nieobecności był unikalny. */
  zawodnikId: number;
  zawodnik: string;
  /** Co rodzic właśnie zapisał. Zmienia treść i tag powiadomienia. */
  status: StatusDeklaracji;
  /** Powód nieobecności; przy zadeklarowanej obecności `null`/brak. */
  powod?: string | null;
  dataOd: string;
  dataDo: string;
  /**
   * Kto zgłosił deklarację. Ten użytkownik nie dostaje własnego powiadomienia:
   * gdy rodzic jest jednocześnie trenerem drużyny, push o jego własnym
   * zgłoszeniu byłby tylko szumem (wie, co kliknął).
   */
  zglaszajacyId?: string | null;
};

type LicznikiDeklaracji = { obecni: number; nieobecni: number };

/**
 * Ile odpowiedzi ma już wydarzenie — licznik do treści pusha o obecności.
 *
 * Czyta `service_role`, bo push dostaje cała kadra, a RLS pokazałby trenerowi
 * tylko część wierszy. Odczyt jest dodatkiem do treści, nie warunkiem wysyłki:
 * przy błędzie zwracamy `null`, a powiadomienie leci bez licznika (zmyślona
 * liczba byłaby gorsza niż jej brak). Dlatego nie idzie to do Sentry —
 * nieobecność licznika nie psuje żadnej decyzji.
 */
async function policzDeklaracje(treningId: number): Promise<LicznikiDeklaracji | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('deklaracje_obecnosci')
      .select('status')
      .eq('trening_id', treningId);

    if (error) {
      console.warn('[powiadomienia] licznik zgłoszeń:', error.message);
      return null;
    }

    let obecni = 0;
    let nieobecni = 0;
    for (const wpis of data ?? []) {
      if (wpis.status === 'obecny') obecni += 1;
      else if (wpis.status === 'nieobecny') nieobecni += 1;
    }
    return { obecni, nieobecni };
  } catch (err) {
    console.warn('[powiadomienia] licznik zgłoszeń:', err);
    return null;
  }
}

/** Kadra drużyny: właściciel + członkowie z rolą trenera lub admina. */
async function kadraDruzyny(druzynaId: string): Promise<string[]> {
  const admin = createAdminClient();

  const [{ data: druzyna }, { data: czlonkowie }] = await Promise.all([
    admin.from('druzyny').select('user_id').eq('id', druzynaId).maybeSingle(),
    admin
      .from('druzyna_czlonkowie')
      .select('user_id, rola')
      .eq('druzyna_id', druzynaId)
      .in('rola', ['trener', 'admin']),
  ]);

  const ids = new Set<string>();
  if (druzyna?.user_id) ids.add(druzyna.user_id as string);
  for (const czlonek of czlonkowie ?? []) {
    if (czlonek.user_id) ids.add(czlonek.user_id as string);
  }
  return [...ids];
}

/**
 * Rodzice drużyny: opiekunowie (`zawodnik_opiekunowie`) wszystkich zawodników
 * tej drużyny.
 *
 * Do etapu 1 Web Pusha dla rodzica (2026-12-25) ta funkcja nie istniała —
 * powiadomienia dostawała wyłącznie kadra. Teraz jest warstwą odbiorców pod
 * kolejne etapy (odwołane zajęcia, zmiana planu, przypomnienia): wołający
 * dostaje gotową listę `user_id` i przekazuje ją do `wyslijPush()`.
 *
 * Deduplikacja po `user_id` jest tu obowiązkowa: rodzic dwójki dzieci z tego
 * samego rocznika (rodzeństwo) ma dwa wiersze w `zawodnik_opiekunowie`, a na
 * jedno wydarzenie ma dostać **jedno** powiadomienie, nie dwa.
 *
 * Odczyt idzie `service_role`, bo push wysyła cała drużyna, a RLS
 * `zawodnik_opiekunowie` pokazuje użytkownikowi tylko własne wiersze.
 *
 * Błędy: tak jak `kadraDruzyny()` funkcja nie rzuca wyjątków — loguje, wysyła
 * wpis do Sentry i zwraca pustą tablicę, żeby akcja wywołująca (zapis
 * deklaracji, edycja wydarzenia) nie wywaliła się przez funkcję poboczną.
 *
 * Uwaga o „aktywnych zawodnikach”: schemat nie ma flagi aktywności na
 * `zawodnicy` (kadra = wszyscy zawodnicy drużyny, usunięcie wiersza jest
 * twarde), więc bierzemy cały skład drużyny.
 *
 * `wykluczUserId` to osoba, która właśnie wykonała akcję (trener odwołujący
 * zajęcia albo zmieniający plan). Konto z podwójną rolą — trener, który jest
 * jednocześnie rodzicem w tej drużynie — nie dostaje pusha o własnym kliknięciu:
 * wie, co zrobił, a alert tylko zaśmiecałby mu pasek powiadomień.
 */
export async function rodziceDruzyny(
  druzynaId: string,
  wykluczUserId?: string | null,
): Promise<string[]> {
  try {
    const admin = createAdminClient();

    const { data: zawodnicy, error: zawodnicyError } = await admin
      .from('zawodnicy')
      .select('id')
      .eq('druzyna_id', druzynaId);

    if (zawodnicyError) {
      console.error('[powiadomienia] zawodnicy drużyny:', zawodnicyError.message);
      Sentry.captureException(
        new Error(`[powiadomienia] zawodnicy drużyny: ${zawodnicyError.message}`),
        { tags: { obszar: 'powiadomienia', etap: 'odbiorcy-rodzice' } },
      );
      return [];
    }

    const zawodnikIds = (zawodnicy ?? [])
      .map((zawodnik) => zawodnik.id)
      .filter((id): id is number => typeof id === 'number');
    if (zawodnikIds.length === 0) return [];

    return await rodziceZawodnikow(zawodnikIds, wykluczUserId);
  } catch (err) {
    console.error('[powiadomienia] rodzice drużyny:', err);
    Sentry.captureException(err, {
      tags: { obszar: 'powiadomienia', etap: 'odbiorcy-rodzice' },
    });
    return [];
  }
}

/**
 * Rodzice WSKAZANYCH zawodników — ta sama lista odbiorców co `rodziceDruzyny()`,
 * ale bez pytania o skład drużyny.
 *
 * Wydzielone dla Pulpitu trenera: strona czyta `zawodnicy` (id + `druzyna_id`)
 * własnym zapytaniem, a liczniki wyświetleń ogłoszeń potrzebują wyłącznie
 * opiekunów tych samych zawodników. Wcześniej `licznikiWyswietlen` wołało
 * `rodziceDruzyny()`, które pytało `zawodnicy` DRUGI raz w tym samym żądaniu
 * (pomiar produkcji: 2 × `GET /rest/v1/zawodnicy`).
 *
 * Zasady bez zmian: odczyt `service_role`, deduplikacja po `user_id` (rodzeństwo),
 * pominięcie `wykluczUserId`, a każdy błąd kończy się pustą tablicą i wpisem
 * w Sentry (nigdy wyjątkiem).
 */
export async function rodziceZawodnikow(
  zawodnikIds: readonly number[],
  wykluczUserId?: string | null,
): Promise<string[]> {
  if (zawodnikIds.length === 0) return [];

  try {
    const admin = createAdminClient();

    const { data: opiekunowie, error: opiekunowieError } = await admin
      .from('zawodnik_opiekunowie')
      .select('user_id')
      .in('zawodnik_id', [...zawodnikIds]);

    if (opiekunowieError) {
      console.error('[powiadomienia] opiekunowie drużyny:', opiekunowieError.message);
      Sentry.captureException(
        new Error(`[powiadomienia] opiekunowie drużyny: ${opiekunowieError.message}`),
        { tags: { obszar: 'powiadomienia', etap: 'odbiorcy-rodzice' } },
      );
      return [];
    }

    // `Set` zamiast tablicy: rodzeństwo w jednej drużynie to dwa wiersze
    // opiekuna z tym samym `user_id` i tylko jedno powiadomienie.
    const userIds = new Set<string>();
    for (const opiekun of opiekunowie ?? []) {
      const id = opiekun.user_id as string | null;
      if (!id) continue;
      if (wykluczUserId && id === wykluczUserId) continue;
      userIds.add(id);
    }
    return [...userIds];
  } catch (err) {
    console.error('[powiadomienia] rodzice drużyny:', err);
    Sentry.captureException(err, {
      tags: { obszar: 'powiadomienia', etap: 'odbiorcy-rodzice' },
    });
    return [];
  }
}

export async function powiadomKadreOZgloszeniu(
  zgloszenie: DeklaracjaDoPowiadomienia,
): Promise<number> {
  try {
    const kadra = await kadraDruzyny(zgloszenie.druzynaId);
    const userIds = zgloszenie.zglaszajacyId
      ? kadra.filter((id) => id !== zgloszenie.zglaszajacyId)
      : kadra;
    if (userIds.length === 0) return 0;

    // Klik prowadzi na listę obecności tego wydarzenia, nie na pulpit:
    // trener po powiadomieniu chce od razu odhaczyć zawodnika.
    const url = urlObecnosci(zgloszenie.treningId);

    if (zgloszenie.status === 'nieobecny') {
      return await wyslijPush(userIds, {
        ...trescNowejNieobecnosci({
          zawodnik: zgloszenie.zawodnik,
          powod: zgloszenie.powod ?? 'Inne',
          dataOd: zgloszenie.dataOd,
          dataDo: zgloszenie.dataDo,
        }),
        url,
        // Tag per zawodnik i dzień — każde zgłoszenie ma własny alert.
        tag: tagNieobecnosci(zgloszenie.zawodnikId, zgloszenie.dataOd),
      });
    }

    // Obecność: jeden alert na wydarzenie (kolejne potwierdzenia zastępują
    // poprzedni, zamiast mnożyć wpisy w pasku powiadomień) + aktualny licznik.
    const liczniki = await policzDeklaracje(zgloszenie.treningId);

    return await wyslijPush(userIds, {
      ...trescZgloszonejObecnosci({
        zawodnik: zgloszenie.zawodnik,
        dataOd: zgloszenie.dataOd,
        dataDo: zgloszenie.dataDo,
        obecni: liczniki?.obecni,
        nieobecni: liczniki?.nieobecni,
      }),
      url,
      tag: tagObecnosci(zgloszenie.treningId),
    });
  } catch (err) {
    console.error('[powiadomienia] zgłoszenie:', err);
    // Push jest funkcją poboczną deklaracji — jego awaria nie może zniknąć
    // w logach funkcji Vercela, bo nikt ich nie przegląda.
    Sentry.captureException(err, { tags: { obszar: 'powiadomienia', etap: 'zgloszenie' } });
    return 0;
  }
}
