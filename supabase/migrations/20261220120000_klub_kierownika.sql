-- ═══════════════════════════════════════════════════════════════════════════════
-- Moduł Klubu (Kierownik / Właściciel): przekazanie własności, dziennik zmian,
-- zawężenie usuwania drużyny do właściciela.
--
-- Po co: rola Kierownika (`admin`, a więc też właściciel) dostaje trasę `/klub`
-- z przeglądem wielu drużyn, raportami, wspólnymi akcjami i dziennikiem zmian.
-- Autoryzacja musi być egzekwowana w bazie, a nie tylko ukryciem przycisku:
--   • usuwanie drużyny — wyłącznie właściciel (`druzyny.user_id = auth.uid()`),
--     wcześniej polityka `teams_delete_admin` wpuszczała też zaproszonego admina,
--   • przekazanie własności — kontrolowana funkcja RPC w jednej transakcji
--     (trigger `prevent_team_owner_change` nadal blokuje bezpośredni UPDATE
--     z klienta, a przepuszcza wyłącznie tę funkcję),
--   • dziennik zmian — `audit_log` zostaje zamknięte przed bezpośrednim odczytem
--     (RLS bez polityk + odebrane granty); odczyt idzie przez funkcję
--     `get_club_audit_log`, która filtruje drużyny przez `team_role_is_manager`.
--
-- Konwencje bezpieczeństwa jak w `20261208180000_utwardzenie_rpc.sql`:
--   * `SECURITY DEFINER` z `SET search_path = ''` (najbezpieczniejszy wariant
--     `search_path = public` — wszystkie nazwy są kwalifikowane,
--     a `pg_temp` nie może podstawić własnej tabeli/funkcji),
--   * `EXECUTE` wyłącznie dla `authenticated` (odbiór grantu `PUBLIC`/`anon`),
--   * nazwy parametrów są kontraktem PostgREST-a.
--
-- Migracja jest idempotentna (`CREATE OR REPLACE`, `DROP POLICY IF EXISTS`).
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Trigger blokujący zmianę właściciela: przepuszcza tylko kontrolowane RPC ─
--
-- Funkcja RPC ustawia w obrębie swojej transakcji lokalny parametr
-- `app.owner_transfer = 'on'` (`set_config(..., true)`). Z zewnątrz (PostgREST)
-- nie da się go ustawić: `pg_catalog.set_config` nie jest wystawione w schemacie
-- `public`, a bezpośredni `UPDATE druzyny SET user_id = …` z klienta nadal
-- kończy się wyjątkiem. Grantów nie ruszamy — to funkcja triggerowa.

