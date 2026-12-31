import 'server-only';

import * as Sentry from '@sentry/nextjs';
import { createAdminClient } from '@/lib/supabase/admin';
import { wyslijPush } from '@/lib/push';
import { rodziceDruzyny } from '@/lib/powiadomienia-wysylka';
import {
  URL_PANELU_RODZICA,
  tagPrzypomnienia,
  trescPrzypomnienia,
} from '@/lib/powiadomienia-tresci';

/**
 * Automatyczne przypomnienia dzień przed zajęciami (Sprint B, etap 3).
 *
 * Cron `/api/cron/przypomnienia` (17:00 UTC = 18:00 zimą / 19:00 latem)
 * woła `wyslijPrzypomnienia()`. Logika siedzi tutaj, a nie w route handlerze,
 * żeby dała się przetestować bez HTTP — route zostaje cienką otoczką
 * (sekret, kody 401/503, JSON metryk).
 *
 * Zasady, które decydują o tym, czy rodzic dostanie push:
 *  1. wydarzenie jest jutro (Europe/Warsaw), nie jest odwołane i nie ma
 *     jeszcze `przypomnienie_wyslane_at` (idempotencja — drugi strzał crona
 *     tego samego dnia nic nie wyśle),
 *  2. rodzic ma w tej drużynie co najmniej jedno dziecko **bez** deklaracji
 *     na to wydarzenie. Rodzic, który już odpowiedział za wszystkie swoje
 *     dzieci, nie dostaje przypomnienia („potwierdź obecność”, którą
 *     potwierdził, to spam),
 *  3. rodzic z dwójką dzieci, z których tylko jedno ma deklarację, dostaje
 *     JEDEN push — dlatego `odbiorcyPrzypomnienia()` zwraca unikalne `user_id`.
 */

/** Strefa, w której liczymy „jutro” — kalendarz drużyny, nie UTC. */
const STREFA = 'Europe/Warsaw';

/** Wiersz wydarzenia, którego potrzebuje przypomnienie (wąski select). */
export type WydarzenieDoPrzypomnienia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  miejsce: string | null;
  przeciwnik: string | null;
  druzyna_id: string;
  odwolany: boolean;
  przypomnienie_wyslane_at: string | null;
};

/** Rodzic i dzieci, które ma w danej drużynie. */
export type RodzicDzieci = {
  userId: string;
  zawodnikIds: number[];
};

/**
 * Jutrzejsza data (`YYYY-MM-DD`) w strefie `Europe/Warsaw`.
 *
 * `Intl` z `en-CA` daje od razu format ISO. Dodawanie dnia idzie po
 * kalendarzowej dacie (UTC), a nie po `Date.now() + 86400000`, żeby zmiana
 * czasu (23/25-godzinna doba) nie przesunęła „jutra” o dzień.
 */
