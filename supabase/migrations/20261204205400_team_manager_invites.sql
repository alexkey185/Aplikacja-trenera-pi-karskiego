ALTER TABLE public.druzyna_zaproszenia
  ADD COLUMN IF NOT EXISTS rola text NOT NULL DEFAULT 'trener';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'druzyna_zaproszenia_rola_check'
      AND conrelid = 'public.druzyna_zaproszenia'::regclass
  ) THEN
    ALTER TABLE public.druzyna_zaproszenia
      ADD CONSTRAINT druzyna_zaproszenia_rola_check
      CHECK (rola IN ('admin', 'trener'));
  END IF;
END;
$$;

REVOKE UPDATE ON TABLE public.druzyna_zaproszenia FROM authenticated;
GRANT UPDATE (revoked_at) ON TABLE public.druzyna_zaproszenia TO authenticated;

DROP POLICY IF EXISTS team_members_delete_admin ON public.druzyna_czlonkowie;
CREATE POLICY team_members_delete_admin
  ON public.druzyna_czlonkowie
  FOR DELETE
  TO authenticated
  USING (
    (rola = 'trener' AND public.team_role_is_manager(druzyna_id))
    OR (
      rola = 'admin'
      AND user_id IS DISTINCT FROM auth.uid()
      AND EXISTS (
        SELECT 1
        FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS team_invites_insert_admin ON public.druzyna_zaproszenia;
CREATE POLICY team_invites_insert_admin
  ON public.druzyna_zaproszenia
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.team_role_is_manager(druzyna_id)
    AND invited_by = auth.uid()
    AND (
      rola = 'trener'
      OR (
        rola = 'admin'
        AND EXISTS (
          SELECT 1
          FROM public.druzyny d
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
      rola = 'trener'
      OR EXISTS (
        SELECT 1
        FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    public.team_role_is_manager(druzyna_id)
    AND (
      rola = 'trener'
      OR EXISTS (
        SELECT 1
        FROM public.druzyny d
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
      rola = 'trener'
      OR EXISTS (
        SELECT 1
        FROM public.druzyny d
        WHERE d.id = druzyna_id
          AND d.user_id = auth.uid()
      )
    )
  );

DROP FUNCTION IF EXISTS public.get_active_team_invite(text);
CREATE FUNCTION public.get_active_team_invite(p_token_hash text)
RETURNS TABLE (
  id uuid,
  druzyna_id uuid,
  email text,
  team_name text,
  rola text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT i.id, i.druzyna_id, i.email, d.nazwa, i.rola
  FROM public.druzyna_zaproszenia i
  JOIN public.druzyny d ON d.id = i.druzyna_id
  WHERE p_token_hash ~ '^[a-f0-9]{64}$'
    AND i.token_hash = p_token_hash
    AND i.accepted_at IS NULL
    AND i.revoked_at IS NULL
    AND i.expires_at > now();
$$;

REVOKE ALL ON FUNCTION public.get_active_team_invite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_team_invite(text) TO service_role;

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
  VALUES (v_invite.druzyna_id, auth.uid(), v_invite.rola, v_email);

  UPDATE public.druzyna_zaproszenia
  SET accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_invite.druzyna_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_team_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(text) TO authenticated;
