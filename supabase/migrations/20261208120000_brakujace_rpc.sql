-- ══════════════════════════════════════════════════════════════════════════════
-- Brakujące RPC i tabela audytu
--
-- Aplikacja woła `zapisz_obecnosc`, `get_treningi_z_frekwencja` i `log_audit`
-- (m.in. `app/(app)/kalendarz/[id]/obecnosc/actions.ts`,
-- `app/(app)/dashboard/page.tsx`, `app/(app)/kalendarz/actions.ts`), a żadna
-- wcześniejsza migracja ich nie tworzyła. Na czystej bazie zapis obecności,
-- pulpit i audit log kończyły się błędem „function does not exist”.
--
-- Ten plik domyka różnicę między `lib/supabase/database.types.ts` a schematem.
--
-- UWAGA: typy wygenerowano z bazy produkcyjnej, w której te funkcje istnieją,
-- ale ich definicje nie trafiły do repo. Poniższe wersje odtwarzają kontrakt
-- z miejsc wywołań. Przed pierwszym `db push` na produkcję warto porównać
-- definicje: `select pg_get_functiondef('public.log_audit(text,text,text,jsonb)'::regprocedure);`
-- (analogicznie dla `zapisz_obecnosc` i `get_treningi_z_frekwencja`).
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Audit log (RODO-03: ślad zmian, np. przeniesienie treningu) ──────────────

CREATE TABLE IF NOT EXISTS public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid,
  action text NOT NULL,
  entity_type text,
  entity_id text,
  details jsonb,
  ip text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.audit_log IS
  'Ślad operacji wrażliwych (RODO-03). Zapis wyłącznie przez funkcję public.log_audit; brak polityk RLS = brak odczytu dla anon/authenticated.';
CREATE INDEX IF NOT EXISTS audit_log_created_at_idx
  ON public.audit_log (created_at DESC);

CREATE INDEX IF NOT EXISTS audit_log_entity_idx
  ON public.audit_log (entity_type, entity_id);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Tabela jest tylko do zapisu przez funkcję SECURITY DEFINER. Domyślne granty
-- Supabase dla schematu public wystawiłyby ją PostgREST-owi, więc odbieramy je.
REVOKE ALL ON TABLE public.audit_log FROM PUBLIC, anon, authenticated;

