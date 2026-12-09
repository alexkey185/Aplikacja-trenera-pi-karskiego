import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy szybkości na wolnym łączu (LTE, słaby zasięg).
 *
 * Na domowym Wi-Fi wszystko jest natychmiast, więc regresje w tej warstwie
 * widać dopiero wtedy, gdy trener stoi na boisku z jedną kreską zasięgu.
 * Ten test pilnuje decyzji, które odpowiadają za odczuwalny czas:
 *
 *  1. klient pamięta ostatnio odwiedzone zakładki (`staleTimes.dynamic`),
 *     więc powrót na Pulpit nie jest nowym renderem po sieci,
 *  2. Sentry w przeglądarce (~124 kB gzip) NIE leci w krytycznej ścieżce —
 *     wczytuje się dopiero przy bezczynności albo po pierwszej interakcji,
 *     bo wcześniej zabierał pasmo danym pierwszego ekranu,
 *  3. ikona PWA otwiera Pulpit bezpośrednio (`start_url`), a nie przez splash,
 *     czyli o jeden dokument i jeden TTFB mniej,
 *  4. rodzic na `/dashboard` jest odsyłany do `/rodzic` PRZED wyrenderowaniem
 *     shella trenera — zimny start PWA nie może mu pokazać obcego ekranu,
 *  5. dolna nawigacja korzysta z `<Link>` (prefetch w produkcji), a nie
 *     z pełnego przeładowania dokumentu.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const konfiguracja = () => czytaj('next.config.ts');
const instrumentacja = () => czytaj('instrumentation-client.ts');
const webVitals = () => czytaj('components', 'WebVitalsReporter.tsx');
const nawigacja = () => czytaj('components', 'BottomNav.tsx');
const splash = () => czytaj('app', 'start', 'page.tsx');
const ukladTrenera = () => czytaj('app', '(app)', 'layout.tsx');

/** Manifest PWA jako obiekt — `start_url` i `id` decydują o starcie z ikony. */
const manifest = () =>
  JSON.parse(czytaj('public', 'manifest.json')) as {
    start_url?: string;
    id?: string;
    scope?: string;
    display?: string;
  };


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

    // Statyczny import wciąga ~124 kB gzip do bundla startowego.
    expect(kod).not.toMatch(/from\s+'@sentry\/nextjs'/);
    expect(kod).toContain("import('@sentry/nextjs')");

    // Kontrakt Nexta: eksport musi istnieć i być synchroniczny (stąd wrapper,
    // a nie `export const ... = Sentry.captureRouterTransitionStart`).
    expect(kod).toContain('export function onRouterTransitionStart');

    // Błędy z pierwszych sekund (przed wczytaniem SDK) nie mogą ginąć.
    expect(kod).toContain("addEventListener('error'");
    expect(kod).toContain("addEventListener('unhandledrejection'");
    expect(zrodlo).toContain('captureException');

    // Sam `load` to za wczesny moment: przeglądarka dociąga wtedy jeszcze dane
    // pierwszego ekranu (payload RSC, fonty), więc 124 kB monitoringu zabierało
    // pasmo temu, co użytkownik widzi. SDK ma czekać na bezczynność wątku…
    expect(kod).toContain('requestIdleCallback');
    expect(kod).toMatch(/OPOZIENIE_PO_LOAD_MS\s*=\s*\d{4,}/);
    // …albo na pierwszą interakcję, czyli moment, w którym pierwszy ekran jest
    // już za nami.
    expect(kod).toContain("'pointerdown'");
    expect(kod).toContain("'keydown'");
    // Nie ma już dociągania SDK wprost z `load`.
    expect(kod).not.toContain("addEventListener('load', wczytajSdk");
    // I zostaje twardy budzik: `load` na słabym łączu potrafi nie przyjść wcale.
    expect(kod).toContain('ZAPASOWY_BUDZIK_MS');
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

describe('start PWA z ikony — prosto na Pulpit', () => {
  it('ikona otwiera Pulpit, a nie splash', () => {
    // Splash to dodatkowy dokument: TTFB + transfer HTML + parse, zanim
    // wystartuje prawdziwy ekran. Na LTE to ~150–250 ms czystej straty,
    // a dla kogoś, kto ma aplikację na ekranie głównym, landing nie wnosi nic.
    expect(manifest().start_url).toBe('/dashboard');
    expect(manifest().start_url).not.toBe('/start');
  });

  it('tożsamość aplikacji zostaje przy starym adresie startowym', () => {
    // Bez `id` przeglądarka liczy tożsamość PWA z `start_url`. Zmiana
    // `start_url` bez `id` = inna aplikacja, więc ikony zainstalowane wcześniej
    // NIGDY nie dostałyby nowego adresu startowego (aktualizacja manifestu
    // byłaby odrzucona jako niezgodna tożsamość).
    expect(manifest().id).toBe('/start');
    expect(manifest().scope).toBe('/');
  });

  it('stare instalacje nadal mają /start z przekierowaniem', () => {
    // Ikony zainstalowane przed zmianą otwierają /start i muszą tam dostać
    // natychmiastowe przejście na Pulpit, a nie biały ekran.
    expect(existsSync(join(KORZEN, 'app', 'start', 'page.tsx'))).toBe(true);
    expect(bezKomentarzy(splash())).toContain("location.replace('/dashboard')");
  });

  it('rodzic jest odsyłany, zanim powstanie shell trenera', () => {
    const kod = bezKomentarzy(ukladTrenera());

    // `start_url = /dashboard` dotyczy też rodziców. Rola musi być sprawdzona
    // PRZED wyrenderowaniem dolnej nawigacji trenera — inaczej przy zimnym
    // starcie PWA mignie im obcy ekran, zanim zobaczą swój panel.
    const sprawdzenieRoli = kod.indexOf('await isParentOnly()');
    const przekierowanie = kod.indexOf("redirect('/rodzic')");
    const shellTrenera = kod.indexOf('<BottomNav');

    expect(sprawdzenieRoli).toBeGreaterThan(-1);
    expect(przekierowanie).toBeGreaterThan(sprawdzenieRoli);
    expect(shellTrenera).toBeGreaterThan(przekierowanie);
  });
});

