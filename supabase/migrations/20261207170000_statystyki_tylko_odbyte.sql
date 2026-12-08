-- ═══════════════════════════════════════════════════════════════
-- Frekwencja liczy tylko treningi, które się już odbyły.
--
-- Problem: zakres „miesiąc” sięga końca miesiąca, a stary flow
-- (zgłoszenie nieobecności → decyzja trenera) zapisywał wiersz
-- `obecnosc` już przy zgłoszeniu, więc przyszłe nieobecności
-- wpadały do mianownika frekwencji i zaniżały procent. Trener
-- widział „62%” w środku miesiąca, choć nikt jeszcze nie opuścił
-- zajęć.
--
-- Rozwiązanie: obie funkcje przycinają zakres do `CURRENT_DATE`.
-- Przyszły trening nie ma prawa wpłynąć na statystyki, bo nie ma
-- czego mierzyć — obecność zapisuje się po zajęciach.
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.get_statystyki_druzyny(
  p_druzyna_id uuid,
  p_od date,
  p_do date,
  p_miesiace integer DEFAULT 6
) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  WITH
  -- Górna granica zakresu: nigdy dalej niż dziś.
  granica AS (
    SELECT LEAST(p_do, CURRENT_DATE) AS do_dnia
  ),
  t_zakres AS (
    SELECT id, data, typ
    FROM treningi
    WHERE druzyna_id = p_druzyna_id
      AND data BETWEEN p_od AND (SELECT do_dnia FROM granica)
  ),
  o_zakres AS (
    SELECT o.trening_id, o.zawodnik_id, o.status
    FROM obecnosc o
    WHERE o.trening_id IN (SELECT id FROM t_zakres)
  ),
  stats AS (
    SELECT
      (SELECT COUNT(*) FROM t_zakres)::int AS total_treningi,
      (SELECT COUNT(*) FROM o_zakres)::int AS total_wpisy,
      (SELECT COUNT(*) FROM o_zakres WHERE status IN ('obecny','spozniony'))::int AS obecni_razem,
      (SELECT COUNT(DISTINCT trening_id) FROM o_zakres)::int AS treningi_z_wpisami,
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
    FROM zawodnicy z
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
    FROM treningi
    WHERE druzyna_id = p_druzyna_id
      AND data >= (SELECT MIN(miesiac) FROM wszystkie_mies)
      AND data <= (SELECT do_dnia FROM granica)
  ),
  o_mies AS (
    SELECT o.status, t.miesiac
    FROM obecnosc o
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
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- Ten sam błąd w procentach per zawodnik (kropki i % w kadrze):
-- wiersze `obecnosc` z przyszłych treningów nie mogą liczyć się
-- do frekwencji.
-- ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_frekwencja_zawodnikow(p_druzyna_id uuid)
RETURNS TABLE(zawodnik_id bigint, obecni bigint, total bigint)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  select
    z.id as zawodnik_id,
    count(t.id) filter (where o.status in ('obecny', 'spozniony'))::bigint as obecni,
    count(t.id)::bigint as total
  from public.zawodnicy z
  left join public.obecnosc o on o.zawodnik_id = z.id
  -- LEFT JOIN, nie INNER: zawodnik bez wpisów ma zostać na liście z zerem,
  -- a przyszłe treningi (nawet z zapisanym wierszem) nie wchodzą do mianownika.
  left join public.treningi t on t.id = o.trening_id and t.data <= current_date
  where z.druzyna_id = p_druzyna_id
  group by z.id;
$$;
