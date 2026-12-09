-- ═══════════════════════════════════════════════════════════════════════════════
-- Utwardzenie funkcji na produkcji: `search_path` + ACL
--
-- Po co: `20261208120000` powstało jako brakujący kod w repo i ma wersję
-- utwardzoną, ale produkcja została wtedy wyrównana **tylko w historii**
-- (`migration repair`, bez wykonania SQL) — bo ciała funkcji już tam były.
-- Efekt: na produkcji `log_audit`, `zapisz_obecnosc` i `get_treningi_z_frekwencja`
-- nie mają `search_path` (`proconfig = null`), a domyślne granty Supabase
-- zostawiły `EXECUTE` dla `PUBLIC` i `anon`. Aplikacja ma być publiczna, więc
-- zamykamy to teraz, osobnym plikiem — historii migracji się nie przepisuje.
--
-- Co się zmienia (i tylko to):
--   * `log_audit`, `zapisz_obecnosc`, `get_treningi_z_frekwencja` dostają
--     `SET search_path = ''` (wszystkie nazwy w ciałach są kwalifikowane),
--   * `EXECUTE` dostaje wyłącznie `authenticated`; `PUBLIC` i `anon` tracą grant,
--   * `set_user_id()` (trigger `SECURITY DEFINER`, jedyna taka funkcja bez
--     `search_path` w schemacie) dostaje `search_path = ''`,
--   * `audit_log` dostaje jawny `ENABLE ROW LEVEL SECURITY` i odebrane granty
--     tabelowe (na produkcji były domyślne).
--
-- Czego ten plik NIE zmienia: ciała funkcji, nazwy i domyślne wartości
-- parametrów, sygnatury zwracanych kolumn ani logika. Wszystko 1:1 z produkcją
-- (`pg_get_functiondef`, odczyt 2026-12-08) — po wdrożeniu aplikacja działa
-- identycznie. `check_rate_limit` celowo pominięte: ma już
-- `SET search_path TO 'public'`, a jego ciało używa **niekwalifikowanych** nazw
-- relacji, więc przejście na `''` wywaliłoby limitowanie ruchu w runtime.
-- `is_team_member` / `is_team_admin` też pominięte: istnieją wyłącznie na
-- produkcji i nie ma ich w repo (poza zakresem migracji).
--
-- Uwaga wykonawcza: `CREATE OR REPLACE FUNCTION` nie pozwala zmienić nazw
-- parametrów wejściowych, a te są kontraktem PostgREST-a. Dlatego trzy funkcje
-- wołane z aplikacji są `DROP` + `CREATE` (jak w `20261208120000`), a granty
-- rozdajemy od nowa. `set_user_id` jest funkcją triggerową, więc `DROP` by się
-- nie udał (zabrałby triggery) — tam `CREATE OR REPLACE`.
--
-- Jak sprawdzić po wdrożeniu:
--   select p.proname, p.prosecdef, p.proconfig, p.proacl
--   from pg_proc p
--   where p.pronamespace = 'public'::regnamespace
--     and p.proname in ('log_audit','zapisz_obecnosc',
--                       'get_treningi_z_frekwencja','set_user_id');
--   -- oczekiwane: proconfig = {"search_path=\"\""}, a w proacl brak anon/PUBLIC
--
-- Uwaga: `npm run db:lint` (czyli `supabase db lint` → `plpgsql_check`) sprawdza
-- tylko **typowanie kodu** i ten finding **go nie dotyczy** — będzie zielony
-- przed i po. `function_search_path_mutable` to reguła Database Lintera
-- Supabase: Dashboard → Advisors → Security (albo Management API). Po wdrożeniu
-- te cztery pozycje mają zniknąć z listy ostrzeżeń bezpieczeństwa.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── log_audit: SECURITY DEFINER, więc `search_path` jest tu realnym ryzykiem ──
--
-- Bez `search_path` i z grantem dla `anon` każdy, kto ma publiczny klucz
-- (a ma go każdy w bundlu klienta), mógł wołać tę funkcję przez
-- `/rest/v1/rpc/log_audit` i dopisywać wiersze do dziennika audytu z
-- `user_id = NULL`. Nie wyciekało to danych, ale zaśmiecało ślad RODO-03.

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

-- ── zapisz_obecnosc: INVOKER, więc RLS jest właściwą ochroną ─────────────────
--
-- Brak `SECURITY DEFINER` jest celowy (tak jest na produkcji): polityki RLS
-- tabeli `obecnosc` decydują, kto może zapisać frekwencję. Odbieramy grant
-- `anon` dla porządku, żeby PostgREST nie wystawiał funkcji w OpenAPI.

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

-- ── get_treningi_z_frekwencja: INVOKER (LANGUAGE sql), RLS ogranicza wynik ───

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

-- ── set_user_id: trigger, więc tylko `CREATE OR REPLACE` ─────────────────────
--
-- Ciało 1:1 z produkcją. `auth.uid()` jest kwalifikowane, więc `search_path = ''`
-- niczego tu nie psuje. Grantów świadomie nie ruszamy: uprawnienie do funkcji
-- triggerowej sprawdzane jest przy tworzeniu triggera, nie przy wywołaniu,
-- a odebranie `EXECUTE` zepsułoby ewentualne przyszłe `CREATE TRIGGER`.

CREATE OR REPLACE FUNCTION public.set_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

-- ── audit_log: pas i szelki ──────────────────────────────────────────────────
--
-- Polityk RLS tu nie ma i mieć nie powinno (zapis wyłącznie przez `log_audit`,
-- odczyt przez `service_role`). `ENABLE` jest idempotentne — na produkcji RLS
-- już jest włączone, ale jawne postawienie tego w migracji sprawia, że stan
-- bezpieczeństwa nie zależy od tego, co ktoś kiedyś kliknął w panelu.

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.audit_log FROM PUBLIC, anon, authenticated;

-- Po DROP/CREATE funkcji PostgREST trzyma starą sygnaturę w cache — bez tego
-- `rpc('get_treningi_z_frekwencja', …)` może zwracać PGRST202.
NOTIFY pgrst, 'reload schema';
