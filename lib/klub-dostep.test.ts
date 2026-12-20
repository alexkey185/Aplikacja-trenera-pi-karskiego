import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy modułu Klubu: dostęp po stronie serwera/bazy, nawigacja tylko dla
 * kierownika, migracja z RPC i ograniczenie usuwania drużyny do właściciela.
 * Testy czytają źródła, bo te reguły są kontraktem między UI, akcjami i SQL-em
 * — zwykły test jednostkowy funkcji ich nie złapie.
 */

const czytaj = (...czesci: string[]) => readFileSync(join(process.cwd(), ...czesci), 'utf8');
const KLUB = (...czesci: string[]) => czytaj('app', '(app)', 'klub', ...czesci);

describe('dostęp do /klub egzekwowany na serwerze', () => {
  it('strona przekierowuje trenera na /dashboard, a rodzica na /rodzic', () => {
    const zrodlo = KLUB('page.tsx');
    expect(zrodlo).toContain('getKontekstKlubu()');
    expect(zrodlo).toContain('if (!czyKierownik)');
    expect(zrodlo).toContain("redirect('/dashboard')");
    expect(zrodlo).toContain("redirect('/rodzic')");
    expect(zrodlo).toContain("redirect('/auth/login')");
  });

  it('layout pokazuje pozycję Klub tylko przy roli admin w którejkolwiek drużynie', () => {
    const layout = czytaj('app', '(app)', 'layout.tsx');
    expect(layout).toContain('getDruzyny()');
    expect(layout).toContain(
      "pokazKlub={druzyny.some((druzyna) => druzyna.rola === 'admin')}",
    );

    const nav = czytaj('components', 'BottomNav.tsx');
    expect(nav).toContain('pokazKlub?: boolean');
    expect(nav).toContain("item.href !== '/klub' || pokazKlub");
  });

  it('mobile nie dostaje 6. ikony w dolnej kapsule — link jest w /druzyny i /ustawienia', () => {
    const dane = czytaj('components', 'nawigacja', 'dane.ts');
    expect(dane).toContain("klub: { href: '/klub'");
    const mobilne = dane.slice(dane.indexOf('MOBILNE_POZYCJE'));
    expect(mobilne).not.toContain('ITEMS.klub');

    for (const sciezka of [
      ['app', '(app)', 'druzyny', 'page.tsx'],
      ['app', '(app)', 'ustawienia', 'page.tsx'],
    ] as const) {
      const zrodlo = czytaj(...sciezka);
      expect(zrodlo).toContain('zarzadzaKlubem');
      expect(zrodlo).toContain('href="/klub"');
      expect(zrodlo).toContain('md:hidden');
    }
  });

  it('API raportu wymaga sesji, roli kierownika, limitu i zwraca 403 dla obcej drużyny', () => {
    const zrodlo = czytaj('app', 'api', 'klub', 'raport', 'route.ts');
    expect(zrodlo).toContain('getAuthUser()');
    expect(zrodlo).toContain('druzynyZarzadzane(druzyny)');
    expect(zrodlo).toContain('status: 403');
    expect(zrodlo).toContain('status: 401');
    expect(zrodlo).toContain('enforceRateLimit(');
    expect(zrodlo).toContain("'Cache-Control': 'no-store'");
    expect(zrodlo).toContain('text/csv; charset=utf-8');
  });

  it('wydruk A4 też sprawdza kierownika i nie wpuszcza obcej drużyny', () => {
    const zrodlo = czytaj('app', 'klub', 'raport-druk', 'page.tsx');
    expect(zrodlo).toContain("if (!czyKierownik) redirect('/dashboard')");
    expect(zrodlo).toContain("redirect('/klub?tab=raporty')");
    expect(zrodlo).toContain('druk-arkusz');
    expect(zrodlo).toContain('Sporządził / data');
  });
});

