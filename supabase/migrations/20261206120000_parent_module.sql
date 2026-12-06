-- ═══════════════════════════════════════════════════════════════
-- Moduł rodzica (F0) — fundament danych i RLS
--
-- Trzy niezależne fakty w modelu:
--   1. członkostwo w drużynie  → public.druzyna_czlonkowie.rola = 'rodzic'
--   2. opieka nad zawodnikiem  → public.zawodnik_opiekunowie (M2M)
--   3. zgłoszenie nieobecności → public.zgloszenia_nieobecnosci
--
-- Rodzic NIE dostaje dostępu do całej drużyny: nie dopisujemy 'rodzic'
-- do team_role_is_member(), bo ta funkcja steruje politykami na treningi,
-- zawodnicy, obecnosc, druzyny i Storage. Zamiast tego dodajemy wąskie,
-- addytywne polityki *_parent (OR z istniejącymi).
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- 1. Zaproszenia: rola 'rodzic' + przypisanie do zawodnika
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.druzyna_zaproszenia
  DROP CONSTRAINT IF EXISTS druzyna_zaproszenia_rola_check;

ALTER TABLE public.druzyna_zaproszenia
  ADD CONSTRAINT druzyna_zaproszenia_rola_check
  CHECK (rola IN ('admin', 'trener', 'rodzic'));

ALTER TABLE public.druzyna_zaproszenia
  ADD COLUMN IF NOT EXISTS zawodnik_id bigint
  REFERENCES public.zawodnicy(id) ON DELETE CASCADE;

-- Zaproszenie rodzica zawsze wskazuje dziecko; zaproszenia kadry nigdy.
ALTER TABLE public.druzyna_zaproszenia
  DROP CONSTRAINT IF EXISTS druzyna_zaproszenia_zawodnik_check;

ALTER TABLE public.druzyna_zaproszenia
  ADD CONSTRAINT druzyna_zaproszenia_zawodnik_check
  CHECK ((rola = 'rodzic') = (zawodnik_id IS NOT NULL));

CREATE INDEX IF NOT EXISTS druzyna_zaproszenia_zawodnik_idx
  ON public.druzyna_zaproszenia (zawodnik_id)
  WHERE zawodnik_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────
