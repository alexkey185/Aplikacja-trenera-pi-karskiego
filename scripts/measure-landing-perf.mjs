// Pomiar wydajności landingu w warunkach Slow 4G (150 ms RTT, 1.6 Mb/s w dół, 4x CPU)
// na viewporcie telefonu. Raportuje FCP, LCP (wraz z kandydatami), CLS, tonaż
// transferu i moment, w którym dotarły fonty — czyli czy tekst LCP maluje się już
// docelowym Interem, czy przeskakuje z fallbacku.
//
// Użycie:
//   node scripts/measure-landing-perf.mjs                      # http://localhost:3000/
//   node scripts/measure-landing-perf.mjs http://localhost:3111/ https://moj-trener.vercel.app/
//
// Zmienne środowiskowe:
//   CPU_RATE=1          # wyłącza throttling CPU (zostaje samo wolne łącze)
//   RUNS=3              # liczba przebiegów na adres (domyślnie 2)
//   LCP_BUDGET_MS=2500  # budżet LCP; przekroczenie => kod wyjścia 1 (bramka CI)
//   CLS_BUDGET=0.1      # budżet CLS
import { chromium } from '@playwright/test';

const urls = process.argv.slice(2);
const targets = urls.length ? urls : ['http://localhost:3000/'];
const RUNS = Number(process.env.RUNS ?? 2);
const CPU_RATE = Number(process.env.CPU_RATE ?? 4);
const LCP_BUDGET_MS = Number(process.env.LCP_BUDGET_MS ?? 2500);
const CLS_BUDGET = Number(process.env.CLS_BUDGET ?? 0.1);

const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};

const browser = await chromium.launch();
const failures = [];

for (const url of targets) {
  for (let run = 1; run <= RUNS; run++) {
    const context = await browser.newContext({
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
    if (CPU_RATE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });

    // Zbieramy WSZYSTKICH kandydatów LCP (nie tylko ostatniego) — dzięki temu widać,
    // który element i w której sekundzie „przejmuje" metrykę (np. treść odsłaniana
    // dopiero przez animację wejścia).
    await page.addInitScript(() => {
      window.__lcp = [];
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__lcp.push({
            t: Math.round(e.startTime),
            tag: e.element?.tagName ?? '?',
            size: e.size ?? 0,
            txt: (e.element?.textContent ?? '').trim().slice(0, 40),
          });
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });

    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load', timeout: 120_000 });
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(5000);

    const m = await page.evaluate(() => {
      const paint = Object.fromEntries(
        performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)])
      );
      const res = performance.getEntriesByType('resource').map((r) => ({
        n: r.name.split('/').pop(),
        end: Math.round(r.responseEnd),
        bytes: r.transferSize || 0,
        type: r.initiatorType,
      }));
      const nav = performance.getEntriesByType('navigation')[0];
      return {
        paint,
        lcp: window.__lcp,
        cls: Number(window.__cls.toFixed(4)),
        htmlBytes: nav?.transferSize ?? 0,
        res,
        fontStatus: [...document.fonts].map((f) => `${f.family} ${f.weight} → ${f.status}`),
      };
    });


    const fonts = m.res.filter((r) => r.n?.endsWith('.woff2'));
    const assets = m.res.filter((r) => /\.(js|css|woff2)$/.test(r.n ?? ''));
    const total = m.htmlBytes + m.res.reduce((s, r) => s + r.bytes, 0);
    const lastLcp = m.lcp.at(-1);
    const fontReady = fonts.length ? Math.max(...fonts.map((f) => f.end)) : 0;

    console.log(`\n=== ${url} (przebieg ${run}/${RUNS}) ===`);
    console.log(`FCP                 : ${m.paint['first-contentful-paint'] ?? '—'} ms`);
    console.log(`LCP                 : ${lastLcp?.t ?? '—'} ms  (<${lastLcp?.tag ?? '?'}>)`);
    console.log(
      `kandydaci LCP       : ${
        m.lcp.map((e) => `${e.t} ms <${e.tag}> ${Math.round(e.size)} px²`).join(' → ') || 'brak'
      }`
    );
    console.log(`CLS                 : ${m.cls}`);
    console.log(`load (nawigacja)    : ${loadMs} ms`);
    console.log(`HTML                : ${m.htmlBytes} B`);
    console.log(`transfer razem      : ${(total / 1024).toFixed(0)} KB w ${m.res.length} żądaniach`);
    console.log(
      `fonty               : ${
        fonts.map((f) => `${f.n} ${f.bytes} B @ ${f.end} ms`).join(' | ') || 'brak'
      }`
    );
    console.log(
      `JS/CSS/woff2        : ${assets.length} plików, ${(
        assets.reduce((s, a) => s + a.bytes, 0) / 1024
      ).toFixed(0)} KB`
    );
    console.log(`fonty gotowe        : ${m.fontStatus.join(', ')}`);

    // LCP przed dotarciem fontu oznacza, że tekst LCP namalował się fallbackiem
    // i został podmieniony na Inter później (na landingu podmiana chowa się pod
    // nieprzezroczystym intro, więc użytkownik jej nie widzi).
    if (lastLcp && fontReady) {
      console.log(
        fontReady < lastLcp.t
          ? `font vs LCP         : OK — Inter gotowy ${lastLcp.t - fontReady} ms przed LCP (brak przeskoku)`
          : `font vs LCP         : LCP (${lastLcp.t} ms) przed fontem (${fontReady} ms) — swap po LCP`
      );
    }

    const overLcp = Boolean(lastLcp && lastLcp.t > LCP_BUDGET_MS);
    const overCls = m.cls > CLS_BUDGET;
    console.log(
      `budżet              : LCP ≤ ${LCP_BUDGET_MS} ms ${overLcp ? 'PRZEKROCZONY' : 'OK'}, ` +
        `CLS ≤ ${CLS_BUDGET} ${overCls ? 'PRZEKROCZONY' : 'OK'}`
    );
    if (overLcp || overCls) {
      failures.push(`${url} (przebieg ${run}): LCP ${lastLcp?.t} ms, CLS ${m.cls}`);
    }

    await context.close();
  }
}

await browser.close();

if (failures.length) {
  console.error(`\nBudżety wydajności przekroczone w ${failures.length} przebiegu(-ach):`);
  for (const f of failures) console.error(` - ${f}`);
  process.exitCode = 1;
} else {
  console.log('\nWszystkie przebiegi mieszczą się w budżetach.');
}
