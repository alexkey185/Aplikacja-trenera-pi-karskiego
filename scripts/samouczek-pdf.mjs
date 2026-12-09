/**
 * Generuje PDF samouczka trenera z `docs/samouczek-trenera.html`.
 *
 * Wejście:  docs/samouczek-trenera.html  (układ A4, style w @page)
 * Wyjście:  docs/samouczek-trenera.pdf
 *
 * Uruchomienie: node scripts/samouczek-pdf.mjs
 *
 * Ten sam mechanizm co `scripts/raport-deklaracje-pdf.mjs`: Chromium
 * z Playwrighta drukuje HTML do PDF, więc polskie znaki, tabele i numeracja
 * stron wychodzą tak samo jak w podglądzie. Nagłówek i stopka są szablonami
 * Chromium — nie ma ich w HTML, bo przy `displayHeaderFooter` trafiłyby
 * podwójnie na pierwszą stronę.
 */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlPath = path.join(root, 'docs', 'samouczek-trenera.html');
const pdfPath = path.join(root, 'docs', 'samouczek-trenera.pdf');

if (!fs.existsSync(htmlPath)) {
  throw new Error(`Brak pliku wejściowego: ${htmlPath}`);
}

const browser = await chromium.launch();
const errors = [];

const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});

await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(200);

await page.pdf({
  path: pdfPath,
  format: 'A4',
  printBackground: true,
  margin: { top: '15mm', right: '14mm', bottom: '17mm', left: '14mm' },
  displayHeaderFooter: true,
  headerTemplate:
    '<div style="width:100%;padding:0 14mm;font:600 7pt system-ui,sans-serif;color:#9aa4b0;' +
    'letter-spacing:.12em;text-transform:uppercase;">talent — samouczek trenera</div>',
  footerTemplate:
    '<div style="width:100%;padding:0 14mm;font:500 7pt system-ui,sans-serif;color:#9aa4b0;' +
    'display:flex;justify-content:space-between;">' +
    '<span>mój-trener.pl · 8 grudnia 2026</span>' +
    '<span>strona <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
});

const bytes = fs.statSync(pdfPath).size;
const pdf = fs.readFileSync(pdfPath);
const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

console.log(
  JSON.stringify(
    {
      pdf: path.relative(root, pdfPath).replaceAll('\\', '/'),
      kb: Math.round(bytes / 1024),
      pages,
      errors,
    },
    null,
    2,
  ),
);

if (errors.length) process.exitCode = 1;
await browser.close();
