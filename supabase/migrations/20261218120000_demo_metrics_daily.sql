-- ═══════════════════════════════════════════════════════════════════════
-- DEMO: dzienne liczniki odwiedzin i użycia (analityka RODO)
--
-- Po co: chcemy wiedzieć, ile osób wchodzi na `/demo`, ile realnie otwiera
-- demo i czy korzysta z akcji — bez zbierania danych osobowych. Tabela trzyma
-- wyłącznie: dzień, nazwę zdarzenia, typ urządzenia (`mobile` / `desktop`)
-- i licznik. Zero IP, zero identyfikatorów, zero user-agenta i referera.
--
-- Zapisy wyłącznie przez `public.increment_demo_metric(p_event, p_device)`
-- wołane z aplikacji kluczem `service_role` (moduł `lib/demo-metrics.ts`),
-- z walidacją po stronie bazy (biała lista zdarzeń i urządzeń) oraz
-- `SECURITY DEFINER` + `SET search_path = ''`. Brak polityk RLS = brak
-- odczytu dla `anon`/`authenticated`; `EXECUTE` odebrane `PUBLIC`, `anon`
-- i `authenticated`, zostaje tylko `service_role`.
--
-- Dzień liczymy w strefie `Europe/Warsaw`, tak jak UI — inaczej wieczorne
-- wejścia po 23:00 zimą wpadały do następnej doby (UTC).
--
-- `reset_demo_data()` nie dotyka tej tabeli: liczniki są historyczne i nie
-- należą do danych drużyny demo.
--
-- Migracja jest idempotentna (`IF NOT EXISTS`, `DROP FUNCTION` przed
-- `CREATE OR REPLACE` — zmiana nazw parametrów to kontrakt PostgREST-a).
-- ═══════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.demo_metrics_daily (
  day date NOT NULL,
  event text NOT NULL CHECK (event IN ('demo_page_view', 'demo_session_started', 'demo_action_used')),
  device text NOT NULL CHECK (device IN ('mobile', 'desktop')),
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, event, device)
);

COMMENT ON TABLE public.demo_metrics_daily IS
  'Analityka /demo (RODO): wyłącznie dzień, zdarzenie, typ urządzenia i licznik. Zapisy tylko przez public.increment_demo_metric; brak polityk RLS = brak dostępu dla anon/authenticated.';

ALTER TABLE public.demo_metrics_daily ENABLE ROW LEVEL SECURITY;

-- Domyślne granty Supabase dla schematu public wystawiłyby tabelę PostgREST-owi.
REVOKE ALL ON TABLE public.demo_metrics_daily FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.demo_metrics_daily TO service_role;

DROP FUNCTION IF EXISTS public.increment_demo_metric(text, text);

CREATE OR REPLACE FUNCTION public.increment_demo_metric(
  p_event text,
  p_device text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_day date := (now() AT TIME ZONE 'Europe/Warsaw')::date;
BEGIN
  -- Biała lista również w bazie: RPC chodzi kluczem serwisowym, więc literówka
  -- w kodzie albo ręczne wywołanie nie może zaśmiecić tabeli dowolnym tekstem.
  IF p_event IS NULL OR p_event NOT IN ('demo_page_view', 'demo_session_started', 'demo_action_used') THEN
    RAISE EXCEPTION 'Nieznane zdarzenie demo: %', coalesce(p_event, '(null)')
      USING ERRCODE = '22023';
  END IF;

  IF p_device IS NULL OR p_device NOT IN ('mobile', 'desktop') THEN
    RAISE EXCEPTION 'Nieznane urządzenie demo: %', coalesce(p_device, '(null)')
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.demo_metrics_daily AS m (day, event, device, count, updated_at)
  VALUES (v_day, p_event, p_device, 1, now())
  ON CONFLICT (day, event, device)
  DO UPDATE SET count = m.count + 1, updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.increment_demo_metric(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_demo_metric(text, text) TO service_role;