export function jutrzejszaDataWarszawa(teraz: Date = new Date()): string {
  const dzis = new Intl.DateTimeFormat('en-CA', {
    timeZone: STREFA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(teraz);
  const [rok, miesiac, dzien] = dzis.split('-').map(Number);
  const jutro = new Date(Date.UTC(rok, miesiac - 1, dzien + 1));
  return jutro.toISOString().slice(0, 10);
}

/**
 * Czy wydarzenie kwalifikuje się do przypomnienia.
 *
 * Ten sam warunek jest w zapytaniu (`odwolany = false`,
 * `przypomnienie_wyslane_at IS NULL`). Powtórzenie po stronie JS jest celowe:
 * gdyby ktoś kiedyś zmienił select albo dodał RPC bez tych filtrów, cron
 * nadal nie wyśle przypomnienia o odwołanych zajęciach ani drugi raz tego
 * samego dnia.
 */
export function czyDoPrzypomnienia(wydarzenie: {
  odwolany: boolean | null;
  przypomnienie_wyslane_at: string | null;
}): boolean {
  if (wydarzenie.odwolany === true) return false;
  return wydarzenie.przypomnienie_wyslane_at === null;
}

/** Grupuje wiersze `zawodnik_opiekunowie` w mapę rodzic → dzieci. */
export function grupujDzieci(
  opiekunowie: readonly { user_id: string | null; zawodnik_id: number }[],
): RodzicDzieci[] {
  const mapa = new Map<string, Set<number>>();
  for (const opiekun of opiekunowie) {
    if (!opiekun.user_id) continue;
    const zbior = mapa.get(opiekun.user_id) ?? new Set<number>();
    zbior.add(opiekun.zawodnik_id);
    mapa.set(opiekun.user_id, zbior);
  }
  return [...mapa.entries()].map(([userId, zawodnikIds]) => ({
    userId,
    zawodnikIds: [...zawodnikIds],
  }));
}

/**
 * Kto dostaje przypomnienie: rodzic, który ma co najmniej jedno dziecko
 * w tej drużynie **bez** deklaracji na to wydarzenie.
 *
 * `rodzice` to lista z `rodziceDruzyny()` (kanoniczna lista odbiorców),
 * a `dzieci` mapa rodzic → dzieci z `zawodnik_opiekunowie`. Odbiorca musi
 * być w obu zbiorach, żeby wykluczenia z `rodziceDruzyny()` (np. konto demo
 * albo wykonawca akcji) nadal obowiązywały.
 */
export function odbiorcyPrzypomnienia({
  rodzice,
  dzieci,
  zadeklarowaniZawodnicy,
}: {
  rodzice: readonly string[];
  dzieci: readonly RodzicDzieci[];
  zadeklarowaniZawodnicy: ReadonlySet<number>;
}): string[] {
  const dozwoleni = new Set(rodzice);
  const odbiorcy: string[] = [];

  for (const rodzic of dzieci) {
    if (!dozwoleni.has(rodzic.userId)) continue;
    const maNiepotwierdzone = rodzic.zawodnikIds.some((id) => !zadeklarowaniZawodnicy.has(id));
    if (maNiepotwierdzone) odbiorcy.push(rodzic.userId);
  }

  return [...new Set(odbiorcy)];
}

export type MetrykiPrzypomnien = {
  /** Ile wydarzeń cron przetworzył (oznaczonych jako wysłane). */
  wydarzenia: number;
  /** Ilu rodziców dostało przypomnienie (suma unikalnych per wydarzenie). */
  odbiorcy: number;
};

/**
 * Przebieg crona: znajdź jutrzejsze wydarzenia, wyślij push rodzicom bez
 * kompletu deklaracji, oznacz wydarzenie jako przypomniane.
 *
 * `teraz` jest wstrzykiwane tylko po to, żeby test mógł ustalić „jutro”.
 * Błąd bazy przy pobraniu listy wydarzeń rzucamy dalej — route odpowie 500,
 * a Vercel ponowi. Błędy pojedynczego wydarzenia (deklaracje, wysyłka) nie
 * przerywają pętli: jedno zepsute wydarzenie nie może zabrać przypomnień
 * całej drużynie.
 */
export async function wyslijPrzypomnienia(
  teraz: Date = new Date(),
): Promise<MetrykiPrzypomnien> {
  const jutro = jutrzejszaDataWarszawa(teraz);
  const admin = createAdminClient();

  const { data: wydarzenia, error } = await admin
    .from('treningi')
    .select('id, data, godzina, typ, miejsce, przeciwnik, druzyna_id, odwolany, przypomnienie_wyslane_at')
    .eq('data', jutro)
    .eq('odwolany', false)
    .is('przypomnienie_wyslane_at', null)
    .order('godzina', { ascending: true });

  if (error) {
    console.error('[przypomnienia] lista wydarzeń:', error.message);
    Sentry.captureException(new Error(`[przypomnienia] lista wydarzeń: ${error.message}`), {
      tags: { obszar: 'powiadomienia', etap: 'przypomnienia' },
    });
    throw new Error('Nie udało się pobrać wydarzeń do przypomnienia.');
  }

  let wydarzeniaPrzetworzone = 0;
  let odbiorcowRazem = 0;

  for (const wydarzenie of (wydarzenia ?? []) as WydarzenieDoPrzypomnienia[]) {
    if (!czyDoPrzypomnienia(wydarzenie)) continue;

    try {
      const [rodzice, { data: zawodnicy }, { data: deklaracje }] = await Promise.all([
        rodziceDruzyny(wydarzenie.druzyna_id),
        admin.from('zawodnicy').select('id').eq('druzyna_id', wydarzenie.druzyna_id),
        admin.from('deklaracje_obecnosci').select('zawodnik_id').eq('trening_id', wydarzenie.id),
      ]);

      const zawodnikIds = (zawodnicy ?? [])
        .map((zawodnik) => zawodnik.id)
        .filter((id): id is number => typeof id === 'number');
      const zadeklarowani = new Set(
        (deklaracje ?? [])
          .map((wpis) => wpis.zawodnik_id)
          .filter((id): id is number => typeof id === 'number'),
      );

      let odbiorcy: string[] = [];
      if (rodzice.length > 0 && zawodnikIds.length > 0) {
        const { data: opiekunowie } = await admin
          .from('zawodnik_opiekunowie')
          .select('user_id, zawodnik_id')
          .in('zawodnik_id', zawodnikIds);

        odbiorcy = odbiorcyPrzypomnienia({
          rodzice,
          dzieci: grupujDzieci(opiekunowie ?? []),
          zadeklarowaniZawodnicy: zadeklarowani,
        });
      }

      if (odbiorcy.length > 0) {
        const dostarczone = await wyslijPush(odbiorcy, {
          ...trescPrzypomnienia({
            typ: wydarzenie.typ,
            godzina: wydarzenie.godzina,
            miejsce: wydarzenie.miejsce,
            przeciwnik: wydarzenie.przeciwnik,
          }),
          url: URL_PANELU_RODZICA,
          tag: tagPrzypomnienia(wydarzenie.id),
        });
        if (dostarczone > 0) odbiorcowRazem += Math.min(odbiorcy.length, dostarczone);
      }
    } catch (err) {
      // Błąd jednego wydarzenia nie może zabrać przypomnień pozostałym.
      console.error(`[przypomnienia] wydarzenie ${wydarzenie.id}:`, err);
      Sentry.captureException(err, {
        tags: { obszar: 'powiadomienia', etap: 'przypomnienia' },
        extra: { wydarzenieId: wydarzenie.id },
      });
    }

    // Znacznik zapisujemy nawet wtedy, gdy nikt nie dostał pusha (np. wszyscy
    // już potwierdzili): bez tego cron wracałby do tego wydarzenia przy każdym
    // kolejnym uruchomieniu.
    const { error: bladZnacznika } = await admin
      .from('treningi')
      .update({ przypomnienie_wyslane_at: new Date().toISOString() })
      .eq('id', wydarzenie.id);

    if (bladZnacznika) {
      console.error(`[przypomnienia] znacznik wydarzenia ${wydarzenie.id}:`, bladZnacznika.message);
      Sentry.captureException(
        new Error(`[przypomnienia] znacznik: ${bladZnacznika.message}`),
        { tags: { obszar: 'powiadomienia', etap: 'przypomnienia' } },
      );
      continue;
    }

    wydarzeniaPrzetworzone += 1;
  }

  return { wydarzenia: wydarzeniaPrzetworzone, odbiorcy: odbiorcowRazem };
}
