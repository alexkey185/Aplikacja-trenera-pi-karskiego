import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { granicaAkceptowanych, granicaNieaktywnych } from './retencja-zaproszen';

/**
 * Sprzątanie `druzyna_zaproszenia` — jedyne miejsce, które usuwa wiersze
 * zaproszeń.
 *
 * Wołane wyłącznie z crona (`/api/cron/czyszczenie-zaproszen`) klientem
 * `service_role`, bo RLS na tej tabeli widzi tylko kadrę drużyny, a sprzątanie
 * jest globalne. Zwracamy liczby, żeby log crona mówił, co się faktycznie
 * stało — „OK” bez liczb nie odróżnia „nie ma czego usuwać” od „nie zadziałało”.
 */
export type WynikSprzataniaZaproszen = {
  nieuzywane: number;
  akceptowane: number;
};

export async function usunPrzeterminowaneZaproszenia(
  now: Date = new Date(),
): Promise<WynikSprzataniaZaproszen> {
  const supabase = createAdminClient();

  // 1. Zaproszenia, których nikt nie przyjął, a wygasły ponad 30 dni temu
  //    (w tym cofnięte — po cofnięciu i tak czekają na wygaśnięcie).
  const { data: nieuzywane, error: bladNieuzywanych } = await supabase
    .from('druzyna_zaproszenia')
    .delete()
    .is('accepted_at', null)
    .lt('expires_at', granicaNieaktywnych(now))
    .select('id');

  if (bladNieuzywanych) {
    throw new Error(`Nie udało się usunąć nieużywanych zaproszeń: ${bladNieuzywanych.message}`);
  }

  // 2. Zaproszenia przyjęte ponad 12 miesięcy temu — dowód dołączenia zdążył
  //    spełnić swoją rolę, a relacja opiekun–zawodnik zostaje w
  //    `zawodnik_opiekunowie`.
  const { data: akceptowane, error: bladAkceptowanych } = await supabase
    .from('druzyna_zaproszenia')
    .delete()
    .not('accepted_at', 'is', null)
    .lt('accepted_at', granicaAkceptowanych(now))
    .select('id');

  if (bladAkceptowanych) {
    throw new Error(`Nie udało się usunąć przyjętych zaproszeń: ${bladAkceptowanych.message}`);
  }

  return {
    nieuzywane: nieuzywane?.length ?? 0,
    akceptowane: akceptowane?.length ?? 0,
  };
}
