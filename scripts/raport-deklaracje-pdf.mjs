/**
 * Generuje PDF raportu wdrożeniowego „deklaracje obecności”.
 *
 * Wejście:  docs/raport-deklaracje-obecnosci.html  (układ A4, style w @page)
 * Wyjście:  docs/raport-deklaracje-obecnosci.pdf
 *
 * Uruchomienie: node scripts/raport-deklaracje-pdf.mjs
 *
 * Mechanizm ten sam co w `scripts/wielopole-pdf.mjs`: Chromium z Playwrighta
 * drukuje HTML do PDF, więc polskie znaki i tabele wychodzą tak jak w podglądzie.
 */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlPath = path.join(root, 'docs', 'raport-deklaracje-obecnosci.html');
const pdfPath = path.join(root, 'docs', 'raport-deklaracje-obecnosci.pdf');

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
    'letter-spacing:.12em;text-transform:uppercase;">mój-trener.pl — raport wdrożeniowy · deklaracje obecności</div>',
  footerTemplate:
    '<div style="width:100%;padding:0 14mm;font:500 7pt system-ui,sans-serif;color:#9aa4b0;' +
    'display:flex;justify-content:space-between;">' +
    '<span>main · c912241 + 60398bb · 7 grudnia 2026</span>' +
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