-- `DROP` przed `CREATE OR REPLACE`: na produkcji funkcje już istnieją, a
-- `CREATE OR REPLACE` nie potrafi zmienić nazw parametrów wejściowych
-- (`trening_id_param`, `statusy_param` to kontrakt PostgREST-a).
DROP FUNCTION IF EXISTS public.log_audit(text, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.log_audit(
  p_action text,
  p_entity_type text DEFAULT NULL,
  p_entity_id text DEFAULT NULL,
  p_details jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_headers jsonb := '{}'::jsonb;
BEGIN
  IF p_action IS NULL OR btrim(p_action) = '' THEN
    RAISE EXCEPTION 'Akcja audytu jest wymagana.';
  END IF;

  -- PostgREST udostępnia nagłówki żądania w ustawieniu `request.headers`.
  BEGIN
    v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  EXCEPTION WHEN others THEN
    v_headers := '{}'::jsonb;
  END;

  INSERT INTO public.audit_log (user_id, action, entity_type, entity_id, details, user_agent)
  VALUES (
    auth.uid(),
    btrim(p_action),
    p_entity_type,
    p_entity_id,
    p_details,
    left(v_headers ->> 'user-agent', 300)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_audit(text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) TO authenticated;

-- ── Zapis obecności (pojedynczy zawodnik i batch) ────────────────────────────
--
-- `zapisz_obecnosc` to publiczny kontrakt używany przez UI; `zapisz_obecnosc_bezpiecznie`
-- (migracja 20261204152000) zostaje jedynym miejscem, które faktycznie pisze do
-- tabeli. Tu dochodzi walidacja wejścia, żeby błędny wpis nie zapisał połowy listy.

DROP FUNCTION IF EXISTS public.zapisz_obecnosc(bigint, jsonb);

CREATE OR REPLACE FUNCTION public.zapisz_obecnosc(
  trening_id_param bigint,
  statusy_param jsonb
)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_zawodnik_id bigint;
  v_status text;
  v_wpisow integer;
  v_zawodnikow integer;
BEGIN
  IF trening_id_param IS NULL OR trening_id_param <= 0 THEN
    RAISE EXCEPTION 'Nieprawidłowe ID treningu.';
  END IF;

  IF statusy_param IS NULL OR jsonb_typeof(statusy_param) <> 'array' THEN
    RAISE EXCEPTION 'Lista statusów musi być tablicą JSON.';
  END IF;

  IF jsonb_array_length(statusy_param) = 0 THEN
    RETURN;
  END IF;

  -- ON CONFLICT (trening_id, zawodnik_id) nie może trafić dwa razy tego samego
  -- zawodnika w jednym INSERT, dlatego duplikaty odrzucamy z jasnym komunikatem.
  SELECT count(*), count(DISTINCT item ->> 'zawodnik_id')
    INTO v_wpisow, v_zawodnikow
  FROM jsonb_array_elements(statusy_param) AS item;

  IF v_wpisow <> v_zawodnikow THEN
    RAISE EXCEPTION 'Zduplikowani zawodnicy w jednym zapisie obecności.';
  END IF;

  FOR v_zawodnik_id, v_status IN
    SELECT (item ->> 'zawodnik_id')::bigint, item ->> 'status'
    FROM jsonb_array_elements(statusy_param) AS item
  LOOP
    IF v_zawodnik_id IS NULL OR v_zawodnik_id <= 0 THEN
      RAISE EXCEPTION 'Nieprawidłowe ID zawodnika.';
    END IF;

    IF v_status IS NULL
       OR v_status NOT IN ('obecny', 'nieobecny', 'spozniony', 'usprawiedliwiony') THEN
      RAISE EXCEPTION 'Nieprawidłowy status obecności: %', coalesce(v_status, 'NULL');
    END IF;

    -- Zawodnik spoza drużyny wydarzenia nie może dostać wpisu, nawet jeśli
    -- polityka RLS i tak by go odrzuciła — komunikat ma być zrozumiały.
    IF NOT public.player_in_event_team(v_zawodnik_id, trening_id_param) THEN
      RAISE EXCEPTION 'Zawodnik % nie należy do drużyny tego treningu.', v_zawodnik_id;
    END IF;
  END LOOP;

  PERFORM public.zapisz_obecnosc_bezpiecznie(trening_id_param, statusy_param);
END;
$$;

REVOKE ALL ON FUNCTION public.zapisz_obecnosc(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zapisz_obecnosc(bigint, jsonb) TO authenticated;

-- ── Wydarzenia z frekwencją (pulpit i kalendarz) ─────────────────────────────
--
-- Zwraca dokładnie te kolumny, których oczekuje `database.types.ts` i które
-- wybiera pulpit (`.select('…, druzyna_nazwa, druzyna_kolor, obecni, nieobecni')`).
-- `obecni` liczymy jak w statystykach: status „obecny” i „spozniony”. `nieobecni`
-- to pozostałe wpisy („nieobecny” i „usprawiedliwiony”), więc suma obu kolumn
-- równa się liczbie zapisanych obecności.
--
-- Funkcja jest INVOKER (bez SECURITY DEFINER): polityki RLS na `treningi`
-- i `obecnosc` same ograniczają wynik do drużyn zalogowanego użytkownika.

DROP FUNCTION IF EXISTS public.get_treningi_z_frekwencja(uuid[], date, date);
-- Wariant z `text[]` na wypadek, gdyby produkcyjna wersja przyjmowała tablicę
-- tekstów — inaczej powstałby overload i PostgREST nie wybrałby funkcji.
DROP FUNCTION IF EXISTS public.get_treningi_z_frekwencja(text[], date, date);

CREATE OR REPLACE FUNCTION public.get_treningi_z_frekwencja(
  p_druzyna_ids uuid[],
  p_od date,
  p_do date
)
RETURNS TABLE (
  id bigint,
  data date,
  godzina text,
  typ text,
  przeciwnik text,
  miejsce text,
  notatki text,
  cykl_id uuid,
  is_home boolean,
  wynik_gospodarzy integer,
  wynik_gosci integer,
  druzyna_nazwa text,
  druzyna_kolor text,
  obecni integer,
  nieobecni integer
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    t.id,
    t.data,
    t.godzina,
    t.typ,
    t.przeciwnik,
    t.miejsce,
    t.notatki,
    t.cykl_id,
    t.is_home,
    t.wynik_gospodarzy,
    t.wynik_gosci,
    d.nazwa,
    d.kolor,
    count(o.id) FILTER (WHERE o.status IN ('obecny', 'spozniony'))::integer,
    (count(o.id) - count(o.id) FILTER (WHERE o.status IN ('obecny', 'spozniony')))::integer
  FROM public.treningi AS t
  JOIN public.druzyny AS d ON d.id = t.druzyna_id
  LEFT JOIN public.obecnosc AS o ON o.trening_id = t.id
  WHERE t.druzyna_id = ANY (p_druzyna_ids)
    AND t.data BETWEEN p_od AND p_do
  GROUP BY t.id, d.id
  ORDER BY t.data, t.godzina;
$$;

REVOKE ALL ON FUNCTION public.get_treningi_z_frekwencja(uuid[], date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_treningi_z_frekwencja(uuid[], date, date) TO authenticated;

-- Po DROP/CREATE funkcji PostgREST trzyma starą sygnaturę w cache —
-- bez tego `rpc('get_treningi_z_frekwencja', …)` może zwracać PGRST202.
NOTIFY pgrst, 'reload schema';
