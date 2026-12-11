// Pomiar startu aplikacji (PWA): od ikony (`/start`) do nagłówka Pulpitu,
// w warunkach słabego LTE i na telefonie. Raportuje czas do nagłówka, FCP/LCP,
// liczbę DOCUMENTÓW pobranych po drodze (splash + Pulpit + ewentualne 3xx),
// tonaż transferu oraz to, czy stronę kontroluje service worker i czy ma
// włączony Navigation Preload.
//
// Użycie:
//   node scripts/measure-app-start.mjs                        # http://localhost:3000
//   node scripts/measure-app-start.mjs https://www.talentapp.pl
//
// Zmienne środowiskowe:
//   RUNS=2              # przebiegi na profil sieci (domyślnie 2)
//   CPU_RATE=4          # throttling CPU (1 = bez)
//   APP_EMAIL/APP_HASLO # logowanie przed pomiarem; bez nich mierzymy ścieżkę bez sesji
//   BEZ_SW=1            # wyrejestrowuje service workera (pomiar „jak bez PWA”)
//   CEL='h1, h2'        # selektor pierwszego sensownego UI (domyślnie h1/h2
//                       # albo pole e-mail — ścieżka bez sesji kończy na logowaniu)
//   START_BUDGET_MS=0   # >0 włącza bramkę: przekroczenie => kod wyjścia 1
//
// Uwaga o wiarygodności: Chromium trzyma workera „ciepłego” między stronami,
// więc ten pomiar pokazuje koszt startu z aktywnym SW. Zimny start po dłuższym
// uśpieniu telefonu (wybudzanie workera) widać tylko na prawdziwym urządzeniu —
// dlatego wynik traktujemy jako DOLNĄ granicę.
import { chromium } from '@playwright/test';

const adresy = process.argv.slice(2);
const targets = adresy.length ? adresy : ['http://localhost:3000'];
const RUNS = Number(process.env.RUNS ?? 2);
const CPU_RATE = Number(process.env.CPU_RATE ?? 4);
const CEL = process.env.CEL ?? 'h1, h2, input[type="email"]';
const START_BUDGET_MS = Number(process.env.START_BUDGET_MS ?? 0);
const BEZ_SW = process.env.BEZ_SW === '1';
const KONTO = process.env.APP_EMAIL
  ? { email: process.env.APP_EMAIL, password: process.env.APP_HASLO ?? '' }
  : null;

const PROFILE = [
  { nazwa: 'Wi-Fi', siec: null, cpu: 1 },
  {
    nazwa: 'LTE 8/2 Mb/s, 60 ms',
    siec: {
      offline: false,
      latency: 60,
      downloadThroughput: (8 * 1024 * 1024) / 8,
      uploadThroughput: (2 * 1024 * 1024) / 8,
    },
    cpu: CPU_RATE,
  },
  {
    nazwa: 'słaby 1.5/0.5 Mb/s, 150 ms',
    siec: {
      offline: false,
      latency: 150,
      downloadThroughput: (1.5 * 1024 * 1024) / 8,
      uploadThroughput: (0.5 * 1024 * 1024) / 8,
    },
    cpu: CPU_RATE,
  },
];

const browser = await chromium.launch();
const przekroczenia = [];

/** Logowanie przez formularz — ta sama ścieżka, którą idzie użytkownik. */
async function zaloguj(page, origin) {
  if (!KONTO) return false;
  await page.goto(new URL('/auth/login', origin).href, { waitUntil: 'load', timeout: 120_000 });
  await page.fill('input[type="email"]', KONTO.email);
  await page.fill('input[type="password"]', KONTO.password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard|rodzic/, { timeout: 60_000 });
  return true;
}

