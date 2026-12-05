CREATE TABLE IF NOT EXISTS public.druzyna_czlonkowie (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  druzyna_id uuid REFERENCES public.druzyny(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  rola text DEFAULT 'trener',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT druzyna_czlonkowie_role_check
    CHECK (rola = ANY (ARRAY['admin'::text, 'trener'::text, 'rodzic'::text])),
  CONSTRAINT druzyna_czlonkowie_team_user_key UNIQUE (druzyna_id, user_id)
);

ALTER TABLE public.druzyna_czlonkowie
  ADD COLUMN IF NOT EXISTS email text;

ALTER TABLE public.treningi
  ADD COLUMN IF NOT EXISTS is_home boolean,
  ADD COLUMN IF NOT EXISTS wynik_gospodarzy integer,
  ADD COLUMN IF NOT EXISTS wynik_gosci integer;

ALTER TABLE public.zawodnicy
  ADD COLUMN IF NOT EXISTS has_consent boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS druzyna_czlonkowie_user_team_idx
  ON public.druzyna_czlonkowie (user_id, druzyna_id);

CREATE TABLE IF NOT EXISTS public.druzyna_zaproszenia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  druzyna_id uuid NOT NULL REFERENCES public.druzyny(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT druzyna_zaproszenia_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT druzyna_zaproszenia_token_hash_format CHECK (token_hash ~ '^[a-f0-9]{64}$')
);

CREATE INDEX IF NOT EXISTS druzyna_zaproszenia_team_created_idx
  ON public.druzyna_zaproszenia (druzyna_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.demo_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.get_active_team_invite(p_token_hash text)
RETURNS TABLE (
  id uuid,
  druzyna_id uuid,
  email text,
  team_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT i.id, i.druzyna_id, i.email, d.nazwa
  FROM public.druzyna_zaproszenia i
  JOIN public.druzyny d ON d.id = i.druzyna_id
  WHERE p_token_hash ~ '^[a-f0-9]{64}$'
    AND i.token_hash = p_token_hash
    AND i.accepted_at IS NULL
    AND i.revoked_at IS NULL
    AND i.expires_at > now();
$$;

ALTER TABLE public.druzyna_czlonkowie ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.druzyna_zaproszenia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.druzyna_czlonkowie FROM PUBLIC, anon;
REVOKE INSERT, UPDATE ON TABLE public.druzyna_czlonkowie FROM authenticated;
GRANT SELECT, DELETE ON TABLE public.druzyna_czlonkowie TO authenticated;
REVOKE ALL ON TABLE public.druzyna_zaproszenia FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.druzyna_zaproszenia TO authenticated;
REVOKE ALL ON TABLE public.demo_config FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.demo_config TO service_role;
REVOKE ALL ON FUNCTION public.get_active_team_invite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_team_invite(text) TO service_role;

CREATE OR REPLACE FUNCTION public.team_role_is_manager(team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id = team_id
        AND d.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.druzyna_czlonkowie m
      WHERE m.druzyna_id = team_id
        AND m.user_id = auth.uid()
        AND m.rola = 'admin'
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.team_role_is_member(team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id = team_id
        AND d.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.druzyna_czlonkowie m
      WHERE m.druzyna_id = team_id
        AND m.user_id = auth.uid()
        AND m.rola IN ('admin', 'trener')
    )
  );
$$;

REVOKE ALL ON FUNCTION public.team_role_is_manager(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.team_role_is_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_role_is_manager(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.team_role_is_member(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_team_owner_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Właściciela drużyny nie można zmienić.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_team_owner_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS prevent_team_owner_change ON public.druzyny;
CREATE TRIGGER prevent_team_owner_change
  BEFORE UPDATE OF user_id ON public.druzyny
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_team_owner_change();

DROP POLICY IF EXISTS "Admin zarzadza czlonkami" ON public.druzyna_czlonkowie;
DROP POLICY IF EXISTS "Widok czlonkow swojej druzyny" ON public.druzyna_czlonkowie;
CREATE POLICY team_members_select_self_or_admin
  ON public.druzyna_czlonkowie
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.team_role_is_manager(druzyna_id));
CREATE POLICY team_members_delete_admin
  ON public.druzyna_czlonkowie
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id) AND rola = 'trener');

DROP POLICY IF EXISTS druzyny_delete_own ON public.druzyny;
DROP POLICY IF EXISTS druzyny_insert_own ON public.druzyny;
DROP POLICY IF EXISTS druzyny_select_own ON public.druzyny;
DROP POLICY IF EXISTS druzyny_update_own ON public.druzyny;
DROP POLICY IF EXISTS "Widok druzyny dla czlonkow" ON public.druzyny;
CREATE POLICY teams_select_member
  ON public.druzyny
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_member(id));
CREATE POLICY teams_insert_owner
  ON public.druzyny
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY teams_update_admin
  ON public.druzyny
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_manager(id))
  WITH CHECK (public.team_role_is_manager(id));
CREATE POLICY teams_delete_admin
  ON public.druzyny
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_manager(id));

