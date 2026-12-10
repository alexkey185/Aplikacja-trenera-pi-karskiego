-- ═══════════════════════════════════════════════════════════════
-- Lista obecności: znacznik ostatniego zapisu (`obecnosc.updated_at`)
-- ---------------------------------------------------------------
-- Ustalenie z trenerem (grudzień 2026): na liście obecności widoczny jest
-- ZAWSZE ostatni zapis — obojętnie, kto go zrobił. Rodzic zgłasza
-- obecność, a trener potem zmienia na nieobecność → widać wpis trenera.
-- I odwrotnie: trener odhacza nieobecność przed zajęciami, a rodzic
-- zmienia zdanie na „będzie” → widać deklarację rodzica.
--
-- Kolejność dało się dotąd ustalić tylko dla deklaracji
-- (`deklaracje_obecnosci.updated_at`, ustawiany jawnie w akcji rodzica).
-- `obecnosc` miała wyłącznie `created_at`, którego RPC `zapisz_obecnosc`
-- NIE rusza w `ON CONFLICT DO UPDATE` — po drugim tapnięciu trenera wiersz
-- nadal wyglądał na „pierwszy zapis”. Dlatego dochodzi osobna kolumna,
-- a trigger pilnuje jej przy KAŻDYM UPDATE: także tym z RPC i z przyszłych
-- ścieżek zapisu (np. importu CSV), bez przepisywania ciał funkcji.
--
-- Wiersze historyczne dostają czas utworzenia, a nie czas migracji —
-- inaczej cała stara lista obecności wygrałaby z każdą deklaracją rodzica.
-- ═══════════════════════════════════════════════════════════════

-- Kolumnę dodajemy tylko razem z backfillem i tylko wtedy, gdy jej jeszcze nie
-- ma. Bez tego warunku ponowne uruchomienie pliku (np. ręcznie z SQL Editora)
-- przestawiłoby `updated_at` na `created_at` przy KAŻDYM wierszu, a stojący
-- już trigger podbiłby go do `now()` — cała historia wygrałaby wtedy
-- z deklaracjami rodziców.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'obecnosc'
       AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE public.obecnosc
      ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

    UPDATE public.obecnosc
       SET updated_at = created_at
     WHERE created_at IS NOT NULL;
  END IF;
END
$$;

COMMENT ON COLUMN public.obecnosc.updated_at IS
  'Czas ostatniego zapisu statusu przez trenera. Razem z deklaracje_obecnosci.updated_at rozstrzyga, kto zapisał ostatni (widoczny status na liście obecności).';

CREATE OR REPLACE FUNCTION public.obecnosc_znacznik_zapisu()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS obecnosc_znacznik_zapisu ON public.obecnosc;

CREATE TRIGGER obecnosc_znacznik_zapisu
  BEFORE UPDATE ON public.obecnosc
  FOR EACH ROW
  EXECUTE FUNCTION public.obecnosc_znacznik_zapisu();

-- Funkcja triggerowa nie jest wywoływana z API — wystarczy, że wykona ją
-- trigger. Odbieramy EXECUTE, żeby nie wisiała jako dodatkowy punkt wejścia.
REVOKE ALL ON FUNCTION public.obecnosc_znacznik_zapisu() FROM PUBLIC, anon;
