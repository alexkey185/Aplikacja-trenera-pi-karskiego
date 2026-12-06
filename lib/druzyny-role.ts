import type { DruzynaRolaCzlonka } from './druzyny-types';

const ROLA_MAP: Record<string, DruzynaRolaCzlonka> = {
  admin: 'admin',
  trener: 'trener',
  rodzic: 'rodzic',
};

/**
 * Rola użytkownika w drużynie widziana przez UI.
 *
 * Właściciel drużyny jest zawsze adminem. Poza tym bierzemy rolę z wpisu
 * w `druzyna_czlonkowie` — w tym 'rodzic', które NIE może zostać zamienione
 * na 'trener' (rodzic nie ma dostępu do danych drużyny). Fallback 'trener'
 * dotyczy tylko drużyn widocznych bez wpisu w członkach.
 */
export function resolveDruzynaRola(
  isOwner: boolean,
  membershipRola: string | null | undefined,
): DruzynaRolaCzlonka {
  if (isOwner) return 'admin';
  return (membershipRola && ROLA_MAP[membershipRola]) || 'trener';
}
