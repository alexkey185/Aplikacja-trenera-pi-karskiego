import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { wyslijEmail } from '@/lib/email';
import { wyslijPush } from '@/lib/push';
import { POWOD_LABEL } from '@/lib/nieobecnosci';
import {
  tekstEmailDecyzji,
  tematEmailDecyzji,
  trescDecyzji,
  trescNowegoZgloszenia,
} from '@/lib/powiadomienia-tresci';

/**
 * Rozsyłanie powiadomień o zgłoszeniach nieobecności.
 *
 * Wszystkie funkcje działają „best effort” i nie rzucają wyjątków: decyzja
 * trenera jest już zapisana w bazie, więc awaria pusha albo Resenda nie może
 * jej cofnąć ani pokazać użytkownikowi błędu.
 *
 * Do adresów e-mail potrzebujemy service_role — `auth.users` nie jest
 * czytelne dla zwykłego klienta.
 */

export type DecyzjaDoPowiadomienia = {
  zawodnikId: number;
  zawodnik: string;
  status: 'zaakceptowane' | 'odrzucone';
  dataOd: string;
  dataDo: string;
  powod: string;
};

export type ZgloszenieDoPowiadomienia = {
  druzynaId: string;
  zawodnik: string;
  powod: string;
  dataOd: string;
  dataDo: string;
};

/** Opiekunowie zawodnika: identyfikatory (push) + adresy e-mail. */
async function opiekunowieZawodnika(
  zawodnikId: number,
): Promise<{ userIds: string[]; emaile: string[] }> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('zawodnik_opiekunowie')
    .select('user_id')
    .eq('zawodnik_id', zawodnikId);

  if (error) {
    console.error('[powiadomienia] opiekunowie:', error.message);
    return { userIds: [], emaile: [] };
  }

  const userIds = (data ?? [])
    .map((wiersz) => wiersz.user_id as string | null)
    .filter((id): id is string => Boolean(id));

  const emaile: string[] = [];
  for (const id of userIds) {
    try {
      const { data: konto } = await admin.auth.admin.getUserById(id);
      const email = konto?.user?.email?.trim();
      if (email) emaile.push(email);
    } catch (err) {
      console.error('[powiadomienia] getUserById:', err);
    }
  }

  return { userIds, emaile };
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
 * Rodzic dowiaduje się o decyzji trenera: push na wszystkie urządzenia
 * + e-mail (jeśli skonfigurowany).
 */
export async function powiadomOpiekunowODecyzji(
  decyzja: DecyzjaDoPowiadomienia,
): Promise<{ push: number; email: number }> {
  try {
    const { userIds, emaile } = await opiekunowieZawodnika(decyzja.zawodnikId);
    if (userIds.length === 0) return { push: 0, email: 0 };

    const tresc = trescDecyzji(decyzja);
    const push = await wyslijPush(userIds, {
      ...tresc,
      url: '/rodzic',
      tag: `decyzja-${decyzja.zawodnikId}`,
    });

    let email = 0;
    for (const to of emaile) {
      const ok = await wyslijEmail({
        to,
        subject: tematEmailDecyzji(decyzja),
        text: tekstEmailDecyzji(decyzja, POWOD_LABEL[decyzja.powod] ?? 'Inne'),
      });
      if (ok) email += 1;
    }

    return { push, email };
  } catch (err) {
    console.error('[powiadomienia] decyzja:', err);
    return { push: 0, email: 0 };
  }
}

/**
 * Kadra dostaje push, gdy rodzic zgłosi nieobecność. E-maila tu celowo nie
 * ma — przy kilkunastu zgłoszeniach w tygodniu skrzynka trenera zamieniłaby
 * się w szum.
 */
export async function powiadomKadreOZgloszeniu(
  zgloszenie: ZgloszenieDoPowiadomienia,
): Promise<number> {
  try {
    const userIds = await kadraDruzyny(zgloszenie.druzynaId);
    if (userIds.length === 0) return 0;

    return await wyslijPush(userIds, {
      ...trescNowegoZgloszenia(zgloszenie),
      url: '/dashboard',
      tag: 'nieobecnosc-do-decyzji',
    });
  } catch (err) {
    console.error('[powiadomienia] zgłoszenie:', err);
    return 0;
  }
}
