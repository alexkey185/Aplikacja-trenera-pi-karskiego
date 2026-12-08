-- ══════════════════════════════════════════════════════════════════════════════
-- Brakujące RPC i tabela audytu
--
-- Aplikacja woła `zapisz_obecnosc`, `get_treningi_z_frekwencja` i `log_audit`
-- (m.in. `app/(app)/kalendarz/[id]/obecnosc/actions.ts`,
-- `app/(app)/dashboard/page.tsx`, `app/(app)/kalendarz/actions.ts`), a żadna
-- wcześniejsza migracja ich nie tworzyła. Na czystej bazie zapis obecności,
-- pulpit i audit log kończyły się błędem „function does not exist”.
--
-- Ciała `log_audit` i `zapisz_obecnosc` to kopia definicji produkcyjnej
-- (`pg_get_functiondef`, odczyt 2026-12-08). Świadome różnice względem
-- produkcji, wszystkie po stronie bezpieczeństwa:
--   * tabele są kwalifikowane (`public.`), a funkcje mają przypięty
--     `search_path = ''` — produkcja nie ma żadnego, co przy `SECURITY DEFINER`
--     jest findingiem lintera `function_search_path_mutable`;
--   * `EXECUTE` dostaje wyłącznie `authenticated` — produkcja nigdy nie odwołała
--     domyślnego grantu dla `PUBLIC` i `anon`.
-- Logika, nazwy i domyślne wartości parametrów oraz brak walidacji wejścia są
-- 1:1 z produkcją, żeby pierwszy `db push` nie zmienił zachowania aplikacji.
-- Kolumny `audit_log.ip` i `audit_log.user_agent` istnieją w schemacie, ale
-- produkcja ich nie wypełnia — zostawione dla zgodności schematu.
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

-- `DROP` przed `CREATE OR REPLACE`: na produkcji funkcja już istnieje, a
-- `CREATE OR REPLACE` nie zmienia nazw parametrów wejściowych — a `p_action`,
-- `p_entity_type`, `p_entity_id` i `p_details` to kontrakt PostgREST-a.
DROP FUNCTION IF EXISTS public.log_audit(text, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.log_audit(
  p_action text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id text DEFAULT NULL::text,
  p_details jsonb DEFAULT NULL::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.audit_log (user_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), p_action, p_entity_type, p_entity_id, p_details);
END;
$$;

REVOKE ALL ON FUNCTION public.log_audit(text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) TO authenticated;

-- ── Zapis obecności (batch lub pojedynczy wpis) ───────────────────────────────
--
-- Ciało 1:1 z produkcją: pętla po elementach tablicy z `ON CONFLICT` na
-- `(trening_id, zawodnik_id)`. Brak `SECURITY DEFINER` jest celowy — funkcja
-- działa w kontekście użytkownika i to polityki RLS tabeli `obecnosc` decydują,
-- kto może zapisać frekwencję.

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
  item jsonb;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(statusy_param)
  LOOP
    INSERT INTO public.obecnosc (trening_id, zawodnik_id, status)
    VALUES (
      trening_id_param,
      (item ->> 'zawodnik_id')::int,
      item ->> 'status'
    )
    ON CONFLICT (trening_id, zawodnik_id)
    DO UPDATE SET status = EXCLUDED.status;
  END LOOP;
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
