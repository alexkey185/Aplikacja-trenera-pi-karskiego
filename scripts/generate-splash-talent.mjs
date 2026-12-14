// ─────────────────────────────────────────────────────────────
// Generator `public/icons/splash-talent-512.png` (ekran startowy Androida)
//
// Android podczas uruchamiania PWA z ikony pokazuje ikonę z manifestu
// (`purpose: "any"`), więc nie chcemy tam tarczy `T.` z ekranu głównego,
// tylko sam napis `talent.` — tak samo jak na `/start` i na iOS.
//
// Krzywe bierzemy z `public/wordmark-bold.svg`, który generuje
// `scripts/generate-wordmark.mjs` — dzięki temu splash i wordmark w UI
// nie mogą się rozjechać.
//
// Użycie:
//   node scripts/generate-splash-talent.mjs
// ─────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLIK_ZRODLOWY = join(KORZEN, 'public', 'wordmark-bold.svg');
const PLIK_DOCELOWY = join(KORZEN, 'public', 'icons', 'splash-talent-512.png');

const ROZMIAR = 512;
/** Napis zajmuje 58% szerokości obrazka — duży margines wokół. */
const UDZIAL_SZEROKOSCI = 0.58;

// Dokładne wartości tokenów z `html.light` w app/globals.css:
// --color-surface-0, --color-fg i --color-ok.
const TLO = '#f1f5f9';
const LITERY = '#0f172a';
const KROPKA = '#15803d';

const zrodlo = readFileSync(PLIK_ZRODLOWY, 'utf8');
const viewBox = zrodlo.match(/viewBox="([^"]+)"/)?.[1]?.split(/\s+/).map(Number);
const sciezka = zrodlo.match(/<path d="([^"]+)"/)?.[1];
const kropka = zrodlo.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);

if (!viewBox || viewBox.length !== 4 || !sciezka || !kropka) {
  console.error(`Nie udało się odczytać krzywych wordmarka z ${PLIK_ZRODLOWY}.`);
  process.exit(1);
}

const [viewX, viewY, viewW, viewH] = viewBox;
const szerokoscNapisu = ROZMIAR * UDZIAL_SZEROKOSCI;
const skala = szerokoscNapisu / viewW;
const wysokoscNapisu = viewH * skala;
const lewy = (ROZMIAR - szerokoscNapisu) / 2 - viewX * skala;
const gora = (ROZMIAR - wysokoscNapisu) / 2 - viewY * skala;

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${ROZMIAR}" height="${ROZMIAR}" ` +
  `viewBox="0 0 ${ROZMIAR} ${ROZMIAR}">` +
  `<rect width="${ROZMIAR}" height="${ROZMIAR}" fill="${TLO}"/>` +
  `<g transform="translate(${lewy.toFixed(2)} ${gora.toFixed(2)}) scale(${skala.toFixed(6)})">` +
  `<path d="${sciezka}" fill="${LITERY}"/>` +
  `<circle cx="${kropka[1]}" cy="${kropka[2]}" r="${kropka[3]}" fill="${KROPKA}"/>` +
  `</g></svg>`;

let sharp;
try {
  ({ default: sharp } = await import('sharp'));
} catch {
  console.error(
    'Brak pakietu `sharp`. Jest instalowany razem z Next.js — uruchom `npm install`.',
  );
  process.exit(1);
}

const png = await sharp(Buffer.from(svg))
  .flatten({ background: TLO })
  .removeAlpha()
  .png({ compressionLevel: 9 })
  .toBuffer();

writeFileSync(PLIK_DOCELOWY, png);
console.log(
  `zapisano ${PLIK_DOCELOWY} (${png.length} B, ${ROZMIAR}×${ROZMIAR}, tło ${TLO})`,
);
