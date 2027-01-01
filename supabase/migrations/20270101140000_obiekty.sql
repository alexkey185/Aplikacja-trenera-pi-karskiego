-- ═══════════════════════════════════════════════════════════════════════════════
-- Baza adresów obiektów sportowych (`public.obiekty`) + powiązanie wydarzenia
-- z obiektem (`treningi.obiekt_id`).
--
-- Po co: trener wpisywał „Boisko Orlik” ręcznie przy każdym wydarzeniu, więc
-- nazwa i adres rozjeżdżały się między treningami. Kierownik drużyny zakłada
-- listę obiektów raz, a trener wybiera ją z podpowiedzi w formularzu (albo
-- dalej wpisuje własny tekst).
--
-- Zasady:
--   * Zapis obiektów wyłącznie dla WŁAŚCICIELA i roli `admin`
--     (`team_role_is_manager`); rola `trener` i `rodzic` tylko czytają.
--   * Odczyt dla wszystkich członków drużyny (`team_role_is_member` obejmuje
--     właściciela, `admin` i `trener`) ORAZ dla rodzica (`parent_has_team` —
--     członkostwo z rolą 'rodzic' + opieka nad zawodnikiem tej drużyny).
--   * `treningi.miejsce` ZOSTAJE — obiekt jest wygodą, nie nowym źródłem nazwy:
--     historyczne treningi po usunięciu obiektu zachowują zapisany tekst
--     (`ON DELETE SET NULL` na `obiekt_id`, `miejsce` nietknięte).
--
-- Wszystko idempotentne (`IF NOT EXISTS`, `DROP … IF EXISTS`), więc ponowne
-- uruchomienie nie psuje bazy. Po wgraniu: `npm run types:db`.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Tabela obiektów ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.obiekty (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  druzyna_id uuid NOT NULL REFERENCES public.druzyny(id) ON DELETE CASCADE,
  nazwa text NOT NULL,
  adres text NULL,
  -- Wyłącznie https:// — link z formularza ląduje w `<a href>` u rodzica,
  -- więc `javascript:` i `http:` (mixed content) nie mają prawa wejść.
  maps_url text NULL,
  notatki text NULL,
  czy_domowy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT obiekty_nazwa_dlugosc_check CHECK (char_length(btrim(nazwa)) BETWEEN 2 AND 80),
  CONSTRAINT obiekty_adres_dlugosc_check CHECK (adres IS NULL OR char_length(btrim(adres)) <= 200),
  CONSTRAINT obiekty_maps_url_check CHECK (
    maps_url IS NULL
    OR (char_length(btrim(maps_url)) <= 500 AND maps_url ~* '^https://')
  ),
  CONSTRAINT obiekty_notatki_dlugosc_check CHECK (notatki IS NULL OR char_length(notatki) <= 500)
);

COMMENT ON TABLE public.obiekty IS
  'Baza adresów obiektów sportowych drużyny. Zapisuje kierownik (właściciel / admin), czyta cała drużyna i rodzice.';

COMMENT ON COLUMN public.obiekty.czy_domowy IS
  'Obiekt domowy drużyny — w podpowiedziach formularza wydarzenia idzie na górę listy.';

-- Jedna nazwa obiektu w drużynie, bez względu na wielkość liter i spacje
-- z przodu/końca („Orlik” i „ orlik ” to ten sam obiekt).
CREATE UNIQUE INDEX IF NOT EXISTS obiekty_druzyna_nazwa_unique_idx
  ON public.obiekty (druzyna_id, lower(trim(nazwa)));

CREATE INDEX IF NOT EXISTS obiekty_druzyna_idx
  ON public.obiekty (druzyna_id);

-- ── 2. `updated_at` (ten sam wzorzec co `obecnosc_znacznik_zapisu`) ──────────

CREATE OR REPLACE FUNCTION public.obiekty_znacznik_zapisu()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS obiekty_znacznik_zapisu ON public.obiekty;