CREATE OR REPLACE FUNCTION public.prevent_team_owner_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     AND current_setting('app.owner_transfer', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Właściciela drużyny nie można zmienić.';
  END IF;
  RETURN NEW;
END;
$$;

-- ── 2. Przekazanie własności drużyny (tylko obecny właściciel) ──────────────────

DROP FUNCTION IF EXISTS public.transfer_team_ownership(uuid, uuid);

CREATE OR REPLACE FUNCTION public.transfer_team_ownership(
  p_druzyna_id uuid,
  p_new_owner_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_old_owner uuid;
  v_email text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Musisz być zalogowany.' USING ERRCODE = '42501';
  END IF;

  IF p_druzyna_id IS NULL OR p_new_owner_id IS NULL THEN
    RAISE EXCEPTION 'Brak ID drużyny lub nowego właściciela.';
  END IF;

  IF p_new_owner_id = v_uid THEN
    RAISE EXCEPTION 'Nowy właściciel musi być inną osobą niż obecny właściciel.';
  END IF;

  -- Blokada wiersza: dwóch równoległych transferów tej samej drużyny nie może
  -- się przeplatać (drugi zobaczyłby już nowego właściciela).
  SELECT d.user_id
  INTO v_old_owner
  FROM public.druzyny AS d
  WHERE d.id = p_druzyna_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nie znaleziono drużyny.';
  END IF;

  IF v_old_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Tylko właściciel drużyny może przekazać własność.';
  END IF;

  -- Nowy właściciel musi być aktywnym kierownikiem tej drużyny (zaproszonym
  -- i przyjętym), a nie dowolnym kontem z ID podmienionym w żądaniu.
  IF NOT EXISTS (
    SELECT 1
    FROM public.druzyna_czlonkowie AS m
    WHERE m.druzyna_id = p_druzyna_id
      AND m.user_id = p_new_owner_id
      AND m.rola = 'admin'
  ) THEN
    RAISE EXCEPTION 'Nowy właściciel musi być aktywnym kierownikiem tej drużyny.';
  END IF;

  -- Zgoda dla triggera `prevent_team_owner_change` — ważna tylko w tej transakcji.
  PERFORM set_config('app.owner_transfer', 'on', true);

  UPDATE public.druzyny
  SET user_id = p_new_owner_id
  WHERE id = p_druzyna_id;

  -- Nowy właściciel jest właścicielem przez `druzyny.user_id`, więc wiersz
  -- członkostwa kierownika jest już zbędny (i mylący na liście sztabu).
  DELETE FROM public.druzyna_czlonkowie
  WHERE druzyna_id = p_druzyna_id
    AND user_id = p_new_owner_id
    AND rola = 'admin';

  -- Poprzedni właściciel zostaje w sztabie jako kierownik — nie traci dostępu
  -- do drużyny, którą prowadził.
  SELECT lower(u.email)
  INTO v_email
  FROM auth.users AS u
  WHERE u.id = v_uid;

  INSERT INTO public.druzyna_czlonkowie AS m (druzyna_id, user_id, rola, email)
  VALUES (p_druzyna_id, v_uid, 'admin', v_email)
  ON CONFLICT (druzyna_id, user_id)
  DO UPDATE SET rola = 'admin', email = COALESCE(EXCLUDED.email, m.email);

  -- Ślad w dzienniku zmian. `druzyna_id` w `details` jest kluczem filtra
  -- w `get_club_audit_log`, dlatego musi być spójny z pozostałymi wpisami.
  INSERT INTO public.audit_log (user_id, action, entity_type, entity_id, details)
  VALUES (
    v_uid,
    'transfer_team_ownership',
    'druzyna',
    p_druzyna_id::text,
    jsonb_build_object(
      'druzyna_id', p_druzyna_id::text,
      'old_owner_id', v_uid::text,
      'new_owner_id', p_new_owner_id::text
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_team_ownership(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_team_ownership(uuid, uuid) TO authenticated;

-- ── 3. Dziennik zmian klubu — odczyt tylko dla kierowników wybranych drużyn ─────
--
-- `audit_log` celowo nie ma polityk RLS (brak odczytu dla `authenticated`).
-- Ta funkcja jest jedynym okienkiem do odczytu: przyjmuje listę drużyn z UI,
-- ale zwraca wpisy wyłącznie dla tych, w których `team_role_is_manager` jest
-- prawdziwe — podmiana ID w żądaniu nic nie da.

DROP FUNCTION IF EXISTS public.get_club_audit_log(uuid[], integer);

CREATE OR REPLACE FUNCTION public.get_club_audit_log(
  p_druzyna_ids uuid[],
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id bigint,
  user_id uuid,
  action text,
  entity_type text,
  entity_id text,
  details jsonb,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH dozwolone AS (
    SELECT d.id
    FROM public.druzyny AS d
    WHERE d.id = ANY (COALESCE(p_druzyna_ids, ARRAY[]::uuid[]))
      AND public.team_role_is_manager(d.id)
  )
  SELECT
    a.id,
    a.user_id,
    a.action,
    a.entity_type,
    a.entity_id,
    a.details,
    a.created_at
  FROM public.audit_log AS a
  JOIN dozwolone AS z ON z.id::text = a.details ->> 'druzyna_id'
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 50), 200));
$$;

REVOKE ALL ON FUNCTION public.get_club_audit_log(uuid[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_club_audit_log(uuid[], integer) TO authenticated;

-- ── 4. Usuwanie drużyny wyłącznie przez właściciela ─────────────────────────────
--
-- Wcześniej `teams_delete_admin` (`USING team_role_is_manager(id)`) pozwalała
-- zaproszonemu kierownikowi skasować cudzą drużynę razem z całą historią.
-- Zawężamy politykę do `druzyny.user_id = auth.uid()`.

DROP POLICY IF EXISTS teams_delete_admin ON public.druzyny;
DROP POLICY IF EXISTS teams_delete_owner ON public.druzyny;

CREATE POLICY teams_delete_owner
  ON public.druzyny
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Po DROP/CREATE funkcji PostgREST trzyma starą sygnaturę w cache —
-- bez tego `rpc('transfer_team_ownership', …)` może zwracać PGRST202.
NOTIFY pgrst, 'reload schema';
