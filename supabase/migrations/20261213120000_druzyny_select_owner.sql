-- ═══════════════════════════════════════════════════════════════
-- Drużyny: bezpośredni SELECT właściciela (naprawa 42501)
-- ---------------------------------------------------------------
-- Objaw z produkcji: akcja `dodajDruzyna` robi
--   INSERT INTO druzyny (...) RETURNING id
-- czyli PostgREST wykonuje `INSERT ... RETURNING`, a RETURNING podlega
-- politykom SELECT. Na `public.druzyny` istniały tylko:
--   • teams_select_member  USING team_role_is_member(id)
--   • teams_select_parent  USING parent_has_team(id)
-- `team_role_is_member` jest funkcją STABLE, więc w obrębie TEGO SAMEGO
-- polecenia widzi snapshot sprzed INSERT-a i nie widzi świeżego wiersza.
-- Efekt: mimo poprawnego `teams_insert_owner` (user_id = auth.uid())
-- całe polecenie kończyło się `42501 new row violates row-level security
-- policy for table "druzyny"`.
--
-- Dodajemy addytywną politykę SELECT dla właściciela. Nie zastępuje ona
-- `teams_select_member` ani `teams_select_parent` — polityki SELECT łączą
-- się przez OR, więc członkowie i rodzice zachowują dotychczasowy dostęp.
--
-- Migracja jest idempotentna: można ją bezpiecznie uruchomić ponownie.
-- ═══════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS teams_select_owner ON public.druzyny;

CREATE POLICY teams_select_owner
  ON public.druzyny
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- W `20261026110026_init_schema.sql` trigger `set_user_id` był podpięty
-- tylko do `treningi` i `zawodnicy`. Na `druzyny` go brakowało, więc każdy
-- INSERT musiał podawać `user_id` ręcznie. Dopinamy go idempotentnie jako
-- siatkę bezpieczeństwa; aplikacja i tak przekazuje `user_id` jawnie.
DROP TRIGGER IF EXISTS trigger_set_user_id_druzyny ON public.druzyny;

CREATE TRIGGER trigger_set_user_id_druzyny
  BEFORE INSERT ON public.druzyny
  FOR EACH ROW
  EXECUTE FUNCTION public.set_user_id();

-- Jak sprawdzić po wdrożeniu:
--   select polname, pg_get_expr(polqual, polrelid) as using_expr
--   from pg_policy
--   where polrelid = 'public.druzyny'::regclass
--     and polname = 'teams_select_owner';
--   -- oczekiwane USING: (user_id = auth.uid())
--
--   select tgname
--   from pg_trigger
--   where tgrelid = 'public.druzyny'::regclass
--     and not tgisinternal;
--   -- oczekiwane: trigger_set_user_id_druzyny, prevent_team_owner_change
