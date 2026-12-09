-- ═══════════════════════════════════════════════════════════════════════════════
-- Zaproszenie dla rodzica bez adresu e-mail — numer telefonu jako kanał dostawy
--
-- Po co: trener zna numer rodzica (`zawodnicy.kontakt_rodzica`), a nie jego
-- adres e-mail. Do tej pory `druzyna_zaproszenia.email` był NOT NULL, a
-- `accept_team_invite` porównywał go z `auth.users.email` — bez wpisanego
-- e-maila nie dało się więc w ogóle wystawić zaproszenia, a „wyślij na
-- WhatsApp” wysyłało samą instrukcję instalacji (rodzic zostawał z kontem
-- bez powiązania z dzieckiem).
--
-- Co się zmienia (i tylko to):
--   * `email` może być NULL, dochodzi `telefon` (E.164 bez „+”, dokładnie tak,
--     jak zwraca `normalizujNumer()` z `lib/whatsapp.ts`); wymagane jest
--     **przynajmniej jedno** z nich (CHECK),
--   * `get_active_team_invite` zwraca dodatkowo `telefon`, żeby strona
--     zaproszenia mogła pokazać rodzicowi jego zamaskowany numer
--     („+48 600 ••• •20”) zamiast adresu e-mail, którego nie ma,
--   * `accept_team_invite` porównuje e-mail **wyłącznie wtedy**, gdy
--     zaproszenie ma e-mail. Przy zaproszeniu „na numer” uprawnieniem jest sam
--     token (32 losowe bajty, 7 dni, jednorazowy, cofalny przez trenera) —
--     dokładnie jak w magic linku. Adres z konta rodzica nadal ląduje
--     w `druzyna_czlonkowie.email`, więc trener widzi, kto przyjął zaproszenie.
--
-- Czego ten plik NIE zmienia: logiki zgód RODO, polityk RLS na
-- `druzyna_zaproszenia` (pracują na wierszach, nie na kolumnach) i zachowania
-- zaproszeń do kadry (te zawsze mają e-mail).
--
-- Uwaga wykonawcza: zmiana zwracanych kolumn to zmiana typu wyniku, więc
-- `get_active_team_invite` jest `DROP` + `CREATE` (jak w `20261206120000`);
-- `CREATE OR REPLACE` by tu nie przeszedł.
--
-- Jak sprawdzić po wdrożeniu:
--   select column_name, is_nullable from information_schema.columns
--   where table_schema = 'public' and table_name = 'druzyna_zaproszenia'
--     and column_name in ('email','telefon');
--   -- oczekiwane: email YES, telefon YES
--
--   select conname from pg_constraint
--   where conrelid = 'public.druzyna_zaproszenia'::regclass
--     and contype = 'c';
--   -- oczekiwane m.in. druzyna_zaproszenia_kontakt_check,
--   --             druzyna_zaproszenia_telefon_format
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Kolumny: e-mail opcjonalny, telefon obok ──────────────────────────────

ALTER TABLE public.druzyna_zaproszenia
  ALTER COLUMN email DROP NOT NULL;

ALTER TABLE public.druzyna_zaproszenia
  ADD COLUMN IF NOT EXISTS telefon text;

-- Wymagane przynajmniej jedno z dwóch — inaczej powstałoby zaproszenie,
-- którego nie da się ani zweryfikować, ani dostarczyć.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.druzyna_zaproszenia'::regclass
      AND conname = 'druzyna_zaproszenia_kontakt_check'
  ) THEN
    ALTER TABLE public.druzyna_zaproszenia
      ADD CONSTRAINT druzyna_zaproszenia_kontakt_check
      CHECK (email IS NOT NULL OR telefon IS NOT NULL);
  END IF;
END;
$$;

-- Ten sam format, który produkuje `normalizujNumer()`: same cyfry, 9–15.
-- Dzięki temu trener nie zapisze „600 100 200” jedną ścieżką, a „+48600100200”
-- drugą i nie powstaną dwa „różne” zaproszenia na ten sam numer.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.druzyna_zaproszenia'::regclass
      AND conname = 'druzyna_zaproszenia_telefon_format'
  ) THEN
    ALTER TABLE public.druzyna_zaproszenia
      ADD CONSTRAINT druzyna_zaproszenia_telefon_format
      CHECK (telefon IS NULL OR telefon ~ '^[0-9]{9,15}$');
  END IF;
END;
$$;

-- ── 2. Podgląd zaproszenia: dokładamy numer ──────────────────────────────────
-- Wołane wyłącznie z `service_role` (strona `/zaproszenia/[token]`), więc
-- `telefon` nie wycieka do klienta anonowego.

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
  zawodnik_nazwisko text,
  telefon text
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
    z.nazwisko,
    i.telefon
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

-- ── 3. Przyjęcie zaproszenia: e-mail sprawdzamy tylko, gdy jest ──────────────
-- Reszta ciała 1:1 z `20261206140000` — zmienia się wyłącznie warunek przy
-- `v_email`. Gdy zaproszenie nie ma e-maila, `v_email` nadal czytamy z konta,
-- bo trafia do `druzyna_czlonkowie.email` (trener widzi, kto dołączył).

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

  -- Zaproszenie „na numer” nie ma e-maila — wtedy autoryzuje sam token
  -- (posiadacz linku dostał go WhatsAppem na numer z karty zawodnika).
  IF v_invite.email IS NOT NULL THEN
    IF v_email IS NULL OR v_email <> v_invite.email THEN
      RAISE EXCEPTION 'Zaloguj się na adres e-mail, na który wysłano zaproszenie.';
    END IF;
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
