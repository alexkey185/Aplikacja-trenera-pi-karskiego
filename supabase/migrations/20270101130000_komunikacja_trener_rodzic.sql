-- ═══════════════════════════════════════════════════════════════════════════════
-- Komunikacja trener → rodzic (jednokierunkowa): ogłoszenia drużyny,
-- dopiska przy deklaracji obecności i twarde limity powodów.
--
-- Krok 0 (audyt) pokazał, że część modelu już jest w bazie po migracji
-- `20261231120000_sprint_b_push_rodzic_odwolane.sql` (status „odwołane”,
-- przypomnienie crona, RPC pomijające odwołane zajęcia). Ta migracja dokłada
-- WYŁĄCZNIE brakujące elementy i niczego nie dubluje:
--
--   1. `treningi.powod_odwolania` — brakujący `CHECK` na 120 znaków (kolumna
--      istnieje od 2026-12-31, limit pilnował dotąd tylko Zod).
--   2. `deklaracje_obecnosci.notatka` — krótka dopiska rodzica (max 100 znaków).
--   3. `public.ogloszenia` — kompaktowe ogłoszenia drużyny (bez komentarzy,
--      bez „nieprzeczytanych”, bez czatu): kadra pisze, rodzice czytają.
--
-- Profil kadry (numer telefonu + zgoda na pokazywanie go rodzicom) NIE dostaje
-- tabeli: w tym repo dane profilu (imię, nazwisko) trzyma
-- `auth.users.raw_user_meta_data` (`lib/profil.ts`), więc telefon i przełącznik
-- zgody idą tą samą drogą (`telefon_kontaktowy`, `pokazuj_telefon_rodzicom`
-- w metadanych użytkownika). Rodzic czyta numer przez `service_role`
-- w `lib/trener-kontakt.ts` i tylko przy `pokazuj_telefon_rodzicom = true`.
--
-- Wszystko idempotentne (`IF NOT EXISTS`, `DROP … IF EXISTS`), więc ponowne
-- uruchomienie nie psuje bazy. Po wgraniu: `npm run types:db`.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Limit długości powodu odwołania (CHECK, nie tylko Zod) ────────────────

-- Najpierw przycinamy ewentualne zbyt długie wpisy (sprzed limitu w Zod),
-- inaczej dodanie ograniczenia wywaliłoby się na istniejących danych.
UPDATE public.treningi
   SET powod_odwolania = left(btrim(powod_odwolania), 120)
 WHERE powod_odwolania IS NOT NULL
   AND char_length(powod_odwolania) > 120;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'treningi_powod_odwolania_dlugosc_check'
       AND conrelid = 'public.treningi'::regclass
  ) THEN
    ALTER TABLE public.treningi
      ADD CONSTRAINT treningi_powod_odwolania_dlugosc_check
      CHECK (powod_odwolania IS NULL OR char_length(powod_odwolania) <= 120);
  END IF;
END
$$;

-- ── 2. Krótka dopiska rodzica przy deklaracji obecności ─────────────────────

ALTER TABLE public.deklaracje_obecnosci
  ADD COLUMN IF NOT EXISTS notatka text NULL;

COMMENT ON COLUMN public.deklaracje_obecnosci.notatka IS
  'Opcjonalna dopiska rodzica do deklaracji (max 100 znaków), np. „Odbierze dziadek”. Widzi ją trener na liście obecności.';

UPDATE public.deklaracje_obecnosci
   SET notatka = left(btrim(notatka), 100)
 WHERE notatka IS NOT NULL
   AND char_length(notatka) > 100;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'deklaracje_obecnosci_notatka_dlugosc_check'
       AND conrelid = 'public.deklaracje_obecnosci'::regclass
  ) THEN
    ALTER TABLE public.deklaracje_obecnosci
      ADD CONSTRAINT deklaracje_obecnosci_notatka_dlugosc_check
      CHECK (notatka IS NULL OR char_length(notatka) <= 100);
  END IF;
END
$$;

-- ── 3. Ogłoszenia drużyny (jednokierunkowe: kadra pisze, rodzic czyta) ──────

CREATE TABLE IF NOT EXISTS public.ogloszenia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  druzyna_id uuid NOT NULL REFERENCES public.druzyny(id) ON DELETE CASCADE,
  autor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tresc text NOT NULL,
  -- NULL = ogłoszenie bez terminu ważności; data w przeszłości = nieaktywne.
  wygasa_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ogloszenia_tresc_check CHECK (char_length(btrim(tresc)) BETWEEN 1 AND 280)
);

COMMENT ON TABLE public.ogloszenia IS
  'Kompaktowe ogłoszenia drużyny: kadra (admin/trener) pisze, rodzice czytają aktywne (wygasa_at IS NULL OR wygasa_at > now()). Bez komentarzy i bez „nieprzeczytanych”.';

CREATE INDEX IF NOT EXISTS ogloszenia_druzyna_created_idx
  ON public.ogloszenia (druzyna_id, created_at DESC);

ALTER TABLE public.ogloszenia ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ogloszenia FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON TABLE public.ogloszenia TO authenticated;

-- Kadra widzi wszystkie ogłoszenia swojej drużyny (także wygasłe — po to,
-- żeby mogła je usunąć), rodzic wyłącznie aktywne.
DROP POLICY IF EXISTS ogloszenia_select_kadra ON public.ogloszenia;
CREATE POLICY ogloszenia_select_kadra
  ON public.ogloszenia
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));

DROP POLICY IF EXISTS ogloszenia_select_rodzic ON public.ogloszenia;
CREATE POLICY ogloszenia_select_rodzic
  ON public.ogloszenia
  FOR SELECT
  TO authenticated
  USING (
    public.parent_has_team(druzyna_id)
    AND (wygasa_at IS NULL OR wygasa_at > now())
  );

DROP POLICY IF EXISTS ogloszenia_insert_kadra ON public.ogloszenia;
CREATE POLICY ogloszenia_insert_kadra
  ON public.ogloszenia
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.team_role_is_member(druzyna_id)
    AND autor_id = auth.uid()
  );

DROP POLICY IF EXISTS ogloszenia_delete_kadra ON public.ogloszenia;
CREATE POLICY ogloszenia_delete_kadra
  ON public.ogloszenia
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));

NOTIFY pgrst, 'reload schema';
