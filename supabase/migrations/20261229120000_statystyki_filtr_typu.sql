-- ═══════════════════════════════════════════════════════════════════════════════
-- Statystyki: filtr rodzaju zajęć (trening zwykły / motoryczny)
--
-- Wariant MVP rozdzielenia treningów na `trening` i `trening_motoryczny`:
-- ekran `/statystyki` dostaje przełącznik Wszystkie | Trening | Motoryczny,
-- a filtr przelicza CAŁY ekran (KPI, zaległe obecności, wykres 6 miesięcy,
-- ranking) jednym wywołaniem RPC — dokładnie tak, jak działa filtr okresu.
--
-- Co się zmienia:
--   * `get_statystyki_druzyny` dostaje opcjonalny parametr `p_typ text`
--     (NULL / 'all' = dotychczasowe zachowanie: wszystkie typy wydarzeń,
--     'trening' = wyłącznie zwykłe treningi, 'trening_motoryczny' = wyłącznie
--     motoryczne; nieznana wartość → błąd walidacji),
--   * w `stats` dochodzą pola `treningi_zwykle` i `treningi_motoryczne`, żeby
--     widok „Wszystkie” mógł pokazać dopisek „8 piłk. · 3 motor.”,
--   * funkcja przechodzi z `LANGUAGE sql` na `LANGUAGE plpgsql` (walidacja
--     parametru z `RAISE EXCEPTION`), dostaje `SET search_path = ''` i jawne
--     granty — tak samo jak pozostałe RPC wołane z aplikacji.
--
-- Czego ten plik NIE zmienia:
--   * `treningi.typ` to zwykły `text NOT NULL DEFAULT 'trening'` — w zrzucie
--     schematu produkcji (`20261026110026_init_schema.sql`) nie ma na tej
--     kolumnie żadnego `CHECK`, więc nie ma czego rozszerzać; wartości pilnuje
--     Zod w `lib/schemas.ts`,
--   * `get_frekwencja_zawodnikow` NIE filtruje po typie (łączy `obecnosc`
--     z `treningi` po `data <= current_date`), więc zajęcia motoryczne już
--     teraz wchodzą do ogólnego procentu na `/kadra` — bez zmian,
--   * `get_treningi_z_frekwencja` zwraca wszystkie typy — bez zmian.
--
-- Uwaga na przeciążanie: zmiana sygnatury z 4 na 5 argumentów bez `DROP`
-- starej wersji zostawiłaby dwie funkcje i PostgREST nie wiedziałby, którą
-- wybrać (PGRST203). Dlatego stara sygnatura jest jawnie usuwana, a nowa ma
-- `DEFAULT NULL`, więc wywołanie z 4 argumentami (stary kod, starsze buildy)
-- nadal trafia w tę samą funkcję.
--
-- Uwaga na kolejność: `npm run types:db` musi pójść PO wgraniu tej migracji —
-- inaczej wygenerowane typy nie znają `p_typ`.
-- ═══════════════════════════════════════════════════════════════════════════════

DROP FUNCTION IF EXISTS public.get_statystyki_druzyny(uuid, date, date, integer);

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

-- Po DROP/CREATE funkcji PostgREST trzyma starą sygnaturę w cache — bez tego
-- `rpc('get_statystyki_druzyny', …)` może zwracać PGRST202/PGRST203.
NOTIFY pgrst, 'reload schema';
