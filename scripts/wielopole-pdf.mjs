/**
 * Generuje PDF propozycji efektów dla strony KS Wielopole.
 *
 * Wejście:  docs/propozycja-efektow-wielopole.html  (układ A4, style w @page)
 *           wielopole-wow-demo.html                (zrzuty do dokumentu)
 * Wyjście:  docs/propozycja-efektow-wielopole.pdf
 *           test-results/wow-print-*.jpg           (zrzuty wstawiane do HTML-a)
 *
 * Uruchomienie: node scripts/wielopole-pdf.mjs
 */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const demoUrl = pathToFileURL(path.join(root, 'wielopole-wow-demo.html')).href;
const htmlPath = path.join(root, 'docs', 'propozycja-efektow-wielopole.html');
const pdfPath = path.join(root, 'docs', 'propozycja-efektow-wielopole.pdf');
const shotsDir = path.join(root, 'test-results');

if (!fs.existsSync(htmlPath)) {
  throw new Error(`Brak pliku wejściowego: ${htmlPath}`);
}
fs.mkdirSync(shotsDir, { recursive: true });

const shot = (page, name) =>
  page.screenshot({ path: path.join(shotsDir, name), type: 'jpeg', quality: 84 });

const browser = await chromium.launch();
const errors = [];

// ——— 1. zrzuty z demo (desktop) ———
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(demoUrl);
await page.waitForTimeout(4200); // intro + kaskada słów
await shot(page, 'wow-print-hero.jpg');

await page.evaluate(() => {
  const sec = document.getElementById('boisko');
  const span = sec.offsetHeight - window.innerHeight;
  window.scrollTo({ top: sec.offsetTop + span * 0.5, behavior: 'instant' });
});
await page.waitForTimeout(520);
await shot(page, 'wow-print-pitch.jpg');

await page.evaluate(() => {
  const sec = document.getElementById('boisko');
  const span = sec.offsetHeight - window.innerHeight;
  window.scrollTo({ top: sec.offsetTop + span * 0.999, behavior: 'instant' });
});
await page.waitForTimeout(420);
await shot(page, 'wow-print-pitch-done.jpg');

await page.evaluate(() => {
  const sec = document.getElementById('roczniki');
  window.scrollTo({ top: sec.offsetTop - 40, behavior: 'instant' });
});
await page.waitForTimeout(900);
await shot(page, 'wow-print-roc.jpg');

// ——— sukcesy: środek przypiętej sekcji (karty w połowie drogi) ———
await page.evaluate(() => {
  const sec = document.getElementById('sukcesy');
  const span = sec.offsetHeight - window.innerHeight;
  window.scrollTo({ top: sec.offsetTop + span * 0.62, behavior: 'instant' });
});
await page.waitForTimeout(560);
await shot(page, 'wow-print-pin.jpg');

// ——— galeria: kafelki po odsłonięciu masek ———
await page.evaluate(() => {
  const sec = document.getElementById('galeria');
  window.scrollTo({ top: sec.offsetTop - 96, behavior: 'instant' });
});
await page.waitForTimeout(1500);
await shot(page, 'wow-print-gal.jpg');

// ——— 2. zrzut mobilny ———
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
mobile.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
await mobile.goto(demoUrl);
await mobile.waitForTimeout(4200);
await shot(mobile, 'wow-print-mobile.jpg');

// ——— 3. PDF z drukowalnego HTML-a ———
const doc = await browser.newPage({ viewport: { width: 794, height: 1123 } });
doc.on('pageerror', (e) => errors.push('doc pageerror: ' + e.message));
doc.on('console', (m) => { if (m.type() === 'error') errors.push('doc console: ' + m.text()); });
await doc.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await doc.waitForFunction(() =>
  Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
await doc.waitForTimeout(300);

await doc.pdf({
  path: pdfPath,
  format: 'A4',
  printBackground: true,
  margin: { top: '15mm', right: '14mm', bottom: '17mm', left: '14mm' },
  displayHeaderFooter: true,
  headerTemplate:
    '<div style="width:100%;padding:0 14mm;font:600 7pt system-ui,sans-serif;color:#9aa4b0;' +
    'letter-spacing:.12em;text-transform:uppercase;">KS Wielopole · Rybnik — propozycja efektów</div>',
  footerTemplate:
    '<div style="width:100%;padding:0 14mm;font:500 7pt system-ui,sans-serif;color:#9aa4b0;' +
    'display:flex;justify-content:space-between;">' +
    '<span>wielopole-wow-demo.html · demo działające offline</span>' +
    '<span>strona <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
});

const bytes = fs.statSync(pdfPath).size;
const pdf = fs.readFileSync(pdfPath);
const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const shots = fs.readdirSync(shotsDir).filter((f) => f.startsWith('wow-print-'));

console.log(JSON.stringify({
  pdf: path.relative(root, pdfPath),
  kb: Math.round(bytes / 1024),
  pages,
  shoty: shots,
  errors,
}, null, 2));

if (errors.length) process.exitCode = 1;
await browser.close();
