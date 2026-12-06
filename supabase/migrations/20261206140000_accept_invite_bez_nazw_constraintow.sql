-- ─────────────────────────────────────────────────────────────
-- accept_team_invite bez zależności od nazw constraintów
--
-- Poprzednia wersja funkcji robiła:
--   ON CONFLICT ON CONSTRAINT druzyna_czlonkowie_team_user_key
-- Takie odwołanie działa TYLKO wtedy, gdy constraint ma dokładnie
-- tę nazwę. Na produkcji unikalność istnieje, ale powstała jako
-- nazwa domyślna (`druzyna_czlonkowie_druzyna_id_user_id_key`),
-- więc każde przyjęcie zaproszenia kończyło się błędem:
--   42704: constraint "druzyna_czlonkowie_team_user_key" ... does not exist
-- („Połącz z kontem dziecka” nie działało).
--
-- Wersja poniżej używa celu kolumnowego `ON CONFLICT (kolumny)`,
-- który Postgres dopasowuje do dowolnego unikalnego indeksu na tych
-- kolumnach — niezależnie od jego nazwy. Nic nie trzeba zmieniać
-- w schemacie: unikalność na obu parach kolumn już istnieje.
--
-- Uruchom w Supabase → SQL Editor (jeden raz). Skrypt jest idempotentny:
-- CREATE OR REPLACE FUNCTION można puścić ponownie.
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

    -- ON CONFLICT po kolumnach: druga pociecha z tej samej drużyny nie
    -- wywala błędu, a trener, który jest też rodzicem, nie traci roli.
    INSERT INTO public.druzyna_czlonkowie (druzyna_id, user_id, rola, email)
    VALUES (v_invite.druzyna_id, auth.uid(), 'rodzic', v_email)
    ON CONFLICT (druzyna_id, user_id) DO NOTHING;

    INSERT INTO public.zawodnik_opiekunowie (zawodnik_id, user_id)
    VALUES (v_invite.zawodnik_id, auth.uid())
    ON CONFLICT (zawodnik_id, user_id) DO NOTHING;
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
    ON CONFLICT (druzyna_id, user_id)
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

-- Weryfikacja po wgraniu — obie pary kolumn muszą mieć unikalny indeks
-- (nazwa nie ma znaczenia, ale dobrze wiedzieć, jaka jest):
-- SELECT c.conname, c.contype, pg_get_constraintdef(c.oid)
-- FROM pg_constraint c
-- WHERE c.conrelid IN ('public.druzyna_czlonkowie'::regclass,
--                      'public.zawodnik_opiekunowie'::regclass)
--   AND c.contype IN ('u', 'p')
-- ORDER BY c.conname;
