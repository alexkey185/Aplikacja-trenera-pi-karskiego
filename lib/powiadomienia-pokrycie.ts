import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Ilu rodziców drużyny ma włączone powiadomienia push.
 *
 * Po co: rodzic instaluje ikonę i włącza push sam, więc trener nie ma jak
 * zgadnąć, kto odpadł po drodze. Licznik zamienia „chyba wszyscy mają”
 * w konkretną listę do doproszenia — i pokazuje, czy kampania instalacyjna
 * w ogóle działa.
 *
 * Czyta `service_role`, bo polityki `push_subscriptions` wpuszczają wyłącznie
 * własne wiersze — trener zobaczyłby samego siebie. Odczyt jest dodatkiem do
 * panelu, a nie warunkiem czegokolwiek, więc przy błędzie zwracamy `null`
 * (kafel po prostu się nie pojawia) i nie zaśmiecamy Sentry.
 */

export type PokryciePush = {
  /** Unikalne konta opiekunów przypisane do zawodników tej drużyny. */
  opiekunowie: number;
  /** Ile z tych kont ma co najmniej jedną subskrypcję push. */
  zPush: number;
};

export async function getPokryciePush(druzynaId: string): Promise<PokryciePush | null> {
  if (!druzynaId) return null;

  try {
    const admin = createAdminClient();

    const { data: zawodnicy, error: zawodnicyError } = await admin
      .from('zawodnicy')
      .select('id')
      .eq('druzyna_id', druzynaId);

    if (zawodnicyError) {
      console.warn('[pokrycie-push] zawodnicy:', zawodnicyError.message);
      return null;
    }

    const idsZawodnikow = (zawodnicy ?? []).map((zawodnik) => zawodnik.id);
    if (idsZawodnikow.length === 0) return { opiekunowie: 0, zPush: 0 };

    const { data: powiazania, error: powiazaniaError } = await admin
      .from('zawodnik_opiekunowie')
      .select('user_id')
      .in('zawodnik_id', idsZawodnikow);

    if (powiazaniaError) {
      console.warn('[pokrycie-push] opiekunowie:', powiazaniaError.message);
      return null;
    }

    // Rodzeństwo w jednej drużynie to dwa powiązania i jedno konto — liczymy
    // osoby, nie wiersze, inaczej licznik pokazałby więcej rodziców niż jest.
    const opiekunowie = new Set((powiazania ?? []).map((powiazanie) => powiazanie.user_id));
    if (opiekunowie.size === 0) return { opiekunowie: 0, zPush: 0 };

    const { data: subskrypcje, error: subskrypcjeError } = await admin
      .from('push_subscriptions')
      .select('user_id')
      .in('user_id', [...opiekunowie]);

    if (subskrypcjeError) {
      console.warn('[pokrycie-push] subskrypcje:', subskrypcjeError.message);
      return null;
    }

    const zPush = new Set(
      (subskrypcje ?? [])
        .map((subskrypcja) => subskrypcja.user_id)
        .filter((userId) => opiekunowie.has(userId)),
    );

    return { opiekunowie: opiekunowie.size, zPush: zPush.size };
  } catch (err) {
    // Brak `SUPABASE_SERVICE_ROLE_KEY` w środowisku też tu trafia — kafel ma
    // wtedy po prostu zniknąć, a nie wywalić całą kadrę.
    console.warn('[pokrycie-push] odczyt:', err);
    return null;
  }
}

/** Zdanie do kafla — odmiana przez liczby, żeby „1 z 1 rodziców” nie raziło. */
export function etykietaPokrycia({ opiekunowie, zPush }: PokryciePush): string {
  if (opiekunowie === 0) return 'Brak podpiętych kont rodziców';
  if (zPush === 0) {
    return opiekunowie === 1
      ? 'Jedyny podpięty rodzic nie ma powiadomień'
      : `Żaden z ${opiekunowie} rodziców nie ma powiadomień`;
  }
  if (zPush === opiekunowie) {
    return opiekunowie === 1
      ? 'Rodzic ma powiadomienia'
      : `Wszyscy rodzice (${opiekunowie}) mają powiadomienia`;
  }
  return `${zPush} z ${opiekunowie} rodziców ma powiadomienia`;
}

/** Procent do paska postępu; przy braku rodziców 0, żeby pasek był pusty. */
export function procentPokrycia({ opiekunowie, zPush }: PokryciePush): number {
  if (opiekunowie <= 0) return 0;
  return Math.round((zPush / opiekunowie) * 100);
}

/** Czy jest kogo dopraszać — decyduje, czy pokazujemy przycisk z wiadomością. */
export function czyWartoDopraszac(pokrycie: PokryciePush): boolean {
  return pokrycie.opiekunowie > pokrycie.zPush;
}
