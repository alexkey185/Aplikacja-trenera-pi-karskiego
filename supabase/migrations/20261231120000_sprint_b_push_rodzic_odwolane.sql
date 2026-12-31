-- ═══════════════════════════════════════════════════════════════════════════════
-- Sprint B — komunikacja trener → rodzic (część 2 i 3)
--
-- Ten plik robi DWIE rzeczy, bo obie dotyczą tej samej tabeli `public.treningi`
-- i rozdzielanie ich na dwie migracje oznaczałoby dwa `ALTER TABLE` na tabeli,
-- która rośnie najszybciej:
--   1. status „odwołane” wydarzenia (etap 2),
--   2. znacznik wysłanego przypomnienia push (etap 3, cron `/api/cron/przypomnienia`).
--
-- Co się zmienia:
--   * `public.treningi` dostaje cztery kolumny (wszystkie `IF NOT EXISTS`, więc
--     ponowne uruchomienie nic nie psuje):
--       - `odwolany` (domyślnie `false`),
--       - `odwolany_at` (kiedy trener odwołał),
--       - `powod_odwolania` (opcjonalny tekst, max 120 znaków pilnuje Zod),
--       - `przypomnienie_wyslane_at` (idempotencja crona — ponowne wywołanie
--         nie zdubluje pusha).
--   * `get_statystyki_druzyny` i `get_frekwencja_zawodnikow` pomijają odwołane
--     wydarzenia — odwołane zajęcia nie odbyły się, więc nie mogą zaniżać
--     frekwencji ani wisieć w „Do uzupełnienia / treningi bez wpisów”.
--   * `get_treningi_z_frekwencja` ZWRACA flagę `odwolany` i `powod_odwolania`,
--     ale samych wierszy nie ukrywa — harmonogram (kalendarz, pulpit, panel
--     rodzica) musi pokazać przekreślone zajęcia z plakietką ODWOŁANE.
--
-- Uwaga na sygnatury: `get_statystyki_druzyny` ma tę samą sygnaturę co w
-- `20261229120000_statystyki_filtr_typu.sql` (5 argumentów z `p_typ`), więc
-- `CREATE OR REPLACE` podmienia ciało i nie tworzy przeciążenia. Za to
-- `get_treningi_z_frekwencja` zmienia typ zwracany (dochodzą dwie kolumny) —
-- `CREATE OR REPLACE` tego nie potrafi, dlatego stara wersja jest jawnie
-- usuwana i tworzona od nowa (razem z grantami i przeładowaniem cache PostgREST).
--
-- Kolejność: `npm run types:db` musi pójść PO wgraniu tego pliku — inaczej
-- wygenerowane typy nie znają `odwolany` ani nowego zestawu kolumn RPC.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Kolumny na `treningi` ──────────────────────────────────────────────────

ALTER TABLE public.treningi
  ADD COLUMN IF NOT EXISTS odwolany boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS odwolany_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS powod_odwolania text NULL,
  ADD COLUMN IF NOT EXISTS przypomnienie_wyslane_at timestamptz NULL;

COMMENT ON COLUMN public.treningi.odwolany IS
  'true = trener odwołał zajęcia. Odwołane wydarzenie zostaje w kalendarzu (z plakietką ODWOŁANE), ale nie liczy się do frekwencji ani „do uzupełnienia”.';
COMMENT ON COLUMN public.treningi.odwolany_at IS
  'Kiedy trener odwołał wydarzenie (NULL = nie odwołane).';
COMMENT ON COLUMN public.treningi.powod_odwolania IS
  'Opcjonalny powód odwołania widoczny dla rodziców (max 120 znaków — pilnuje Zod w lib/schemas.ts).';
COMMENT ON COLUMN public.treningi.przypomnienie_wyslane_at IS
  'Kiedy cron /api/cron/przypomnienia wysłał przypomnienie o tym wydarzeniu (NULL = jeszcze nie wysłano).';

-- ── 2. get_statystyki_druzyny: odwołane nie wchodzą do statystyk ─────────────

CREATE OR REPLACE FUNCTION public.get_statystyki_druzyny(
  p_druzyna_id uuid,
  p_od date,
  p_do date,
  p_miesiace integer DEFAULT 6,
  p_typ text DEFAULT NULL
) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path = ''
    AS $$
DECLARE
  v_typ text;
