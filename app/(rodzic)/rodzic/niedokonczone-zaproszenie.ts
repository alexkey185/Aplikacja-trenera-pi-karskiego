import { cache } from 'react';
import { createHash } from 'node:crypto';
import { getAuthUser } from '@/lib/auth';
import { getPendingTeamInvitePath } from '@/lib/auth/safe-redirect';
import { createAdminClient } from '@/lib/supabase/admin';

// ═══════════════════════════════════════════════════════════════
// Domknięcie przerwanego zaproszenia.
//
// Rejestracja z linku zaproszenia zapisuje token w metadanych konta
// (`pending_team_invite_token`). Gdy rodzic zamknie kartę przed ostatnim
// kliknięciem, przy kolejnym logowaniu nie ma już `next` — i ląduje na
// „Brak powiązanych dzieci / poproś trenera o nowy link”, choć stary link
// często nadal działa. Ten helper czyta token z metadanych i sprawdza,
// czy zaproszenie jest aktywne, żeby panel mógł zaproponować dokończenie.
// ═══════════════════════════════════════════════════════════════

export type NiedokonczoneZaproszenie = {
  token: string;
  druzynaNazwa: string;
  /** Imię i nazwisko zawodnika, jeśli zaproszenie je wskazuje. */
  zawodnikImie: string | null;
};

const PREFIKS_ZAPROSZENIA = '/zaproszenia/';

export const getNiedokonczoneZaproszenie = cache(
  async (): Promise<NiedokonczoneZaproszenie | null> => {
    const user = await getAuthUser();
    const sciezka = getPendingTeamInvitePath(user?.user_metadata);
    if (!sciezka) return null;

    const token = sciezka.slice(PREFIKS_ZAPROSZENIA.length);
    const tokenHash = createHash('sha256').update(token).digest('hex');

    // `get_active_team_invite` jest dostępne wyłącznie dla `service_role`
    // (REVOKE w migracji 20261208200000), więc pytamy klientem administracyjnym.
    // Zaproszenie mogło w międzyczasie zostać przyjęte, cofnięte albo wygasnąć —
    // wtedy RPC nic nie zwróci i banner się nie pokaże.
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('get_active_team_invite', {
      p_token_hash: tokenHash,
    });
    if (error) return null;

    const zaproszenie = data?.[0];
    if (!zaproszenie || zaproszenie.rola !== 'rodzic') return null;

    const zawodnikImie =
      [zaproszenie.zawodnik_imie, zaproszenie.zawodnik_nazwisko]
        .filter(Boolean)
        .join(' ')
        .trim() || null;

    return { token, druzynaNazwa: zaproszenie.team_name, zawodnikImie };
  },
);