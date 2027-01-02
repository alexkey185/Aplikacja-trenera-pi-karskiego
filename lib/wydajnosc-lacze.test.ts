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
 *     z pełnego przeładowania dokumentu,
 *  4. service worker odbiera Navigation Preload (dokument leci równolegle
 *     z wybudzaniem uśpionego workera), ale przekierowania oddaje przeglądarce
 *     — inaczej `/dashboard` rodzica renderowałby treść `/rodzic`,
 *  5. panel rodzica nie chodzi do bazy kaskadą (wydarzenia i ikona „Panel
 *     trenera” nie czekają na wcześniejsze rundy).
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const konfiguracja = () => czytaj('next.config.ts');
const instrumentacja = () => czytaj('instrumentation-client.ts');
const webVitals = () => czytaj('components', 'WebVitalsReporter.tsx');
const mostekSentry = () => czytaj('lib', 'sentry-mostek.ts');
const nawigacja = () =>
  [
    czytaj('components', 'BottomNav.tsx'),
    czytaj('components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'),
    czytaj('components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'),
  ].join('\n');
const splash = () => czytaj('app', 'start', 'page.tsx');
const serviceWorker = () => czytaj('public', 'sw.js');
const panelRodzica = () => czytaj('lib', 'rodzic.ts');
const layoutRodzica = () => czytaj('app', '(rodzic)', 'layout.tsx');

/**
 * Źródło bez komentarzy — komentarze tłumaczą, czego w pliku NIE ma.
 *
 * Najpierw linie `//`, potem bloki: kolejność ma znaczenie, bo `/*` bywa
 * w środku komentarza liniowego (np. glob `/_next/static/*`) i wtedy naiwne
 * wycinanie bloków zabiera ze sobą cały fragment kodu aż do następnego `*​/`.
 */
