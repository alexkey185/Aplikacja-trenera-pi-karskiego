-- ═══════════════════════════════════════════════════════════════════════════════
-- Treningi — opcjonalny czas trwania wydarzenia (`czas_trwania_min`)
--
-- Jedna kolumna, zero zmian w RPC. `get_treningi_z_frekwencja` zostaje
-- nietknięta (pulpit trenera nadal pokazuje tylko godzinę rozpoczęcia), a nowe
-- pole czytają wyłącznie formularze trenera i widoki rodzica (zwykłe `select`
-- po kolumnie).
--
-- Co się zmienia:
--   * `public.treningi.czas_trwania_min` — liczba minut albo `NULL` (brak).
--     Wartość `NULL` jest domyślna i w pełni poprawna: stare wydarzenia i nowe
--     bez wybranego czasu trwania działają dokładnie tak jak dotąd.
--   * `CHECK` pilnuje sensownego zakresu (1–480 min) także dla zapisów spoza
--     aplikacji. Dozwolone wartości w UI/Zod to 60, 75 i 90 — to reguła
--     produktu (`lib/schemas.ts`), nie bazy: dzięki temu przyszłe „45 min”
--     nie wymaga migracji.
--   * W bazie trzymamy LICZBĘ MINUT, a nie godzinę końca — zmiana godziny
--     startu (pojedynczego wydarzenia albo całej serii) automatycznie przelicza
--     przedział `17:00–18:30` widoczny u rodzica.
--
-- Idempotencja: kolumna przez `ADD COLUMN IF NOT EXISTS`, ograniczenie przez
-- `DO $$ ... IF NOT EXISTS (pg_constraint)`. Ponowne uruchomienie nic nie psuje.
--
-- Jak sprawdzić po wdrożeniu:
--   select column_name, data_type, is_nullable from information_schema.columns
--   where table_schema = 'public' and table_name = 'treningi'
--     and column_name = 'czas_trwania_min';
--   -- oczekiwane: integer, YES
--
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.treningi'::regclass
--     and conname = 'treningi_czas_trwania_min_check';
--   -- oczekiwane: CHECK (czas_trwania_min IS NULL OR ...)
--
-- Kolejność: `npm run types:db` musi pójść PO wgraniu tego pliku — inaczej
-- wygenerowane typy nie znają kolumny `czas_trwania_min`.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── 1. Kolumna ────────────────────────────────────────────────────────────────

ALTER TABLE public.treningi
  ADD COLUMN IF NOT EXISTS czas_trwania_min integer;

COMMENT ON COLUMN public.treningi.czas_trwania_min IS
  'Opcjonalny czas trwania wydarzenia w minutach (NULL = brak). Rodzic widzi wtedy przedział „17:00–18:30” zamiast samej godziny startu.';

-- ── 2. Zakres wartości ────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.treningi'::regclass
      AND conname = 'treningi_czas_trwania_min_check'
  ) THEN
    ALTER TABLE public.treningi
      ADD CONSTRAINT treningi_czas_trwania_min_check
      CHECK (czas_trwania_min IS NULL OR (czas_trwania_min > 0 AND czas_trwania_min <= 480));
  END IF;
END;
$$;

-- ── 3. Cache schematu PostgREST ───────────────────────────────────────────────
-- Bez przeładowania `select('..., czas_trwania_min')` mogłoby polecieć ze
-- starym cache i wrócić `PGRST204` („column not found”).

NOTIFY pgrst, 'reload schema';
