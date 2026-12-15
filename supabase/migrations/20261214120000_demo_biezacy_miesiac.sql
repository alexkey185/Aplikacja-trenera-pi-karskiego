-- ═══════════════════════════════════════════════════════════════════════
-- DEMO: harmonogram bieżącego miesiąca zamiast wydarzeń ±8 tygodni
--
-- Poprzednia wersja `reset_demo_data()` wstawiała jedno wydarzenie co tydzień
-- (offset -56..14 dni), wszystkie o 18:00, z jednym rywalem „Sokoły Gliwice”
-- i obecnościami zawierającymi status `spozniony`. W kalendarzu demo brakowało
-- przez to typowego planu treningów i meczów, a część wydarzeń wypadała poza
-- bieżący miesiąc.
--
-- Teraz funkcja generuje wyłącznie bieżący miesiąc w strefie Europe/Warsaw:
--   • treningi w poniedziałki, środy i piątki o 17:00,
--   • mecze w niedziele o 11:00, z pięcioma rywalami rotującymi co tydzień,
--   • wyniki tylko dla meczów, które już się odbyły (data < dziś),
--   • obecności tylko dla wydarzeń z przeszłości (data < dziś),
--     wyłącznie `obecny` / `nieobecny`, deterministycznie 8 z 10 obecnych
--     (80%, w oknie 75–85%) — co piąte wydarzenie każdy zawodnik odpoczywa.
--
-- Wszystko jest deterministyczne: ten sam dzień uruchomienia daje ten sam
-- plan, a kolejne wywołanie `reset_demo_data()` najpierw usuwa poprzednie
-- wydarzenia (kaskadowo obecności i deklaracje), więc funkcja jest idempotentna.
-- Lustrzana specyfikacja w TypeScripcie i testy miesięcy z 4 i 5 niedzielami:
-- `lib/demo-harmonogram.ts` + `lib/demo-harmonogram.test.ts`.
--
-- Migracja jest bezpieczna do ponownego wykonania (`CREATE OR REPLACE`,
-- `REVOKE`/`GRANT` są idempotentne, nic nie zmienia w sygnaturze funkcji).
-- ═══════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.reset_demo_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_demo_user_id uuid;
  v_team_id uuid;
  v_training_id bigint;
  v_today date;
  v_month_start date;
  v_month_end date;
  v_days_in_month integer;
  v_day_number integer;
  v_day date;
  v_isodow integer;
  v_event_seq integer := 0;
  v_match_seq integer := 0;
  v_opponent text;
  v_is_home boolean;
  v_our_goals integer;
  v_opp_goals integer;
  v_home_goals integer;
  v_away_goals integer;
  v_opponents text[] := ARRAY[
    'Sokoły Gliwice',
    'Orliki Zabrze',
    'Pogoń Ruda Śląska',
    'Gwarek Tarnowskie Góry',
    'Ruch Chorzów'
  ];
  v_our_results integer[] := ARRAY[2, 1, 3, 0, 2];
  v_opp_results integer[] := ARRAY[1, 1, 2, 2, 0];
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('talent-demo-reset'));

  SELECT user_id
  INTO v_demo_user_id
  FROM public.demo_config
  WHERE singleton = true;

  IF v_demo_user_id IS NULL THEN
    RAISE EXCEPTION 'Konto demo nie jest skonfigurowane.';
  END IF;

  SELECT id
  INTO v_team_id
  FROM public.druzyny
  WHERE user_id = v_demo_user_id
  ORDER BY created_at, id
  LIMIT 1;

  DELETE FROM public.druzyny
  WHERE user_id = v_demo_user_id
    AND id IS DISTINCT FROM v_team_id;

  IF v_team_id IS NULL THEN
    INSERT INTO public.druzyny (user_id, nazwa, rocznik, kolor)
    VALUES (v_demo_user_id, 'Akademia Orłów U12', 2014, 'green')
    RETURNING id INTO v_team_id;
  ELSE
    DELETE FROM public.treningi WHERE druzyna_id = v_team_id;
    DELETE FROM public.zawodnicy WHERE druzyna_id = v_team_id;
    DELETE FROM public.druzyna_czlonkowie WHERE druzyna_id = v_team_id;
    DELETE FROM public.druzyna_zaproszenia WHERE druzyna_id = v_team_id;

    UPDATE public.druzyny
    SET nazwa = 'Akademia Orłów U12',
        rocznik = 2014,
        kolor = 'green',
        logo_url = NULL
    WHERE id = v_team_id;
  END IF;

  INSERT INTO public.zawodnicy
    (imie, nazwisko, rocznik, pozycja, numer, druzyna_id, has_consent)
  VALUES
    ('Marek', 'Lis', 2014, 'Bramkarz', 1, v_team_id, true),
    ('Oskar', 'Wójcik', 2014, 'Obrońca', 2, v_team_id, true),
    ('Kacper', 'Nowak', 2014, 'Obrońca', 4, v_team_id, true),
    ('Filip', 'Mazur', 2014, 'Obrońca', 5, v_team_id, true),
    ('Tymon', 'Krawczyk', 2014, 'Pomocnik', 6, v_team_id, true),
    ('Janek', 'Kowalski', 2014, 'Pomocnik', 8, v_team_id, true),
    ('Miłosz', 'Król', 2014, 'Pomocnik', 10, v_team_id, true),
    ('Igor', 'Pawlak', 2014, 'Pomocnik', 11, v_team_id, true),
    ('Leon', 'Dudek', 2014, 'Napastnik', 7, v_team_id, true),
    ('Antoni', 'Baran', 2014, 'Napastnik', 9, v_team_id, true);

  v_today := (now() AT TIME ZONE 'Europe/Warsaw')::date;
  v_month_start := date_trunc('month', v_today)::date;
  v_month_end := (date_trunc('month', v_today) + interval '1 month')::date - 1;
  v_days_in_month := extract(day FROM v_month_end)::integer;

  FOR v_day_number IN 1..v_days_in_month
  LOOP
    v_day := v_month_start + (v_day_number - 1);
    v_isodow := extract(isodow FROM v_day)::integer;

    IF v_isodow IN (1, 3, 5) THEN
      v_event_seq := v_event_seq + 1;

      INSERT INTO public.treningi
        (data, godzina, miejsce, typ, przeciwnik, notatki, cykl_id, user_id,
         druzyna_id, is_home, wynik_gospodarzy, wynik_gosci)
      VALUES (
        v_day,
        '17:00',
        'Boisko treningowe',
        'trening',
        NULL,
        NULL,
        NULL,
        v_demo_user_id,
        v_team_id,
        NULL,
        NULL,
        NULL
      )
      RETURNING id INTO v_training_id;

      IF v_day < v_today THEN
        INSERT INTO public.obecnosc (trening_id, zawodnik_id, status)
        SELECT
          v_training_id,
          players.id,
          CASE
            WHEN mod(players.slot + v_event_seq * 3, 5) = 0 THEN 'nieobecny'
            ELSE 'obecny'
          END
        FROM (
          SELECT z.id, row_number() OVER (ORDER BY z.numer, z.id)::integer AS slot
          FROM public.zawodnicy z
          WHERE z.druzyna_id = v_team_id
        ) AS players;
      END IF;

    ELSIF v_isodow = 7 THEN
      v_event_seq := v_event_seq + 1;
      v_match_seq := v_match_seq + 1;
      v_opponent := v_opponents[mod(v_match_seq - 1, 5) + 1];
      v_is_home := mod(v_match_seq, 2) = 1;

      IF v_day < v_today THEN
        v_our_goals := v_our_results[mod(v_match_seq - 1, 5) + 1];
        v_opp_goals := v_opp_results[mod(v_match_seq - 1, 5) + 1];

        IF v_is_home THEN
          v_home_goals := v_our_goals;
          v_away_goals := v_opp_goals;
        ELSE
          v_home_goals := v_opp_goals;
          v_away_goals := v_our_goals;
        END IF;
      ELSE
        v_home_goals := NULL;
        v_away_goals := NULL;
      END IF;

      INSERT INTO public.treningi
        (data, godzina, miejsce, typ, przeciwnik, notatki, cykl_id, user_id,
         druzyna_id, is_home, wynik_gospodarzy, wynik_gosci)
      VALUES (
        v_day,
        '11:00',
        CASE WHEN v_is_home THEN 'Boisko Akademii' ELSE 'Boisko przeciwnika' END,
        'mecz',
        v_opponent,
        NULL,
        NULL,
        v_demo_user_id,
        v_team_id,
        v_is_home,
        v_home_goals,
        v_away_goals
      )
      RETURNING id INTO v_training_id;

      IF v_day < v_today THEN
        INSERT INTO public.obecnosc (trening_id, zawodnik_id, status)
        SELECT
          v_training_id,
          players.id,
          CASE
            WHEN mod(players.slot + v_event_seq * 3, 5) = 0 THEN 'nieobecny'
            ELSE 'obecny'
          END
        FROM (
          SELECT z.id, row_number() OVER (ORDER BY z.numer, z.id)::integer AS slot
          FROM public.zawodnicy z
          WHERE z.druzyna_id = v_team_id
        ) AS players;
      END IF;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_demo_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_demo_data() TO service_role;
