-- ─────────────────────────────────────────────────────────────
-- Naprawa brakujących constraintów na druzyna_czlonkowie
--
-- Tabela powstała przed migracją 20261204152000, więc użyte tam
-- `CREATE TABLE IF NOT EXISTS` nie dodało zadeklarowanych
-- constraintów. Efekt: funkcja accept_team_invite robiła
-- `ON CONFLICT ON CONSTRAINT druzyna_czlonkowie_team_user_key`
-- i padała z błędem:
--   constraint "druzyna_czlonkowie_team_user_key" for table
--   "druzyna_czlonkowie" does not exist
-- (czyli "Połącz z kontem dziecka" nie działało).
--
-- Uruchom w Supabase → SQL Editor (jeden raz).
-- Skrypt jest idempotentny — można go puścić ponownie.
-- ─────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.druzyna_czlonkowie'::regclass
      AND conname = 'druzyna_czlonkowie_team_user_key'
  ) THEN
    ALTER TABLE public.druzyna_czlonkowie
      ADD CONSTRAINT druzyna_czlonkowie_team_user_key
      UNIQUE (druzyna_id, user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.druzyna_czlonkowie'::regclass
      AND conname = 'druzyna_czlonkowie_role_check'
  ) THEN
    ALTER TABLE public.druzyna_czlonkowie
      ADD CONSTRAINT druzyna_czlonkowie_role_check
      CHECK (rola = ANY (ARRAY['admin'::text, 'trener'::text, 'rodzic'::text]));
  END IF;

  -- Dla pewności: ten sam problem mógł dotyczyć tabeli opiekunów.
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.zawodnik_opiekunowie'::regclass
      AND conname = 'zawodnik_opiekunowie_zawodnik_user_key'
  ) THEN
    ALTER TABLE public.zawodnik_opiekunowie
      ADD CONSTRAINT zawodnik_opiekunowie_zawodnik_user_key
      UNIQUE (zawodnik_id, user_id);
  END IF;
END $$;

-- Weryfikacja po wgraniu:
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid IN ('public.druzyna_czlonkowie'::regclass,
--                    'public.zawodnik_opiekunowie'::regclass)
-- ORDER BY conname;