-- 2. Opiekunowie zawodników (M2M: konto ↔ dziecko)
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.zawodnik_opiekunowie (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zawodnik_id bigint NOT NULL REFERENCES public.zawodnicy(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zawodnik_opiekunowie_zawodnik_user_key UNIQUE (zawodnik_id, user_id)
);

CREATE INDEX IF NOT EXISTS zawodnik_opiekunowie_user_idx
  ON public.zawodnik_opiekunowie (user_id);

ALTER TABLE public.zawodnik_opiekunowie ENABLE ROW LEVEL SECURITY;

-- Wiersze powstają wyłącznie przez accept_team_invite() (SECURITY DEFINER),
-- więc nie ma polityki INSERT — bezpośredni INSERT jest niemożliwy.
REVOKE ALL ON TABLE public.zawodnik_opiekunowie FROM PUBLIC, anon;
GRANT SELECT, DELETE ON TABLE public.zawodnik_opiekunowie TO authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. Zgłoszenia nieobecności (F3 korzysta z tej tabeli)
--    Drużyny nie duplikujemy — wynika z zawodnicy.druzyna_id.
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.zgloszenia_nieobecnosci (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zawodnik_id bigint NOT NULL REFERENCES public.zawodnicy(id) ON DELETE CASCADE,
  trening_id bigint REFERENCES public.treningi(id) ON DELETE SET NULL,
  zglaszajacy_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data_od date NOT NULL,
  data_do date NOT NULL,
  powod text NOT NULL DEFAULT 'inne',
  komentarz text,
  status text NOT NULL DEFAULT 'zgloszone',
  rozpatrzyl_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  rozpatrzono_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zgloszenia_nieobecnosci_status_check
    CHECK (status IN ('zgloszone', 'zaakceptowane', 'odrzucone')),
  CONSTRAINT zgloszenia_nieobecnosci_powod_check
    CHECK (powod IN ('choroba', 'wyjazd', 'sprawy_rodzinne', 'inne')),
  CONSTRAINT zgloszenia_nieobecnosci_dates_check
    CHECK (data_do >= data_od)
);

CREATE INDEX IF NOT EXISTS zgloszenia_nieobecnosci_zawodnik_idx
  ON public.zgloszenia_nieobecnosci (zawodnik_id, data_od DESC);

ALTER TABLE public.zgloszenia_nieobecnosci ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.zgloszenia_nieobecnosci FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.zgloszenia_nieobecnosci TO authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. Funkcje pomocnicze dla RLS (SECURITY DEFINER = bez rekurencji)
--    Wszystkie mają SET search_path = '' i pełne kwalifikowanie nazw.
-- ─────────────────────────────────────────────────────────────

-- Czy bieżący użytkownik jest opiekunem tego zawodnika?
CREATE OR REPLACE FUNCTION public.is_parent_of(p_zawodnik_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.zawodnik_opiekunowie o
    WHERE o.zawodnik_id = p_zawodnik_id
      AND o.user_id = auth.uid()
  );
$$;

-- Czy bieżący użytkownik jest opiekunem w tej drużynie?
-- Wymaga OBU faktów: członkostwa z rolą 'rodzic' ORAZ opieki nad zawodnikiem
-- z tej drużyny. Samo członkostwo lub sama opieka to za mało.
CREATE OR REPLACE FUNCTION public.parent_has_team(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.druzyna_czlonkowie m
      WHERE m.druzyna_id = p_team_id
        AND m.user_id = auth.uid()
        AND m.rola = 'rodzic'
    )
    AND EXISTS (
      SELECT 1
      FROM public.zawodnik_opiekunowie o
      JOIN public.zawodnicy z ON z.id = o.zawodnik_id
      WHERE o.user_id = auth.uid()
        AND z.druzyna_id = p_team_id
    );
$$;

-- Czy bieżący użytkownik należy do kadry (admin/trener) drużyny tego zawodnika?
CREATE OR REPLACE FUNCTION public.is_player_team_coach(p_zawodnik_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.zawodnicy z
    WHERE z.id = p_zawodnik_id
      AND public.team_role_is_member(z.druzyna_id)
  );
$$;

-- Czy zawodnik należy do wskazanej drużyny? (ochrona przed mieszaniem drużyn)
CREATE OR REPLACE FUNCTION public.player_belongs_to_team(p_zawodnik_id bigint, p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.zawodnicy z
    WHERE z.id = p_zawodnik_id
      AND z.druzyna_id = p_team_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_parent_of(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.parent_has_team(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_player_team_coach(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.player_belongs_to_team(bigint, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_parent_of(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parent_has_team(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_player_team_coach(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.player_belongs_to_team(bigint, uuid) TO authenticated;

-- ─────────────────────────────────────────────────────────────
-- 5. Wąskie, addytywne polityki dla rodzica
--    (OR z istniejącymi — nie zmieniamy team_role_is_member)
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS teams_select_parent ON public.druzyny;
CREATE POLICY teams_select_parent
  ON public.druzyny
  FOR SELECT
  TO authenticated
  USING (public.parent_has_team(id));

DROP POLICY IF EXISTS training_select_parent ON public.treningi;
CREATE POLICY training_select_parent
  ON public.treningi
  FOR SELECT
  TO authenticated
  USING (public.parent_has_team(druzyna_id));

-- Rodzic widzi TYLKO swoje dzieci (nie całą kadrę).
DROP POLICY IF EXISTS players_select_parent ON public.zawodnicy;
CREATE POLICY players_select_parent
  ON public.zawodnicy
  FOR SELECT
  TO authenticated
  USING (public.is_parent_of(id));

-- Frekwencja wyłącznie własnych dzieci.
DROP POLICY IF EXISTS attendance_select_parent ON public.obecnosc;
CREATE POLICY attendance_select_parent
  ON public.obecnosc
  FOR SELECT
  TO authenticated
  USING (public.is_parent_of(zawodnik_id));

-- ─────────────────────────────────────────────────────────────
-- 6. Polityki: zawodnik_opiekunowie
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS player_guardians_select ON public.zawodnik_opiekunowie;
CREATE POLICY player_guardians_select
  ON public.zawodnik_opiekunowie
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_player_team_coach(zawodnik_id));

DROP POLICY IF EXISTS player_guardians_delete ON public.zawodnik_opiekunowie;
CREATE POLICY player_guardians_delete
  ON public.zawodnik_opiekunowie
  FOR DELETE
  TO authenticated
  USING (public.is_player_team_coach(zawodnik_id));

-- ─────────────────────────────────────────────────────────────
-- 7. Polityki: zgloszenia_nieobecnosci
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS absence_reports_select ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_select
  ON public.zgloszenia_nieobecnosci
  FOR SELECT
  TO authenticated
  USING (
    public.is_parent_of(zawodnik_id)
    OR public.is_player_team_coach(zawodnik_id)
  );

DROP POLICY IF EXISTS absence_reports_insert_parent ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_insert_parent
  ON public.zgloszenia_nieobecnosci
  FOR INSERT
  TO authenticated
  WITH CHECK (
    zglaszajacy_id = auth.uid()
    AND status = 'zgloszone'
    AND rozpatrzyl_id IS NULL
    AND public.is_parent_of(zawodnik_id)
  );

-- Rodzic może edytować/anulować tylko własne, nierozpatrzone zgłoszenie.
DROP POLICY IF EXISTS absence_reports_update_parent ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_update_parent
  ON public.zgloszenia_nieobecnosci
  FOR UPDATE
  TO authenticated
  USING (
    zglaszajacy_id = auth.uid()
    AND status = 'zgloszone'
    AND public.is_parent_of(zawodnik_id)
  )
  WITH CHECK (
    zglaszajacy_id = auth.uid()
    AND status = 'zgloszone'
    AND public.is_parent_of(zawodnik_id)
  );

DROP POLICY IF EXISTS absence_reports_update_coach ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_update_coach
  ON public.zgloszenia_nieobecnosci
  FOR UPDATE
  TO authenticated
  USING (public.is_player_team_coach(zawodnik_id))
  WITH CHECK (public.is_player_team_coach(zawodnik_id));

DROP POLICY IF EXISTS absence_reports_delete_parent ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_delete_parent
  ON public.zgloszenia_nieobecnosci
  FOR DELETE
  TO authenticated
  USING (
    zglaszajacy_id = auth.uid()
    AND status = 'zgloszone'
    AND public.is_parent_of(zawodnik_id)
  );

DROP POLICY IF EXISTS absence_reports_delete_coach ON public.zgloszenia_nieobecnosci;
CREATE POLICY absence_reports_delete_coach
  ON public.zgloszenia_nieobecnosci
  FOR DELETE
  TO authenticated
  USING (public.is_player_team_coach(zawodnik_id));

-- ─────────────────────────────────────────────────────────────
-- 8. Zaproszenia: polityki dopuszczające rolę 'rodzic'
--    (poprzednie wersje dopuszczały tylko admin/trener)
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS team_invites_insert_admin ON public.druzyna_zaproszenia;
CREATE POLICY team_invites_insert_admin
  ON public.druzyna_zaproszenia
  FOR INSERT
  TO authenticated
  WITH CHECK (
    invited_by = auth.uid()
    AND (
      (
        -- Rodzica może zaprosić każdy członek kadry, ale tylko do
        -- zawodnika z tej samej drużyny.
        rola = 'rodzic'
        AND zawodnik_id IS NOT NULL
        AND public.team_role_is_member(druzyna_id)
        AND public.player_belongs_to_team(zawodnik_id, druzyna_id)
      )
      OR (
        rola = 'trener'
        AND public.team_role_is_manager(druzyna_id)
      )
      OR (
        rola = 'admin'
        AND EXISTS (
          SELECT 1 FROM public.druzyny d
          WHERE d.id = druzyna_id
            AND d.user_id = auth.uid()
        )
      )
    )
  );

DROP POLICY IF EXISTS team_invites_update_admin ON public.druzyna_zaproszenia;
CREATE POLICY team_invites_update_admin
  ON public.druzyna_zaproszenia
  FOR UPDATE
  TO authenticated
  USING (
    public.team_role_is_manager(druzyna_id)
    AND (
      rola IN ('trener', 'rodzic')
      OR EXISTS (
        SELECT 1 FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    public.team_role_is_manager(druzyna_id)
    AND (
      rola IN ('trener', 'rodzic')
      OR EXISTS (
        SELECT 1 FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS team_invites_delete_admin ON public.druzyna_zaproszenia;
CREATE POLICY team_invites_delete_admin
  ON public.druzyna_zaproszenia
  FOR DELETE
  TO authenticated
  USING (
    public.team_role_is_manager(druzyna_id)
    AND (
      rola IN ('trener', 'rodzic')
      OR EXISTS (
        SELECT 1 FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  );

-- ─────────────────────────────────────────────────────────────
-- 9. Podgląd zaproszenia (service_role) — teraz z danymi dziecka
-- ─────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.get_active_team_invite(text);
CREATE FUNCTION public.get_active_team_invite(p_token_hash text)
RETURNS TABLE (
  id uuid,
  druzyna_id uuid,
  email text,
  team_name text,
  rola text,
  zawodnik_id bigint,
  zawodnik_imie text,
  zawodnik_nazwisko text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    i.id,
    i.druzyna_id,
    i.email,
    d.nazwa,
    i.rola,
    i.zawodnik_id,
    z.imie,
    z.nazwisko
  FROM public.druzyna_zaproszenia i
  JOIN public.druzyny d ON d.id = i.druzyna_id
  LEFT JOIN public.zawodnicy z ON z.id = i.zawodnik_id
  WHERE p_token_hash ~ '^[a-f0-9]{64}$'
    AND i.token_hash = p_token_hash
    AND i.accepted_at IS NULL
    AND i.revoked_at IS NULL
    AND i.expires_at > now();
$$;

REVOKE ALL ON FUNCTION public.get_active_team_invite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_team_invite(text) TO service_role;

-- ─────────────────────────────────────────────────────────────
-- 10. Przyjęcie zaproszenia — obsługa rodzica, rodzeństwa i podwójnych ról
--     • rodzic: członkostwo 'rodzic' (nie nadpisuje 'trener'/'admin')
--       + wpis w zawodnik_opiekunowie (idempotentny → rodzeństwo działa)
--     • kadra: dotychczasowe zachowanie, ale rodzic może awansować na trenera
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.accept_team_invite(p_token_hash text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invite public.druzyna_zaproszenia%ROWTYPE;
  v_email text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Musisz być zalogowany, aby przyjąć zaproszenie.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_consents c
    WHERE c.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Zaakceptuj Regulamin i Politykę prywatności, aby kontynuować.';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Nieprawidłowy link zaproszenia.';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.druzyna_zaproszenia
  WHERE token_hash = p_token_hash
    AND accepted_at IS NULL
    AND revoked_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Zaproszenie wygasło, zostało cofnięte albo jest nieprawidłowe.';
  END IF;

  SELECT lower(u.email)
  INTO v_email
  FROM auth.users u
  WHERE u.id = auth.uid();

  IF v_email IS NULL OR v_email <> v_invite.email THEN
    RAISE EXCEPTION 'Zaloguj się na adres e-mail, na który wysłano zaproszenie.';
  END IF;

  IF v_invite.rola = 'rodzic' THEN
    IF v_invite.zawodnik_id IS NULL
      OR NOT public.player_belongs_to_team(v_invite.zawodnik_id, v_invite.druzyna_id) THEN
      RAISE EXCEPTION 'Zaproszenie nie wskazuje zawodnika tej drużyny.';
    END IF;

    -- ON CONFLICT: druga pociecha z tej samej drużyny nie wywala błędu,
    -- a trener, który jest też rodzicem, nie traci roli w kadrze.
    INSERT INTO public.druzyna_czlonkowie (druzyna_id, user_id, rola, email)
    VALUES (v_invite.druzyna_id, auth.uid(), 'rodzic', v_email)
    ON CONFLICT ON CONSTRAINT druzyna_czlonkowie_team_user_key DO NOTHING;

    INSERT INTO public.zawodnik_opiekunowie (zawodnik_id, user_id)
    VALUES (v_invite.zawodnik_id, auth.uid())
    ON CONFLICT ON CONSTRAINT zawodnik_opiekunowie_zawodnik_user_key DO NOTHING;
  ELSE
    IF EXISTS (
      SELECT 1
      FROM public.druzyna_czlonkowie m
      WHERE m.druzyna_id = v_invite.druzyna_id
        AND m.user_id = auth.uid()
        AND m.rola IN ('admin', 'trener')
    ) THEN
      RAISE EXCEPTION 'To konto należy już do tej drużyny.';
    END IF;

    -- Rodzic zaproszony dodatkowo do kadry awansuje z 'rodzic' na nową rolę.
    INSERT INTO public.druzyna_czlonkowie (druzyna_id, user_id, rola, email)
    VALUES (v_invite.druzyna_id, auth.uid(), v_invite.rola, v_email)
    ON CONFLICT ON CONSTRAINT druzyna_czlonkowie_team_user_key
    DO UPDATE SET rola = EXCLUDED.rola,
                  email = COALESCE(EXCLUDED.email, public.druzyna_czlonkowie.email);
  END IF;

  UPDATE public.druzyna_zaproszenia
  SET accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_invite.druzyna_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_team_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(text) TO authenticated;
