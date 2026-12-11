// ═══════════════════════════════════════════════════════════
// Content-Security-Policy dla aplikacji
//
// Polityka startuje w trybie **raportującym** (`…-Report-Only`), czyli
// przeglądarka NIE blokuje niczego — tylko wypisuje naruszenia w konsoli
// i (jeśli jest dokąd) wysyła je do Sentry. To celowo: egzekwowanie CSP
// w aplikacji, która ma inline skrypt motywu w `app/layout.tsx` i statyczny
// landing w `public/` (bez nonce, bo nie jest renderowany przez serwer),
// wyłączyłoby połowę interfejsu przy pierwszym żądaniu.
//
// Kolejność pracy (żeby CSP w ogóle coś znaczyło):
//  1. teraz: raport-only z `script-src 'unsafe-inline'` — wyłapujemy
//     naruszenia `connect-src`/`img-src`/`form-action`, czyli realne
//     kierunki wycieku danych, nie szum wokół bootstrapu Nexta;
//  2. później: nonce w proxy + `'strict-dynamic'` i usunięcie
//     `'unsafe-inline'` (osobna zmiana, bo dotyka inline skryptu motywu
//     i landingu, a nonce wymusza renderowanie dynamiczne);
//  3. na końcu: zmiana nagłówka na egzekwujący.
//
// `frame-ancestors` i `report-uri` w trybie report-only są zgodnie ze
// specyfikacją ignorowane — trzymamy je tutaj, żeby polityka egzekwująca
// była dokładnie tą samą linią, a nie osobnym, „prawie takim samym” tekstem.
// ═══════════════════════════════════════════════════════════

type OpcjeCsp = {
  /** `NEXT_PUBLIC_SUPABASE_URL` — z niego biorą się REST, Storage i Realtime. */
  supabaseUrl?: string | null;
  /** `NEXT_PUBLIC_SENTRY_DSN` — daje miejsce, do którego lecą naruszenia. */
  sentryDsn?: string | null;
  /** W trybie deweloperskim React używa `eval` do odtwarzania stacków. */
  isDev?: boolean;
};

/** Sam host (bez protokołu i ścieżki) z adresu projektu Supabase. */
export function hostSupabase(supabaseUrl?: string | null): string | null {
  if (!supabaseUrl) return null;
  try {
    return new URL(supabaseUrl).host || null;
  } catch {
    return null;
  }
}

/**
 * Adres, na który przeglądarka wyśle raporty o naruszeniach CSP.
 *
 * Sentry przyjmuje je pod `/api/<projekt>/security/?sentry_key=<klucz>`
 * na tym samym hoście, co ingest zdarzeń — a ten jest w DSN. Klucz jest
 * publiczny (tak samo jak w DSN), więc nie ma tu nic do ukrywania.
 * Zwraca `null`, gdy DSN jest niepoprawny: brak raportów jest lepszy niż
 * wywalony build.
 */
export function endpointRaportowSentry(sentryDsn?: string | null): string | null {
  if (!sentryDsn) return null;
  try {
    const dsn = new URL(sentryDsn);
    const projekt = dsn.pathname.replace(/^\/+/, '');
    const klucz = dsn.username;
    if (!projekt || !klucz) return null;
    return `${dsn.protocol}//${dsn.host}/api/${projekt}/security/?sentry_key=${klucz}`;
  } catch {
    return null;
  }
}

/**
 * Składa wartość nagłówka `Content-Security-Policy(…-Report-Only)`.
 *
 * Wynik jest jednoliniowy i bez pustych spacji, bo trafia wprost do nagłówka
 * HTTP — tam nie ma miejsca na wcięcia z szablonu.
 */
export function budujCsp({ supabaseUrl, sentryDsn, isDev = false }: OpcjeCsp = {}): string {
  const host = hostSupabase(supabaseUrl);
  const supabase = host ? `https://${host}` : null;
  // Realtime (powiadomienia, subskrypcje) jedzie po WebSocket — `https:` go nie pokrywa.
  const realtime = host ? `wss://${host}` : null;
  const raporty = endpointRaportowSentry(sentryDsn);
  const sentryIngest = raporty ? new URL(raporty).origin : null;

  const dyrektywy: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    // `'unsafe-inline'` zostaje do czasu wprowadzenia nonce (patrz nagłówek pliku).
    ['script-src', ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])]],
    // Style w `<style>` i atrybuty `style=` (m.in. ekran logowania, splash).
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', ...(supabase ? [supabase] : [])]],
    ['font-src', ["'self'", 'data:']],
    [
      'connect-src',
      [
        "'self'",
        ...(supabase ? [supabase] : []),
        ...(realtime ? [realtime] : []),
        ...(sentryIngest ? [sentryIngest] : []),
      ],
    ],
    // `sw.js` rejestruje się z własnego origin; `blob:` na wypadek workera z chunka.
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    // Formularze (logowanie, zaproszenia) wysyłają wyłącznie do nas.
    ['form-action', ["'self'"]],
    // Odpowiednik `X-Frame-Options: SAMEORIGIN` — w report-only ignorowane.
    ['frame-ancestors', ["'self'"]],
  ];

  if (raporty) dyrektywy.push(['report-uri', [raporty]]);

  return dyrektywy.map(([nazwa, wartosci]) => `${nazwa} ${wartosci.join(' ')}`).join('; ') + ';';
}
