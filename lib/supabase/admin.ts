// lib/supabase/admin.ts
import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Klient `service_role` — jeden na proces.
 *
 * Wcześniej każde wywołanie budowało nowego klienta: nowy klient GoTrue, nowy
 * wrapper `fetch` i ponowne czytanie env. W trasach, które w jednym żądaniu
 * wołają limiter, push i zapis (cron, deklaracje, zaproszenia), wychodziło
 * z tego kilka klientów na jedno kliknięcie. Klient jest bezstanowy
 * (`persistSession: false`, `autoRefreshToken: false`), więc trzymanie go
 * w module jest bezpieczne: nie nosi sesji użytkownika, nie ma czego
 * „przenieść” między żądaniami.
 *
 * Inicjalizacja jest leniwa, bo moduł importują też build i testy, w których
 * env może jeszcze nie istnieć. Nazwa zostaje `createAdminClient`, żeby nie
 * ruszać kilkunastu call-site'ów.
 */
let klientAdmina: SupabaseClient<Database> | null = null;

export const createAdminClient = (): SupabaseClient<Database> => {
  if (klientAdmina) return klientAdmina;

  klientAdmina = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  return klientAdmina;
};