DROP POLICY IF EXISTS "Użytkownik widzi treningi swojej drużyny" ON public.treningi;
DROP POLICY IF EXISTS authenticated_select_treningi ON public.treningi;
DROP POLICY IF EXISTS trener_delete_treningi ON public.treningi;
DROP POLICY IF EXISTS trener_insert_treningi ON public.treningi;
DROP POLICY IF EXISTS trener_select_treningi ON public.treningi;
DROP POLICY IF EXISTS trener_update_treningi ON public.treningi;
CREATE POLICY training_select_member
  ON public.treningi
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));
CREATE POLICY training_insert_member
  ON public.treningi
  FOR INSERT
  TO authenticated
  WITH CHECK (public.team_role_is_member(druzyna_id));
CREATE POLICY training_update_member
  ON public.treningi
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id))
  WITH CHECK (public.team_role_is_member(druzyna_id));
CREATE POLICY training_delete_member
  ON public.treningi
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));

DROP POLICY IF EXISTS "Czlonkowie widza zawodnikow" ON public.zawodnicy;
DROP POLICY IF EXISTS "Trenerzy edytuja zawodnikow" ON public.zawodnicy;
DROP POLICY IF EXISTS authenticated_select_zawodnicy ON public.zawodnicy;
DROP POLICY IF EXISTS trener_delete_zawodnicy ON public.zawodnicy;
DROP POLICY IF EXISTS trener_insert_zawodnicy ON public.zawodnicy;
DROP POLICY IF EXISTS trener_select_zawodnicy ON public.zawodnicy;
DROP POLICY IF EXISTS trener_update_zawodnicy ON public.zawodnicy;
CREATE POLICY players_select_member
  ON public.zawodnicy
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));
CREATE POLICY players_insert_member
  ON public.zawodnicy
  FOR INSERT
  TO authenticated
  WITH CHECK (public.team_role_is_member(druzyna_id));
CREATE POLICY players_update_member
  ON public.zawodnicy
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id))
  WITH CHECK (public.team_role_is_member(druzyna_id));
CREATE POLICY players_delete_member
  ON public.zawodnicy
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));

DROP POLICY IF EXISTS "Trener dodaje obecności" ON public.obecnosc;
DROP POLICY IF EXISTS "Trener edytuje obecności swoich treningów" ON public.obecnosc;
DROP POLICY IF EXISTS "Trener usuwa obecności swoich treningów" ON public.obecnosc;
DROP POLICY IF EXISTS "Trener widzi obecności swoich treningów" ON public.obecnosc;
DROP POLICY IF EXISTS "Użytkownik widzi obecność swoich treningów" ON public.obecnosc;
DROP POLICY IF EXISTS authenticated_select_obecnosc ON public.obecnosc;
CREATE POLICY attendance_select_member
  ON public.obecnosc
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.treningi t
      JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
      WHERE t.id = obecnosc.trening_id
        AND z.id = obecnosc.zawodnik_id
        AND public.team_role_is_member(t.druzyna_id)
    )
  );
CREATE POLICY attendance_insert_member
  ON public.obecnosc
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.treningi t
      JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
      WHERE t.id = obecnosc.trening_id
        AND z.id = obecnosc.zawodnik_id
        AND public.team_role_is_member(t.druzyna_id)
    )
  );
CREATE POLICY attendance_update_member
  ON public.obecnosc
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.treningi t
      JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
      WHERE t.id = obecnosc.trening_id
        AND z.id = obecnosc.zawodnik_id
        AND public.team_role_is_member(t.druzyna_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.treningi t
      JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
      WHERE t.id = obecnosc.trening_id
        AND z.id = obecnosc.zawodnik_id
        AND public.team_role_is_member(t.druzyna_id)
    )
  );