describe('migracja modułu Klubu (RPC + RLS)', () => {
  const plik = join('supabase', 'migrations', '20261220120000_klub_kierownika.sql');
  const sql = czytaj(plik);

  it('migracja istnieje i jest idempotentna', () => {
    expect(existsSync(join(process.cwd(), plik))).toBe(true);
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.transfer_team_ownership');
    expect(sql).toContain('DROP FUNCTION IF EXISTS public.transfer_team_ownership');
    expect(sql).toContain('DROP FUNCTION IF EXISTS public.get_club_audit_log');
    expect(sql).toContain('DROP POLICY IF EXISTS teams_delete_admin');
    expect(sql).toContain('NOTIFY pgrst');
  });

  it('funkcje są SECURITY DEFINER, bez publicznego EXECUTE i z filtrem ról', () => {
    expect(sql).toContain('SECURITY DEFINER');
    expect(sql).toContain("SET search_path = ''");
    expect(sql).toContain(
      'REVOKE ALL ON FUNCTION public.transfer_team_ownership(uuid, uuid) FROM PUBLIC, anon;',
    );
    expect(sql).toContain(
      'GRANT EXECUTE ON FUNCTION public.transfer_team_ownership(uuid, uuid) TO authenticated;',
    );
    expect(sql).toContain(
      'REVOKE ALL ON FUNCTION public.get_club_audit_log(uuid[], integer) FROM PUBLIC, anon;',
    );
    expect(sql).toContain(
      'GRANT EXECUTE ON FUNCTION public.get_club_audit_log(uuid[], integer) TO authenticated;',
    );
    expect(sql).toContain('public.team_role_is_manager(d.id)');
    expect(sql).toContain("a.details ->> 'druzyna_id'");
  });

  it('przekazanie własności przechodzi tylko przez RPC (trigger + walidacje)', () => {
    expect(sql).toContain("current_setting('app.owner_transfer', true)");
    expect(sql).toContain("PERFORM set_config('app.owner_transfer', 'on', true)");
    expect(sql).toContain('v_old_owner IS DISTINCT FROM v_uid');
    expect(sql).toContain("m.rola = 'admin'");
    expect(sql).toContain("'transfer_team_ownership'");
    expect(sql).toContain("'druzyna_id', p_druzyna_id::text");
    expect(sql).toContain('ON CONFLICT (druzyna_id, user_id)');
  });

  it('usuwanie drużyny jest wyłącznie dla właściciela', () => {
    expect(sql).toContain('CREATE POLICY teams_delete_owner');
    expect(sql).toContain('USING (user_id = auth.uid())');
    expect(sql).toMatch(/DROP POLICY IF EXISTS teams_delete_admin ON public\.druzyny;/);
  });
});

describe('akcje zapisują czytelny dziennik zmian z druzyna_id', () => {
  it('kadra, kalendarz i sztab wołają log_audit z druzyna_id', () => {
    const zawodnicy = czytaj('app', '(app)', 'zawodnicy', '[id]', 'edytuj', 'actions.ts');
    expect(zawodnicy).toContain("p_action: 'delete_zawodnik'");
    expect(zawodnicy).toContain('druzyna_id: druzynaId');

    const kalendarz = czytaj('app', '(app)', 'kalendarz', 'actions.ts');
    expect(kalendarz).toContain("p_action: 'move_trening'");
    expect(kalendarz).toContain('druzyna_id: druzynaId');

    const edycjaWydarzenia = czytaj('app', '(app)', 'kalendarz', '[id]', 'edytuj', 'actions.ts');
    expect(edycjaWydarzenia).toContain("p_action: 'delete_trening'");
    expect(edycjaWydarzenia).toContain('druzyna_id: trening.druzyna_id');

    const sztab = czytaj('app', '(app)', 'druzyny', '[id]', 'edytuj', 'member-actions.ts');
    expect(sztab).toContain("'invite_member'");
    expect(sztab).toContain("'remove_member'");
    expect(sztab).toContain("'revoke_invite'");
    expect(sztab).toContain('druzyna_id: druzynaId');
  });

  it('usunięcie drużyny sprawdza właściciela także w akcji i UI', () => {
    const akcje = czytaj('app', '(app)', 'druzyny', '[id]', 'edytuj', 'actions.ts');
    expect(akcje).toContain('if (team.user_id !== user.id)');
    expect(akcje).toContain('Tylko właściciel drużyny może ją usunąć.');

    const formularz = czytaj(
      'app',
      '(app)',
      'druzyny',
      '[id]',
      'edytuj',
      'EdytujDruzynaForm.tsx',
    );
    expect(formularz).toContain('czyWlasciciel: boolean');
    expect(formularz).toContain('czyWlasciciel ?');

    const strona = czytaj('app', '(app)', 'druzyny', '[id]', 'edytuj', 'page.tsx');
    expect(strona).toContain('czyWlasciciel={userId === druzyna.user_id}');
  });
});
