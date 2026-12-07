-- ═══════════════════════════════════════════════════════════════
-- Deklaracje obecności (obecny / nieobecny).
--
-- Zastępują flow „zgłoszenie nieobecności → decyzja trenera”: rodzic
-- mówi jednym kliknięciem, czy dziecko będzie na zajęciach, a trener
-- widzi wyłącznie licznik zgłoszeń. Nie ma już akceptacji ani odrzucania.
--
-- Jeden wiersz na parę (trening, zawodnik):
--  • zmiana zdania  → UPDATE,
--  • rezygnacja     → DELETE (powrót do stanu neutralnego).
--
-- Historia zgłoszeń (`zgloszenia_nieobecnosci`) zostaje w bazie —
-- nowe funkcje jej nie czytają ani nie zapisują.
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.deklaracje_obecnosci (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trening_id bigint NOT NULL REFERENCES public.treningi(id) ON DELETE CASCADE,
  zawodnik_id bigint NOT NULL REFERENCES public.zawodnicy(id) ON DELETE CASCADE,
  zglaszajacy_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL,
  powod text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deklaracje_obecnosci_status_check
    CHECK (status IN ('obecny', 'nieobecny')),
  CONSTRAINT deklaracje_obecnosci_powod_check
    CHECK (powod IS NULL OR powod IN ('choroba', 'wyjazd', 'sprawy_rodzinne', 'inne')),
  CONSTRAINT deklaracje_obecnosci_trening_zawodnik_key UNIQUE (trening_id, zawodnik_id)
);

CREATE INDEX IF NOT EXISTS deklaracje_obecnosci_trening_idx
  ON public.deklaracje_obecnosci (trening_id);

CREATE INDEX IF NOT EXISTS deklaracje_obecnosci_zawodnik_idx
  ON public.deklaracje_obecnosci (zawodnik_id, created_at DESC);

ALTER TABLE public.deklaracje_obecnosci ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.deklaracje_obecnosci FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.deklaracje_obecnosci TO authenticated;

-- ─────────────────────────────────────────────────────────────
-- Funkcja pomocnicza dla RLS
--   Czy zawodnik gra w drużynie, do której należy wydarzenie?
--   SECURITY DEFINER, żeby polityka nie musiała czytać `treningi`
--   przez RLS (rodzic widzi tylko treningi swojej drużyny).
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.player_in_event_team(p_zawodnik_id bigint, p_trening_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.treningi t
    JOIN public.zawodnicy z ON z.druzyna_id = t.druzyna_id
    WHERE t.id = p_trening_id
      AND z.id = p_zawodnik_id
  );
$$;

REVOKE ALL ON FUNCTION public.player_in_event_team(bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.player_in_event_team(bigint, bigint) TO authenticated;

-- ─────────────────────────────────────────────────────────────
-- Polityki: rodzic zarządza deklaracjami własnych dzieci,
-- kadra drużyny widzi je w trybie tylko do odczytu.
-- ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS deklaracje_select ON public.deklaracje_obecnosci;
CREATE POLICY deklaracje_select
  ON public.deklaracje_obecnosci
  FOR SELECT
  TO authenticated
  USING (public.is_parent_of(zawodnik_id) OR public.is_player_team_coach(zawodnik_id));

DROP POLICY IF EXISTS deklaracje_insert_parent ON public.deklaracje_obecnosci;
CREATE POLICY deklaracje_insert_parent
  ON public.deklaracje_obecnosci
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_parent_of(zawodnik_id)
    AND public.player_in_event_team(zawodnik_id, trening_id)
    AND zglaszajacy_id = auth.uid()
  );

DROP POLICY IF EXISTS deklaracje_update_parent ON public.deklaracje_obecnosci;
CREATE POLICY deklaracje_update_parent
  ON public.deklaracje_obecnosci
  FOR UPDATE
  TO authenticated
  USING (public.is_parent_of(zawodnik_id))
  WITH CHECK (
    public.is_parent_of(zawodnik_id)
    AND zglaszajacy_id = auth.uid()
  );

DROP POLICY IF EXISTS deklaracje_delete_parent ON public.deklaracje_obecnosci;
CREATE POLICY deklaracje_delete_parent
  ON public.deklaracje_obecnosci
  FOR DELETE
  TO authenticated
  USING (public.is_parent_of(zawodnik_id));