CREATE POLICY attendance_delete_member
  ON public.obecnosc
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.treningi t
      JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
      WHERE t.id = obecnosc.trening_id
        AND z.id = obecnosc.zawodnik_id
        AND public.team_role_is_member(t.druzyna_id)
    )
  );

CREATE OR REPLACE FUNCTION public.zapisz_obecnosc_bezpiecznie(
  p_trening_id bigint,
  p_wpisy jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.treningi t
    WHERE t.id = p_trening_id
      AND public.team_role_is_member(t.druzyna_id)
  ) THEN
    RAISE EXCEPTION 'Brak uprawnień do edycji tego treningu.';
  END IF;

  INSERT INTO public.obecnosc (trening_id, zawodnik_id, status)
  SELECT
    p_trening_id,
    (item.value ->> 'zawodnik_id')::bigint,
    item.value ->> 'status'
  FROM jsonb_array_elements(p_wpisy) AS item(value)
  ON CONFLICT (trening_id, zawodnik_id)
  DO UPDATE SET status = EXCLUDED.status;
END;
$$;

REVOKE ALL ON FUNCTION public.zapisz_obecnosc_bezpiecznie(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zapisz_obecnosc_bezpiecznie(bigint, jsonb) TO authenticated;

DROP POLICY IF EXISTS team_invites_select_admin ON public.druzyna_zaproszenia;
DROP POLICY IF EXISTS team_invites_insert_admin ON public.druzyna_zaproszenia;
DROP POLICY IF EXISTS team_invites_update_admin ON public.druzyna_zaproszenia;
DROP POLICY IF EXISTS team_invites_delete_admin ON public.druzyna_zaproszenia;
CREATE POLICY team_invites_select_admin
  ON public.druzyna_zaproszenia
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id));
CREATE POLICY team_invites_insert_admin
  ON public.druzyna_zaproszenia
  FOR INSERT
  TO authenticated
  WITH CHECK (public.team_role_is_manager(druzyna_id) AND invited_by = auth.uid());
CREATE POLICY team_invites_update_admin
  ON public.druzyna_zaproszenia
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id))
  WITH CHECK (public.team_role_is_manager(druzyna_id));
