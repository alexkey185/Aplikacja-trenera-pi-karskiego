-- Okresy wolne od treningów (wakacje, ferie, przerwa świąteczna).
--
-- Potrzeba z boiska: w lipcu drużyna nie trenuje, ale kalendarz „pusty”
-- wygląda jak brak planu. Trener zaznacza zakres dni, a kalendarz maluje go
-- na pomarańczowo — widać, że przerwa jest świadoma, a nie zapomniana.
-- Dodatkowo statystyki frekwencji nie liczą dni z okresu wolnego jako
-- „brakujących treningów”.
CREATE TABLE IF NOT EXISTS public.okresy_wolne (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  druzyna_id uuid NOT NULL REFERENCES public.druzyny(id) ON DELETE CASCADE,
  nazwa text NOT NULL,
  od date NOT NULL,
  -- Kolumna celowo `do_dnia`, nie `do`: `do` jest słowem kluczowym i w JS
  -- trzeba by pisać `okres["do"]` zamiast `okres.do`.
  do_dnia date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT okresy_wolne_zakres_check CHECK (do_dnia >= od),
  CONSTRAINT okresy_wolne_nazwa_check CHECK (length(btrim(nazwa)) BETWEEN 1 AND 80)
);


CREATE INDEX IF NOT EXISTS okresy_wolne_druzyna_od_idx
  ON public.okresy_wolne (druzyna_id, od);

ALTER TABLE public.okresy_wolne ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.okresy_wolne FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.okresy_wolne TO authenticated;

-- Odczyt dla każdego członka drużyny (trener, kierownik, rodzic z podglądem
-- kalendarza), zapis tylko dla trenerów i kierowników — tak jak przy treningach.
DROP POLICY IF EXISTS okresy_wolne_select_member ON public.okresy_wolne;
CREATE POLICY okresy_wolne_select_member
  ON public.okresy_wolne
  FOR SELECT
  TO authenticated
  USING (public.team_role_is_member(druzyna_id) OR public.parent_has_team(druzyna_id));

DROP POLICY IF EXISTS okresy_wolne_insert_coach ON public.okresy_wolne;
CREATE POLICY okresy_wolne_insert_coach
  ON public.okresy_wolne
  FOR INSERT
  TO authenticated
  WITH CHECK (public.team_role_is_member(druzyna_id));

DROP POLICY IF EXISTS okresy_wolne_update_coach ON public.okresy_wolne;
CREATE POLICY okresy_wolne_update_coach
  ON public.okresy_wolne
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id))
  WITH CHECK (public.team_role_is_member(druzyna_id));

DROP POLICY IF EXISTS okresy_wolne_delete_coach ON public.okresy_wolne;
CREATE POLICY okresy_wolne_delete_coach
  ON public.okresy_wolne
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_member(druzyna_id));
