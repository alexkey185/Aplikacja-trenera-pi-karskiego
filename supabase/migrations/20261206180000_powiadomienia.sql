-- ═══════════════════════════════════════════════════════════════
-- Powiadomienia: subskrypcje web push + znaczniki odczytu panelu
--
-- Dwie niezależne rzeczy:
--  1) push_subscriptions — gdzie wysłać powiadomienie systemowe.
--     Jeden użytkownik może mieć wiele urządzeń (telefon + laptop).
--  2) panel_odczyty — kiedy użytkownik ostatnio otworzył swój panel.
--     Pozwala policzyć „nowe decyzje trenera” bez wysyłania e-maila.
--
-- Oba dostępy idą przez zwykłego klienta (RLS „tylko własne wiersze”).
-- Wysyłka push używa service_role (musi czytać subskrypcje innych osób),
-- więc tabele nie mają uprawnień dla anon.
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- 1. Subskrypcje push
--    `endpoint` jest unikalny globalnie (URL usługi push przeglądarki),
--    dzięki czemu ponowna subskrypcja tego samego urządzenia to UPSERT,
--    a nie duplikat.
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint)
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx
  ON public.push_subscriptions (user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.push_subscriptions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated;
-- bigserial: INSERT z klienta potrzebuje prawa do sekwencji. Blok jest
-- warunkowy, żeby ponowne uruchomienie migracji nie wywaliło się, gdy tabela
-- już istnieje pod inną nazwą sekwencji.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class
    WHERE relkind = 'S' AND relname = 'push_subscriptions_id_seq'
  ) THEN
    GRANT USAGE, SELECT ON SEQUENCE public.push_subscriptions_id_seq TO authenticated;
  END IF;
END $$;

DROP POLICY IF EXISTS push_subscriptions_select_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_select_own
  ON public.push_subscriptions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS push_subscriptions_insert_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_insert_own
  ON public.push_subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS push_subscriptions_update_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_update_own
  ON public.push_subscriptions
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS push_subscriptions_delete_own ON public.push_subscriptions;
CREATE POLICY push_subscriptions_delete_own
  ON public.push_subscriptions
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────
-- 2. Znaczniki odczytu panelu
--    Jeden wiersz na użytkownika; brak wiersza = „nigdy nie widział”,
--    czyli wszystkie decyzje są nowe (bezpieczny domyślny stan).
-- ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.panel_odczyty (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  rodzic_panel_at timestamptz,
  trener_panel_at timestamptz
);

ALTER TABLE public.panel_odczyty ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.panel_odczyty FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.panel_odczyty TO authenticated;

DROP POLICY IF EXISTS panel_odczyty_select_own ON public.panel_odczyty;
CREATE POLICY panel_odczyty_select_own
  ON public.panel_odczyty
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS panel_odczyty_insert_own ON public.panel_odczyty;
CREATE POLICY panel_odczyty_insert_own
  ON public.panel_odczyty
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS panel_odczyty_update_own ON public.panel_odczyty;
CREATE POLICY panel_odczyty_update_own
  ON public.panel_odczyty
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
