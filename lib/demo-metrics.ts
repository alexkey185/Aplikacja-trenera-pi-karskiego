import 'server-only';

import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Lekka analityka `/demo` (RODO).
 *
 * Zbieramy wyłącznie zbiorcze liczniki: dzień, nazwa zdarzenia, typ urządzenia
 * (`mobile` / `desktop`) i liczba. Bez IP, bez identyfikatorów użytkownika,
 * bez pełnego user-agenta i bez referera — w bazie nie da się z tego odtworzyć
 * pojedynczej osoby. Dzień liczy baza w strefie `Europe/Warsaw`
 * (`increment_demo_metric`), więc wieczorne wejścia nie wpadają do jutra.
 *
 * Zasady tego modułu:
 *  • **nigdy nie rzuca** — `/demo` i zapis obecności mają działać także wtedy,
 *    gdy baza metryk nie odpowiada; błąd trafia tylko do logów,
 *  • **waliduje wejście** przed RPC (dodatkowo baza ma własną białą listę),
 *  • **deduplikuje w pamięci procesu** po skrócie IP (SHA-256, obcinany do 16
 *    znaków — sam skrót nigdzie nie jest zapisywany), żeby odświeżanie strony
 *    i podwójne kliknięcia nie napompowały licznika. To best-effort: przy
 *    wielu instancjach serverless każda ma własną mapę, więc licznik może być
 *    minimalnie zawyżony — dla analityki demo to akceptowalne.
 */

export const ZDARZENIA_DEMO = [
  'demo_page_view',
  'demo_session_started',
  'demo_action_used',
] as const;

export type ZdarzenieDemo = (typeof ZDARZENIA_DEMO)[number];

export const URZADZENIA_DEMO = ['mobile', 'desktop'] as const;

export type UrzadzenieDemo = (typeof URZADZENIA_DEMO)[number];

const ZDARZENIA: ReadonlySet<string> = new Set(ZDARZENIA_DEMO);
const URZADZENIA: ReadonlySet<string> = new Set(URZADZENIA_DEMO);

/**
 * Okna deduplikacji per zdarzenie:
 *  • `demo_page_view` — 30 min, żeby F5 i powrót z logowania nie liczyły się
 *    jako nowi odwiedzający,
 *  • `demo_session_started` — 10 min, żeby podwójny submit `loginAsDemo` liczył
 *    się raz,
 *  • `demo_action_used` — 10 min, czyli „czy odwiedzający zrobił coś w demo”,
 *    a nie liczba tapnięć (jedno odhaczenie obecności wielokrotnie nie zawyża).
 */
const OKNA_DEDUPLIKACJI_MS: Record<ZdarzenieDemo, number> = {
  demo_page_view: 30 * 60 * 1000,
  demo_session_started: 10 * 60 * 1000,
  demo_action_used: 10 * 60 * 1000,
};

const MAKS_WPISOW_DEDUPLIKACJI = 5000;
const CZYSZCZENIE_STARSZYCH_NIZ_MS = 60 * 60 * 1000;
const ostatnioPoliczone = new Map<string, number>();

/** `mobile` dla telefonów/tabletów, w pozostałych przypadkach `desktop`. */
export function klasyfikujUrzadzenie(userAgent: string | null | undefined): UrzadzenieDemo {
  const ua = (userAgent ?? '').toLowerCase();
  return /mobi|android|iphone|ipad|ipod/.test(ua) ? 'mobile' : 'desktop';
}

/**
 * Klucz deduplikacji z adresu IP żądania — skrót, nigdy surowy adres.
 * `null`, gdy nagłówki nie podają IP (np. lokalnie) — wtedy liczymy każde
 * wywołanie, zamiast sklejać wszystkich w jeden klucz.
 */
export function kluczDeduplikacjiZadania(naglowki: {
  get(nazwa: string): string | null;
}): string | null {
  const ip =
    naglowki.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    naglowki.get('x-real-ip')?.trim() ||
    '';
  if (!ip) return null;
  return createHash('sha256').update(ip).digest('hex').slice(0, 16);
}

function czyDuplikat(event: ZdarzenieDemo, klucz: string | null, teraz: number): boolean {
  if (!klucz) return false;

  const okno = OKNA_DEDUPLIKACJI_MS[event];
  if (okno <= 0) return false;

  if (ostatnioPoliczone.size >= MAKS_WPISOW_DEDUPLIKACJI) {
    for (const [wpis, czas] of ostatnioPoliczone) {
      if (teraz - czas > CZYSZCZENIE_STARSZYCH_NIZ_MS) ostatnioPoliczone.delete(wpis);
    }
    if (ostatnioPoliczone.size >= MAKS_WPISOW_DEDUPLIKACJI) ostatnioPoliczone.clear();
  }

  const wpis = `${event}:${klucz}`;
  const poprzedni = ostatnioPoliczone.get(wpis);
  if (poprzedni !== undefined && teraz - poprzedni < okno) return true;

  // Znacznik ustawiamy PRZED wywołaniem RPC: gdy baza metryk leży, kolejne
  // żądania z tego samego IP w oknie nie dobijają jej ponownie.
  ostatnioPoliczone.set(wpis, teraz);
  return false;
}

/**
 * Zapisuje jedno zdarzenie demo (licznik +1). Nigdy nie rzuca.
 *
 * @param event - jedna z wartości `ZDARZENIA_DEMO`
 * @param device - `mobile` albo `desktop`
 * @param opcje.kluczDeduplikacji - skrót z `kluczDeduplikacjiZadania`; bez
 *   niego każde wywołanie zwiększa licznik
 */
export async function zapiszMetrykeDemo(
  event: string,
  device: string,
  opcje: { kluczDeduplikacji?: string | null } = {},
): Promise<void> {
  if (!ZDARZENIA.has(event)) {
    console.warn(`[demo-metrics] Pominięto nieznane zdarzenie: ${event}`);
    return;
  }
  if (!URZADZENIA.has(device)) {
    console.warn(`[demo-metrics] Pominięto nieznane urządzenie: ${device}`);
    return;
  }

  if (czyDuplikat(event as ZdarzenieDemo, opcje.kluczDeduplikacji ?? null, Date.now())) {
    return;
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.rpc('increment_demo_metric', {
      p_event: event,
      p_device: device,
    });
    if (error) console.error('[demo-metrics] RPC increment_demo_metric:', error);
  } catch (blad) {
    console.error('[demo-metrics] Wyjątek zapisu metryki:', blad);
  }
}