BEGIN
  -- Walidacja filtra: NULL / 'all' = wszystkie typy (zachowanie sprzed zmiany,
  -- łącznie z meczami, sparingami i turniejami w liczniku i na wykresie).
  IF p_typ IS NULL OR p_typ = 'all' THEN
    v_typ := NULL;
  ELSIF p_typ IN ('trening', 'trening_motoryczny') THEN
    v_typ := p_typ;
  ELSE
    RAISE EXCEPTION 'Nieznany typ zajęć: %', p_typ;
  END IF;

  RETURN (
    WITH
    -- Górna granica zakresu: nigdy dalej niż dziś.
    granica AS (
      SELECT LEAST(p_do, CURRENT_DATE) AS do_dnia
    ),
    t_zakres AS (
      SELECT id, data, typ
      FROM public.treningi
      WHERE druzyna_id = p_druzyna_id
        AND data BETWEEN p_od AND (SELECT do_dnia FROM granica)
        -- Filtr rodzaju zajęć: NULL = bez zawężania (wszystkie typy).
        AND (v_typ IS NULL OR typ = v_typ)
        -- Odwołane zajęcia się nie odbyły — nie mogą zaniżać frekwencji ani
        -- wisieć w „Do uzupełnienia” (tam liczy się brak wpisów, a brak
        -- wpisów na odwołanych zajęciach jest stanem poprawnym).
        AND odwolany = false
    ),
    o_zakres AS (
      SELECT o.trening_id, o.zawodnik_id, o.status
      FROM public.obecnosc o
      WHERE o.trening_id IN (SELECT id FROM t_zakres)
    ),
    stats AS (
      SELECT
        (SELECT COUNT(*) FROM t_zakres)::int AS total_treningi,
        (SELECT COUNT(*) FROM o_zakres)::int AS total_wpisy,
        (SELECT COUNT(*) FROM o_zakres WHERE status IN ('obecny','spozniony'))::int AS obecni_razem,
        (SELECT COUNT(DISTINCT trening_id) FROM o_zakres)::int AS treningi_z_wpisami,
        -- Rozbicie odbytych zajęć na zwykłe i motoryczne — liczone z tego
        -- samego (już przefiltrowanego) zbioru, żeby w widoku „Wszystkie”
        -- dopisek „8 piłk. · 3 motor.” zgadzał się z licznikiem obok.
        (SELECT COUNT(*) FROM t_zakres WHERE typ = 'trening')::int AS treningi_zwykle,
        (SELECT COUNT(*) FROM t_zakres WHERE typ = 'trening_motoryczny')::int AS treningi_motoryczne,
        (SELECT COALESCE(jsonb_agg(
            jsonb_build_object('id', id, 'data', data, 'typ', typ)
            ORDER BY data
          ), '[]'::jsonb)
         FROM t_zakres t
         -- Dzisiejszy trening jeszcze się nie odbył — nie zgłaszamy go jako
         -- zaległego, dopóki nie minie doba (tak jak wcześniej).
         WHERE t.data < CURRENT_DATE
           AND NOT EXISTS (SELECT 1 FROM o_zakres o WHERE o.trening_id = t.id)
        ) AS treningi_bez_wpisow
    ),
    ranking AS (
      SELECT
        z.id, z.imie, z.nazwisko, z.numer,
        COUNT(*)::int AS wpisy,
        COUNT(*) FILTER (WHERE o.status IN ('obecny','spozniony'))::int AS obecnosci,
        ROUND(100.0 * COUNT(*) FILTER (WHERE o.status IN ('obecny','spozniony'))
              / NULLIF(COUNT(*), 0))::int AS procent
      FROM public.zawodnicy z
      INNER JOIN o_zakres o ON o.zawodnik_id = z.id
      WHERE z.druzyna_id = p_druzyna_id
      GROUP BY z.id, z.imie, z.nazwisko, z.numer
      ORDER BY obecnosci DESC, procent DESC, z.nazwisko ASC
    ),
    wszystkie_mies AS (
      SELECT generate_series(
        date_trunc('month', (SELECT do_dnia FROM granica)) - ((p_miesiace - 1) || ' months')::interval,
        date_trunc('month', (SELECT do_dnia FROM granica)),
        '1 month'::interval
      )::date AS miesiac
    ),
    t_mies AS (
      SELECT id, date_trunc('month', data)::date AS miesiac
      FROM public.treningi
      WHERE druzyna_id = p_druzyna_id
        AND data >= (SELECT MIN(miesiac) FROM wszystkie_mies)
        AND data <= (SELECT do_dnia FROM granica)
        -- Ten sam filtr co w `t_zakres` — słupki wykresu muszą opowiadać
        -- o tych samych zajęciach, co liczniki nad nimi.
        AND (v_typ IS NULL OR typ = v_typ)
        AND odwolany = false
    ),
    o_mies AS (
      SELECT o.status, t.miesiac
      FROM public.obecnosc o
      INNER JOIN t_mies t ON t.id = o.trening_id
    ),
    agregat AS (
      SELECT
        t.miesiac,
        COUNT(DISTINCT t.id)::int AS treningi,
        COUNT(o.status)::int AS wpisy,
        COUNT(o.status) FILTER (WHERE o.status IN ('obecny','spozniony'))::int AS obecni
      FROM t_mies t
      LEFT JOIN o_mies o ON o.miesiac = t.miesiac
      GROUP BY t.miesiac
    ),
    miesiace AS (
      SELECT
        to_char(wm.miesiac, 'YYYY-MM') AS iso,
        COALESCE(a.treningi, 0)::int AS treningi,
        COALESCE(a.wpisy, 0)::int AS wpisy,
        COALESCE(a.obecni, 0)::int AS obecni,
        CASE
          WHEN COALESCE(a.wpisy, 0) > 0
            THEN ROUND(100.0 * a.obecni / a.wpisy)::int
          ELSE NULL
        END AS procent
      FROM wszystkie_mies wm
      LEFT JOIN agregat a ON a.miesiac = wm.miesiac
      ORDER BY wm.miesiac
    )
    SELECT jsonb_build_object(
      'stats',    (SELECT row_to_json(stats) FROM stats),
      'ranking',  (SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb) FROM ranking r),
      'miesiace', (SELECT COALESCE(jsonb_agg(row_to_json(m)), '[]'::jsonb) FROM miesiace m)
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_statystyki_druzyny(uuid, date, date, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_statystyki_druzyny(uuid, date, date, integer, text) TO authenticated;

-- ── 3. get_frekwencja_zawodnikow: odwołane nie zaniżają procentu ─────────────

CREATE OR REPLACE FUNCTION public.get_frekwencja_zawodnikow(p_druzyna_id uuid)
RETURNS TABLE(zawodnik_id bigint, obecni bigint, total bigint)
    LANGUAGE sql STABLE
    SET search_path = ''
    AS $$
  select
    z.id as zawodnik_id,
    count(t.id) filter (where o.status in ('obecny', 'spozniony'))::bigint as obecni,
    count(t.id)::bigint as total
  from public.zawodnicy z
  left join public.obecnosc o on o.zawodnik_id = z.id
  -- LEFT JOIN, nie INNER: zawodnik bez wpisów ma zostać na liście z zerem,
  -- a przyszłe treningi (nawet z zapisanym wierszem) nie wchodzą do mianownika.
  -- Odwołane zajęcia też nie: nie odbyły się, więc nie ma czego odhaczać.
  left join public.treningi t
    on t.id = o.trening_id
   and t.data <= current_date
   and t.odwolany = false
  where z.druzyna_id = p_druzyna_id
  group by z.id;
$$;

-- ── 4. get_treningi_z_frekwencja: nowe kolumny w wyniku ─────────────────────
--
-- Zmiana typu zwracanego wymaga DROP + CREATE — `CREATE OR REPLACE` odrzuci
-- próbę zmiany `RETURNS TABLE`. Po DROP-ie trzeba na nowo nadać granty.

DROP FUNCTION IF EXISTS public.get_treningi_z_frekwencja(uuid[], date, date);
-- Wariant z `text[]` na wypadek, gdyby gdzieś przetrwała starsza sygnatura —
-- inaczej PostgREST nie wiedziałby, którą funkcję wybrać (PGRST203).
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
  nieobecni integer,
  odwolany boolean,
  powod_odwolania text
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
    (count(o.id) - count(o.id) FILTER (WHERE o.status IN ('obecny', 'spozniony')))::integer,
    -- Flaga i powód jadą do harmonogramu: kalendarz i pulpit muszą pokazać
    -- przekreślone zajęcia z plakietką ODWOŁANE, a nie udawać, że ich nie ma.
    t.odwolany,
    t.powod_odwolania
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

-- Po DROP/CREATE funkcji PostgREST trzyma starą sygnaturę w cache — bez tego
-- `rpc('get_treningi_z_frekwencja', …)` może zwracać PGRST202/PGRST203.
NOTIFY pgrst, 'reload schema';