for (const baza of targets) {
  const url = new URL(baza);
  const start = new URL('/start', url).href;

  for (const profil of PROFILE) {
    for (let run = 1; run <= RUNS; run++) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      });

      // Sesja i service worker: przygotowanie poza pomiarem.
      const przygotowanie = await context.newPage();
      const zalogowany = await zaloguj(przygotowanie, url.origin);

      if (zalogowany) {
        await przygotowanie
          .evaluate(() => navigator.serviceWorker.ready.then(() => true).catch(() => false))
          .catch(() => false);
      }

      if (BEZ_SW) {
        await przygotowanie
          .evaluate(async () => {
            const rejestracje = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
            await Promise.all(rejestracje.map((r) => r.unregister()));
          })
          .catch(() => undefined);
      }
      await przygotowanie.close();

      // Świeża karta = start „z ikony”, bez stanu poprzedniej strony.
      const page = await context.newPage();
      const dokumenty = [];
      page.on('response', (odp) => {
        if (odp.request().resourceType() !== 'document') return;
        const czas = odp.request().timing().responseStart;
        dokumenty.push({
          url: new URL(odp.url()).pathname,
          status: odp.status(),
          ms: Math.round(czas),
        });
      });

      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      if (profil.siec) await cdp.send('Network.emulateNetworkConditions', profil.siec);
      if (profil.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: profil.cpu });

      await page.addInitScript(() => {
        window.__fcp = null;
        window.__lcp = 0;
        new PerformanceObserver((lista) => {
          for (const e of lista.getEntries()) {
            if (window.__fcp === null) window.__fcp = Math.round(e.startTime);
          }
        }).observe({ type: 'paint', buffered: true });
        new PerformanceObserver((lista) => {
          for (const e of lista.getEntries()) window.__lcp = Math.round(e.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });

      const t0 = Date.now();
      let blad = null;
      let pomiar = null;

      try {
        await page.goto(start, { waitUntil: 'commit', timeout: 120_000 });
        // Czekamy na nagłówek, który jest NAPRAWDĘ widoczny: `hidden md:block`
        // chowa część pulpitu na telefonie, a `waitForSelector` brał pierwszy
        // element z DOM (niewidoczny) i czekał do timeoutu.
        await page.waitForFunction(
          (selektor) =>
            [...document.querySelectorAll(selektor)].some(
              (el) => el.getBoundingClientRect().height > 0,
            ),
          CEL,
          { timeout: 120_000 },
        );

        const naglowekEpoch = await page.evaluate(() =>
          Math.round(performance.timeOrigin + performance.now()),
        );
        pomiar = await page.evaluate(async () => {
          const nav = performance.getEntriesByType('navigation')[0];
          let preload = 'brak API';
          try {
            const stan = await navigator.serviceWorker.ready;
            if (stan.navigationPreload) {
              const s = await stan.navigationPreload.getState();
              preload = s.enabled ? 'włączony' : 'wyłączony';
            }
          } catch {
            preload = 'błąd odczytu';
          }
          return {
            doNaglowkaWKarcie: Math.round(performance.now()),
            fcp: window.__fcp,
            lcp: window.__lcp,
            html: nav?.transferSize ?? 0,
            sw: navigator.serviceWorker?.controller?.scriptURL ?? 'brak',
            preload,
            adres: location.pathname,
          };
        });
        pomiar.total = naglowekEpoch - t0;
      } catch (e) {
        blad = e;
      }

      console.log(`\n=== ${url.origin} → /start | ${profil.nazwa} (przebieg ${run}/${RUNS}) ===`);
      console.log(
        `sesja               : ${zalogowany ? 'zalogowany' : 'bez sesji'}${BEZ_SW ? ' · bez SW' : ''}`,
      );

      if (blad) {
        const opis = String(blad.message ?? blad).split('\n')[0];
        console.log(`BŁĄD                : ${opis}`);
        przekroczenia.push(`${profil.nazwa} (przebieg ${run}): ${opis}`);
      } else {
        console.log(`czas do nagłówka    : ${pomiar.total} ms (razem od /start)`);
        console.log(`  w dokumencie      : ${pomiar.doNaglowkaWKarcie} ms (od jego nawigacji)`);
        console.log(`FCP / LCP           : ${pomiar.fcp ?? '—'} / ${pomiar.lcp ?? '—'} ms`);
        console.log(`lądowanie           : ${pomiar.adres}`);
        console.log(
          `dokumenty           : ${dokumenty.length} — ${
            dokumenty.map((d) => `${d.url} ${d.status}`).join(' → ') || 'brak'
          }`,
        );
        console.log(`HTML (ostatni dok.) : ${pomiar.html} B`);
        console.log(`service worker      : ${pomiar.sw}`);
        console.log(`navigation preload  : ${pomiar.preload}`);

        if (START_BUDGET_MS > 0 && pomiar.total > START_BUDGET_MS) {
          console.log(`budżet              : ${START_BUDGET_MS} ms PRZEKROCZONY`);
          przekroczenia.push(
            `${profil.nazwa} (przebieg ${run}): ${pomiar.total} ms > ${START_BUDGET_MS} ms`,
          );
        }
      }

      await context.close();
    }
  }
}

await browser.close();

if (przekroczenia.length) {
  console.error(`\nProblemy w ${przekroczenia.length} przebiegu(-ach):`);
  for (const p of przekroczenia) console.error(` - ${p}`);
  process.exitCode = 1;
} else {
  console.log('\nWszystkie przebiegi zakończone.');
}