function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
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

    // Mostek dla innych modułów klienckich — jedyna droga do SDK w przeglądarce.
    expect(kod).toContain('window.__talentSentry =');
    expect(zrodlo).toContain('captureMessage');
  });

  it('raport słabych web-vitals nie otwiera własnego importu SDK', () => {
    const kod = bezKomentarzy(webVitals());

    // Statyczny import wciąga SDK na start, a dynamiczny otwiera drugi punkt
    // importu obok instrumentation-client.ts. Ma iść przez mostek.
    expect(kod).not.toMatch(/from\s+'@sentry\/nextjs'/);
    expect(kod).not.toMatch(/import\s*\(\s*['"]@sentry\/nextjs['"]\s*\)/);
    expect(kod).toContain("from '@/lib/sentry-mostek'");
    expect(kod).toContain('wyslijWiadomoscDoSentry(');

    const mostek = bezKomentarzy(mostekSentry());
    expect(mostek).not.toContain('@sentry/nextjs');
    expect(mostek).toContain('window.__talentSentry?.captureMessage');

    // Wysyłamy wyłącznie metryki „poor” — inaczej ruch rósłby bez potrzeby.
    expect(kod).toContain("metric.rating !== 'poor'");
  });

  it('dolna nawigacja nawiguje po stronie klienta, z prefetchem po sygnale intencji', () => {
    const zrodlo = nawigacja();
    const kod = bezKomentarzy(zrodlo);

    // `<Link>` z next/link nawiguje po stronie klienta (bez przeładowania
    // dokumentu). Sam prefetch jest jednak świadomie WYŁĄCZONY automatycznie:
    // przy `cacheComponents: false` `prefetch={true}` to pełny render trasy
    // po stronie serwera, a nawigacja trenera stoi w DOM dwa razy (sidebar od
    // `md` + kapsuła mobilna), więc wejście na `/dashboard` odpalało salwę
    // ~16 wywołań funkcji. Trasę dogrzewa `router.prefetch()` na
    // `pointerenter`/`pointerdown`/`focus` (`uzycie-prefetch.ts`).
    expect(zrodlo).toContain("from 'next/link'");
    expect(kod).toContain('prefetch={false}');
    expect(kod).toContain('usePrefetchTrasy');
    expect(kod).not.toMatch(/window\.location/);

    // Każdy link trenera ma `prefetch={false}` — inaczej automatyczny prefetch
    // wraca i salwa wraca razem z nim.
    for (const plik of [
      ['components', 'BottomNav.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'],
    ] as const) {
      const plikKod = bezKomentarzy(czytaj(...plik));
      expect(plikKod, plik.join('/')).not.toContain('prefetch={true}');
    }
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
    // Cel przejścia bierze się z ciasteczka `talent_last_panel` (rodzic pomija
    // `307 /dashboard → /rodzic`), a domyślnym celem zostaje Pulpit.
    expect(kod).toContain('SKRYPT_PRZEKIEROWANIA_STARTU');
    const skrypt = czytaj('lib', 'start-cel.ts');
    expect(skrypt).toContain("location.replace(cel())");
    expect(skrypt).toContain("CEL_STARTU_DOMYSLNY = '/dashboard'");
    expect(skrypt).toContain("CEL_STARTU_RODZIC = '/rodzic'");

    // Splash musi się najpierw namalować (marka), stąd czekanie na DOM + ramki,
    // a nie natychmiastowe przejście z parsera HTML. Skrypt żyje w
    // `lib/start-cel.ts` (eksportowany jako `SKRYPT_PRZEKIEROWANIA_STARTU`).
    expect(skrypt).toContain('DOMContentLoaded');
    expect(skrypt).toContain('requestAnimationFrame');

    // Bez JS zostaje zwykły link — inaczej użytkownik utknąłby na spinnerze.
    expect(kod).toContain('href="/dashboard"');

    // Sam komponent przekierowania nie może wrócić jako martwy plik.
    expect(existsSync(join(KORZEN, 'app', 'start', 'StartRedirect.tsx'))).toBe(false);
  });

  it('service worker odbiera Navigation Preload, a przekierowania oddaje przeglądarce', () => {
    const zrodlo = serviceWorker();
    const kod = bezKomentarzy(zrodlo);

    // Preload: dokument leci do serwera RÓWNOLEGLE z wybudzaniem uśpionego
    // workera. Bez niego telefon po dłuższej przerwie najpierw wskrzesza SW,
    // a dopiero potem prosi o dokument — na LTE to setki ms patrzenia w splash.
    expect(kod).toContain('navigationPreload.enable()');
    // Feature-detect: Safari < 16.4 nie ma tego API i musi dostać starą ścieżkę.
    expect(kod).toContain('self.registration.navigationPreload');
    expect(kod).toContain('event.preloadResponse');

    // Nawigacja używa gotowej odpowiedzi preloadu, a nie drugiego `fetch`.
    expect(kod).toMatch(/request\.mode === 'navigate'/);
    expect(kod).toContain('pobierzDokument');

    // Przekierowania (/dashboard → /rodzic, → /auth/login) nie mogą wrócić jako
    // `opaqueredirect`: `respondWith` by je odrzucił, a treść innej trasy pod
    // starym adresem rozjechałaby router i historię.
    expect(kod).toContain("redirect: 'manual'");
    expect(kod).toContain('Response.redirect');

    // Nowa wersja workera czeka na klik „Odśwież” — świadomie bez
    // `skipWaiting()` w `install`, żeby nie przeładować aplikacji w środku pracy.
    const instalacja = kod.slice(
      kod.indexOf("addEventListener('install'"),
      kod.indexOf("addEventListener('message'"),
    );
    expect(instalacja).not.toContain('skipWaiting');
  });

  it('panel rodzica nie chodzi do bazy kaskadą', () => {
    const kod = bezKomentarzy(panelRodzica());

    // Runda 1 (N5): opieka + zawodnik + drużyna jednym JOIN-em PostgREST-a.
    // Wcześniej były to trzy kolejne zapytania (`zawodnik_opiekunowie` →
    // `zawodnicy` → `druzyny`), czyli dwie zbędne rundy przed pierwszym
    // pikselem panelu.
    const rundaOpieki = kod.slice(
      kod.indexOf("from('zawodnik_opiekunowie')"),
      kod.indexOf('const druzynyMap'),
    );
    expect(rundaOpieki).toContain('zawodnik:zawodnicy!inner(');
    expect(rundaOpieki).toContain('druzyna:druzyny(');
    expect(rundaOpieki).not.toContain(".from('zawodnicy')");
    expect(rundaOpieki).not.toContain(".from('druzyny')");
    // Sortowanie po nazwisku musi zostać, tylko przeniesione do JS — PostgREST
    // nie sortuje po zagnieżdżonym zasobie.
    expect(rundaOpieki).toContain("localeCompare(b.nazwisko, 'pl')");

    // Runda 2: frekwencja i najbliższe wydarzenia potrzebują wyłącznie id
    // z rundy 1, więc idą jednym `Promise.all` (wcześniej wydarzenia czekały
    // na drużyny i frekwencję — na LTE kilkaset ms na wejściu).
    const drugaRunda = kod.slice(kod.indexOf('const druzynyMap'), kod.indexOf('const idsWydarzen'));
    expect(drugaRunda).toContain('Promise.all');
    expect(drugaRunda).toMatch(/from\('obecnosc'\)/);
    expect(drugaRunda).toMatch(/from\('treningi'\)/);

    // Runda 3: deklaracje i wpisy trenera dotyczą tych samych wydarzeń — też
    // równolegle.
    const trzeciaRunda = kod.slice(kod.indexOf('const idsWydarzen'), kod.indexOf('const wydarzenia'));
    expect(trzeciaRunda).toContain('Promise.all');
    expect(trzeciaRunda).toContain('getWpisyObecnosci');
    expect(trzeciaRunda).not.toContain('await supabase');
  });


  it('nagłówek rodzica nie czeka na zapytanie o panel trenera', () => {
    const kod = bezKomentarzy(layoutRodzica());

    // `getDruzyny()` (runda do bazy) służy tylko decyzji o ikonie tarczy —
    // musi siedzieć w komponencie za `<Suspense>`, nie w layoucie.
    expect(kod).not.toContain('getDruzyny');
    expect(kod).toMatch(/<Suspense fallback=\{null\}>\s*<PanelTreneraLink \/>/);

    const link = bezKomentarzy(czytaj('components', 'PanelTreneraLink.tsx'));
    expect(link).toContain('await getDruzyny()');
    expect(link).toContain('href="/dashboard"');
    // Opiekun bez roli trenera nie dostaje martwego linku do panelu kadry.
    expect(link).toContain("rola !== 'rodzic'");
  });

  it('start aplikacji ma własny pomiar na wolnym łączu', () => {
    // Pomiar landingu nic nie mówi o PWA: inna trasa, inny koszt (splash +
    // dokument Pulpitu + service worker). `perf:start` mierzy właśnie to.
    expect(existsSync(join(KORZEN, 'scripts', 'measure-app-start.mjs'))).toBe(true);
    expect(czytaj('package.json')).toContain('"perf:start"');
  });

  it('strona nie robi z <body> drugiego kontenera przewijania', () => {
    const kod = bezKomentarzy(czytaj('app', 'globals.css'));
    const regula = kod.match(/html,\s*body\s*\{[^}]*\}/)?.[0] ?? '';

    expect(regula, 'brak reguły `html, body` w globals.css').toContain('overflow-x: clip');

    // `overflow-x: hidden` wymusza na elemencie `overflow-y: auto`, więc
    // `<body>` stawał się drugim kontenerem przewijania, a iOS zostawiał w nim
    // przesunięcie po poziomym „odbiciu” gestem — cała aplikacja „pływała”
    // i była ucięta z lewej do końca życia widoku.
    expect(regula).not.toMatch(/overflow-x:\s*hidden/);
    expect(regula).not.toMatch(/overflow:\s*hidden/);
  });
});