CREATE POLICY team_invites_delete_admin
  ON public.druzyna_zaproszenia
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id));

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

  IF EXISTS (
    SELECT 1
    FROM public.druzyna_czlonkowie m
    WHERE m.druzyna_id = v_invite.druzyna_id
      AND m.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'To konto należy już do tej drużyny.';
  END IF;

  INSERT INTO public.druzyna_czlonkowie (druzyna_id, user_id, rola, email)
  VALUES (v_invite.druzyna_id, auth.uid(), 'trener', v_email);

  UPDATE public.druzyna_zaproszenia
  SET accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_invite.druzyna_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_team_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.reset_demo_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_demo_user_id uuid;
  v_team_id uuid;
  v_training_id bigint;
  v_week_offset integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('talent-demo-reset'));

  SELECT user_id
  INTO v_demo_user_id
  FROM public.demo_config
  WHERE singleton = true;

  IF v_demo_user_id IS NULL THEN
    RAISE EXCEPTION 'Konto demo nie jest skonfigurowane.';
  END IF;

  SELECT id
  INTO v_team_id
  FROM public.druzyny
  WHERE user_id = v_demo_user_id
  ORDER BY created_at, id
  LIMIT 1;

  DELETE FROM public.druzyny
  WHERE user_id = v_demo_user_id
    AND id IS DISTINCT FROM v_team_id;

  IF v_team_id IS NULL THEN
    INSERT INTO public.druzyny (user_id, nazwa, rocznik, kolor)
    VALUES (v_demo_user_id, 'Akademia Orłów U12', 2014, 'green')
    RETURNING id INTO v_team_id;
  ELSE
    DELETE FROM public.treningi WHERE druzyna_id = v_team_id;
    DELETE FROM public.zawodnicy WHERE druzyna_id = v_team_id;
    DELETE FROM public.druzyna_czlonkowie WHERE druzyna_id = v_team_id;
    DELETE FROM public.druzyna_zaproszenia WHERE druzyna_id = v_team_id;

    UPDATE public.druzyny
    SET nazwa = 'Akademia Orłów U12',
        rocznik = 2014,
        kolor = 'green',
        logo_url = NULL
    WHERE id = v_team_id;
  END IF;

  INSERT INTO public.zawodnicy
    (imie, nazwisko, rocznik, pozycja, numer, druzyna_id, has_consent)
  VALUES
    ('Marek', 'Lis', 2014, 'Bramkarz', 1, v_team_id, true),
    ('Oskar', 'Wójcik', 2014, 'Obrońca', 2, v_team_id, true),
    ('Kacper', 'Nowak', 2014, 'Obrońca', 4, v_team_id, true),
    ('Filip', 'Mazur', 2014, 'Obrońca', 5, v_team_id, true),
    ('Tymon', 'Krawczyk', 2014, 'Pomocnik', 6, v_team_id, true),
    ('Janek', 'Kowalski', 2014, 'Pomocnik', 8, v_team_id, true),
    ('Miłosz', 'Król', 2014, 'Pomocnik', 10, v_team_id, true),
    ('Igor', 'Pawlak', 2014, 'Pomocnik', 11, v_team_id, true),
    ('Leon', 'Dudek', 2014, 'Napastnik', 7, v_team_id, true),
    ('Antoni', 'Baran', 2014, 'Napastnik', 9, v_team_id, true);

  FOR v_week_offset IN SELECT generate_series(-56, 14, 7)
  LOOP
    INSERT INTO public.treningi
      (data, godzina, miejsce, typ, przeciwnik, notatki, cykl_id, user_id,
       druzyna_id, is_home, wynik_gospodarzy, wynik_gosci)
    VALUES (
      current_date + v_week_offset,
      '18:00',
      'Boisko treningowe',
      CASE WHEN mod(abs(v_week_offset), 28) = 0 THEN 'mecz' ELSE 'trening' END,
      CASE WHEN mod(abs(v_week_offset), 28) = 0 THEN 'Sokoły Gliwice' ELSE NULL END,
      NULL,
      NULL,
      v_demo_user_id,
      v_team_id,
      mod(v_week_offset, 2) = 0,
      NULL,
      NULL
    )
    RETURNING id INTO v_training_id;

    IF v_week_offset < 0 THEN
      INSERT INTO public.obecnosc (trening_id, zawodnik_id, status)
      SELECT
        v_training_id,
        players.id,
        CASE
          WHEN mod(players.slot + ((v_week_offset + 56) / 7), 7) = 0 THEN 'nieobecny'
          WHEN mod(players.slot + ((v_week_offset + 56) / 7), 7) = 1 THEN 'spozniony'
          ELSE 'obecny'
        END
      FROM (
        SELECT z.id, row_number() OVER (ORDER BY z.numer, z.id)::integer AS slot
        FROM public.zawodnicy z
        WHERE z.druzyna_id = v_team_id
      ) AS players;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_demo_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_demo_data() TO service_role;

DROP POLICY IF EXISTS "club-logos: insert own druzyna" ON storage.objects;
DROP POLICY IF EXISTS "club-logos: update own druzyna" ON storage.objects;
DROP POLICY IF EXISTS "club-logos: delete own druzyna" ON storage.objects;
DROP POLICY IF EXISTS "club-logos: authenticated insert" ON storage.objects;
DROP POLICY IF EXISTS "club-logos: authenticated update" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload 52d3dd_0" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload 52d3dd_1" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload 52d3dd_2" ON storage.objects;
CREATE POLICY "club-logos: insert admin team"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'club-logos'
    AND EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND public.team_role_is_manager(d.id)
    )
  );
CREATE POLICY "club-logos: update admin team"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'club-logos'
    AND EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND public.team_role_is_manager(d.id)
    )
  )
  WITH CHECK (
    bucket_id = 'club-logos'
    AND EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND public.team_role_is_manager(d.id)
    )
  );
CREATE POLICY "club-logos: delete admin team"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'club-logos'
    AND EXISTS (
      SELECT 1
      FROM public.druzyny d
      WHERE d.id::text = (storage.foldername(name))[1]
        AND public.team_role_is_manager(d.id)
    )
  );
