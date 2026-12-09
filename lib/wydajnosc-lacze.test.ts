import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy szybkości na wolnym łączu (LTE, słaby zasięg).
 *
 * Na domowym Wi-Fi wszystko jest natychmiast, więc regresje w tej warstwie
 * widać dopiero wtedy, gdy trener stoi na boisku z jedną kreską zasięgu.
 * Ten test pilnuje trzech decyzji, które odpowiadają za odczuwalny czas:
 *
 *  1. klient pamięta ostatnio odwiedzone zakładki (`staleTimes.dynamic`),
 *     więc powrót na Pulpit nie jest nowym renderem po sieci,
 *  2. Sentry w przeglądarce (~133 kB gzip) NIE leci w krytycznej ścieżce —
 *     wczytuje się leniwie, po pierwszym malowaniu,
 *  3. dolna nawigacja korzysta z `<Link>` (prefetch w produkcji), a nie
 *     z pełnego przeładowania dokumentu.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const konfiguracja = () => czytaj('next.config.ts');
const instrumentacja = () => czytaj('instrumentation-client.ts');
const webVitals = () => czytaj('components', 'WebVitalsReporter.tsx');
const nawigacja = () => czytaj('components', 'BottomNav.tsx');
const splash = () => czytaj('app', 'start', 'page.tsx');

/** Źródło bez komentarzy — komentarze tłumaczą, czego w pliku NIE ma. */
function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

describe('szybkość na wolnym łączu', () => {
  it('router klienta pamięta trasy dynamiczne (staleTimes.dynamic > 0)', () => {
    const kod = bezKomentarzy(konfiguracja());

    // Domyślnie Next ma tu 0 s, czyli każde kliknięcie w zakładkę = nowe
    // żądanie RSC do serwera (na LTE kilkaset ms).
    const dynamiczny = kod.match(/dynamic:\s*(\d+)/)?.[1];
    expect(dynamiczny, 'brak staleTimes.dynamic w next.config.ts').toBeTruthy();
    expect(Number(dynamiczny)).toBeGreaterThanOrEqual(10);

    // Statyczne strony (np. /start) mogą siedzieć w cache dłużej.
    const statyczny = kod.match(/static:\s*(\d+)/)?.[1];
    expect(Number(statyczny)).toBeGreaterThanOrEqual(Number(dynamiczny));
  });

  it('Sentry w przeglądarce wczytuje się leniwie, nie na starcie', () => {
    const zrodlo = instrumentacja();
    const kod = bezKomentarzy(zrodlo);

    // Statyczny import wciąga ~133 kB gzip do bundla startowego.
    expect(kod).not.toMatch(/from\s+'@sentry\/nextjs'/);
    expect(kod).toContain("import('@sentry/nextjs')");

    // Kontrakt Nexta: eksport musi istnieć i być synchroniczny (stąd wrapper,
    // a nie `export const ... = Sentry.captureRouterTransitionStart`).
    expect(kod).toContain('export function onRouterTransitionStart');

    // Błędy z pierwszych sekund (przed wczytaniem SDK) nie mogą ginąć.
    expect(kod).toContain("addEventListener('error'");
    expect(kod).toContain("addEventListener('unhandledrejection'");
    expect(zrodlo).toContain('captureException');
  });

  it('raport słabych web-vitals też nie ciągnie SDK na start', () => {
    const kod = bezKomentarzy(webVitals());

    expect(kod).not.toMatch(/from\s+'@sentry\/nextjs'/);
    expect(kod).toContain("import('@sentry/nextjs')");

    // Wysyłamy wyłącznie metryki „poor” — inaczej ruch rósłby bez potrzeby.
    expect(kod).toContain("metric.rating !== 'poor'");
  });

  it('dolna nawigacja nawiguje po stronie klienta, z prefetchem', () => {
    const zrodlo = nawigacja();

    // `<Link>` z next/link prefetchuje trasy w produkcji (także szkielety
    // z loading.tsx), więc pierwszy klik nie czeka na pełne przeładowanie.
    expect(zrodlo).toContain("from 'next/link'");
    expect(bezKomentarzy(zrodlo)).not.toContain('prefetch={false}');
    expect(bezKomentarzy(zrodlo)).not.toMatch(/window\.location/);
  });

  it('/start nie czeka na hydratację Reacta, żeby przejść na Pulpit', () => {
    const zrodlo = splash();
    // Komentarz w pliku tłumaczy, dlaczego `StartRedirect` zniknął — asercje
    // muszą patrzeć na kod, nie na opis.
    const kod = bezKomentarzy(zrodlo);

    // Przekierowanie robi inline skrypt po pierwszym malowaniu splashu.
    // Klientcki `StartRedirect` wymagał ~190 kB JS i hydratacji — na LTE
    // to ~330 ms stania na napisie (1419 ms vs 1092 ms do nagłówka pulpitu).
    expect(kod).not.toContain('StartRedirect');
    expect(kod).toContain('dangerouslySetInnerHTML');
    expect(kod).toContain("location.replace('/dashboard')");

    // Splash musi się najpierw namalować (marka), stąd czekanie na DOM + ramki,
    // a nie natychmiastowe przejście z parsera HTML.
    expect(kod).toContain('DOMContentLoaded');
    expect(kod).toContain('requestAnimationFrame');

    // Bez JS zostaje zwykły link — inaczej użytkownik utknąłby na spinnerze.
    expect(kod).toContain('href="/dashboard"');

    // Sam komponent przekierowania nie może wrócić jako martwy plik.
    expect(existsSync(join(KORZEN, 'app', 'start', 'StartRedirect.tsx'))).toBe(false);
  });
});