CREATE TRIGGER obiekty_znacznik_zapisu
  BEFORE UPDATE ON public.obiekty
  FOR EACH ROW
  EXECUTE FUNCTION public.obiekty_znacznik_zapisu();

-- Funkcja triggerowa nie jest wywoływana z API — odbieramy EXECUTE, żeby nie
-- wisiała jako dodatkowy punkt wejścia.
REVOKE ALL ON FUNCTION public.obiekty_znacznik_zapisu() FROM PUBLIC, anon;

-- ── 3. RLS ───────────────────────────────────────────────────────────────────

ALTER TABLE public.obiekty ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.obiekty FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.obiekty TO authenticated;

-- Odczyt: kadra (`team_role_is_member` = właściciel, `admin`, `trener`)
-- oraz rodzic (`parent_has_team` = rola 'rodzic' + opieka nad zawodnikiem
-- tej drużyny). `team_role_is_member` NIE obejmuje roli 'rodzic', dlatego
-- warunek jest sumą obu funkcji — bez niej rodzic nie zobaczyłby adresu
-- obiektu w kalendarzu.
DROP POLICY IF EXISTS obiekty_select_druzyna ON public.obiekty;
CREATE POLICY obiekty_select_druzyna
  ON public.obiekty
  FOR SELECT
  TO authenticated
  USING (
    public.team_role_is_member(druzyna_id)
    OR public.parent_has_team(druzyna_id)
  );

DROP POLICY IF EXISTS obiekty_insert_kierownik ON public.obiekty;
CREATE POLICY obiekty_insert_kierownik
  ON public.obiekty
  FOR INSERT
  TO authenticated
  WITH CHECK (public.team_role_is_manager(druzyna_id));

DROP POLICY IF EXISTS obiekty_update_kierownik ON public.obiekty;
CREATE POLICY obiekty_update_kierownik
  ON public.obiekty
  FOR UPDATE
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id))
  WITH CHECK (public.team_role_is_manager(druzyna_id));

DROP POLICY IF EXISTS obiekty_delete_kierownik ON public.obiekty;
CREATE POLICY obiekty_delete_kierownik
  ON public.obiekty
  FOR DELETE
  TO authenticated
  USING (public.team_role_is_manager(druzyna_id));

-- ── 4. Powiązanie wydarzenia z obiektem ──────────────────────────────────────

-- `treningi.miejsce` zostaje bez zmian (żadnego backfillu): obiekt to wygoda
-- wyboru, a nie nowe źródło nazwy miejsca.
ALTER TABLE public.treningi
  ADD COLUMN IF NOT EXISTS obiekt_id uuid NULL REFERENCES public.obiekty(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS treningi_obiekt_id_idx
  ON public.treningi (obiekt_id)
  WHERE obiekt_id IS NOT NULL;

-- ── 5. Spójność drużyny: obiekt i wydarzenie muszą być z tej samej drużyny ───
--
-- RLS na `public.obiekty` ukrywa obiekt z obcej drużyny przed wkładającym
-- (`EXISTS` zwróci wtedy false), więc trigger jest drugą, twardą linią obrony
-- przed parą (wydarzenie drużyny A, obiekt drużyny B) — także dla
-- `service_role`, które omija RLS.

CREATE OR REPLACE FUNCTION public.treningi_obiekt_spojnosc()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.obiekt_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.obiekty o
      WHERE o.id = NEW.obiekt_id
        AND o.druzyna_id = NEW.druzyna_id
    ) THEN
      RAISE EXCEPTION 'Obiekt nie należy do drużyny tego wydarzenia.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.treningi_obiekt_spojnosc() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS treningi_obiekt_spojnosc ON public.treningi;

CREATE TRIGGER treningi_obiekt_spojnosc
  BEFORE INSERT OR UPDATE OF obiekt_id, druzyna_id ON public.treningi
  FOR EACH ROW
  EXECUTE FUNCTION public.treningi_obiekt_spojnosc();

NOTIFY pgrst, 'reload schema';
