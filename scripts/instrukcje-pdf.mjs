/**
 * Generuje PDF-y dwóch krótkich instrukcji: dla trenera i dla rodzica.
 *
 * Wejście:  docs/instrukcja-trener.html, docs/instrukcja-rodzic.html  (układ A4, style w @page)
 * Wyjście:  docs/instrukcja-trener.pdf, docs/instrukcja-rodzic.pdf
 *
 * Uruchomienie: node scripts/instrukcje-pdf.mjs
 *
 * Ten sam mechanizm co `scripts/samouczek-pdf.mjs`: Chromium z Playwrighta drukuje HTML
 * do PDF, więc polskie znaki i numeracja stron wychodzą tak jak w podglądzie. Nagłówek
 * i stopka są szablonami Chromium — nie ma ich w HTML, bo przy `displayHeaderFooter`
 * trafiłyby podwójnie na pierwszą stronę.
 */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const DATA = '10 grudnia 2026';

const dokumenty = [
  { plik: 'instrukcja-trener', naglowek: 'talent — instrukcja dla trenera' },
  { plik: 'instrukcja-rodzic', naglowek: 'talent — instrukcja dla rodzica' },
];

const browser = await chromium.launch();
const errors = [];
const wyniki = [];

for (const dokument of dokumenty) {
  const htmlPath = path.join(root, 'docs', `${dokument.plik}.html`);
  const pdfPath = path.join(root, 'docs', `${dokument.plik}.pdf`);

  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Brak pliku wejściowego: ${htmlPath}`);
  }

  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  page.on('pageerror', (e) => errors.push(`${dokument.plik} pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${dokument.plik} console: ${m.text()}`);
  });

  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);

  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '12mm', right: '12mm', bottom: '14mm', left: '12mm' },
    displayHeaderFooter: true,
    headerTemplate:
      '<div style="width:100%;padding:0 12mm;font:600 7pt system-ui,sans-serif;color:#9aa4b0;' +
      `letter-spacing:.12em;text-transform:uppercase;">${dokument.naglowek}</div>`,
    footerTemplate:
      '<div style="width:100%;padding:0 12mm;font:500 7pt system-ui,sans-serif;color:#9aa4b0;' +
      'display:flex;justify-content:space-between;">' +
      `<span>talentapp.pl/instalacja · ${DATA}</span>` +
      '<span>strona <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });

  await page.close();

  const bytes = fs.statSync(pdfPath).size;
  const pdf = fs.readFileSync(pdfPath);
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

  wyniki.push({
    pdf: path.relative(root, pdfPath).replaceAll('\\', '/'),
    kb: Math.round(bytes / 1024),
    pages,
  });
}

console.log(JSON.stringify({ wyniki, errors }, null, 2));

if (errors.length) process.exitCode = 1;
await browser.close();
