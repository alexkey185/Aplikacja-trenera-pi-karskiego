// ─────────────────────────────────────────────────────────────
// Generator `public/icons/badge-72.png`
//
// Ikona `badge` w powiadomieniu push to coś innego niż `icon`:
// Android przycina ją do jednokolorowej sylwetki i rysuje w pasku stanu,
// więc kolorowa ikona 192 px wychodziła tam jako biała plama. Potrzebny jest
// mały (72 px) PNG z przezroczystym tłem i białym kształtem.
//
// Plik trzymamy w repo, żeby obrazek dało się odtworzyć bez grafika:
//   node scripts/generate-badge-72.mjs
// Skrypt nie ma zależności — sam składa PNG (zlib + UTF-8 nagłówki).
// ─────────────────────────────────────────────────────────────

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROZMIAR = 72;
/** Ile próbek na piksel — bez tego krawędzie dzwonka są siekane. */
const PROBKI = 4;

/** Sylwetka dzwonka: korpus + daszek + klosz + serce. */
function wSylwetce(x, y) {
  // Daszek (górna kopuła).
  if ((x - 36) ** 2 + (y - 27) ** 2 <= 14 ** 2 && y <= 30) return true;

  // Korpus — rozszerza się ku dołowi jak dzwon.
  if (y >= 27 && y <= 47 && Math.abs(x - 36) <= 14 + (y - 27) * 0.5) return true;

  // Dolna krawędź: kapsuła od (15,50) do (57,50) o promieniu 3.4.
  const dx = Math.max(15 - x, 0, x - 57);
  const dy = y - 50;
  if (dx ** 2 + dy ** 2 <= 3.4 ** 2) return true;

  // Serce dzwonka.
  if ((x - 36) ** 2 + (y - 60) ** 2 <= 4.6 ** 2) return true;

  return false;
}

/** Pokrycie piksela (0..255) liczone z próbek. */
function alfaPiksela(px, py) {
  let trafienia = 0;
  for (let i = 0; i < PROBKI; i += 1) {
    for (let j = 0; j < PROBKI; j += 1) {
      const x = px + (i + 0.5) / PROBKI;
      const y = py + (j + 0.5) / PROBKI;
      if (wSylwetce(x, y)) trafienia += 1;
    }
  }
  return Math.round((trafienia / PROBKI ** 2) * 255);
}

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const bajt of buf) {
    c = TABELA_CRC[(c ^ bajt) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(typ, dane) {
  const dlugosc = Buffer.alloc(4);
  dlugosc.writeUInt32BE(dane.length, 0);
  const typIBajty = Buffer.concat([Buffer.from(typ, 'ascii'), dane]);
  const suma = Buffer.alloc(4);
  suma.writeUInt32BE(crc32(typIBajty), 0);
  return Buffer.concat([dlugosc, typIBajty, suma]);
}

// Każdy wiersz poprzedzony bajtem filtra (0 = brak) — tak wymaga PNG.
const wiersze = [];
for (let y = 0; y < ROZMIAR; y += 1) {
  const wiersz = Buffer.alloc(1 + ROZMIAR * 4);
  for (let x = 0; x < ROZMIAR; x += 1) {
    const offset = 1 + x * 4;
    // Biały kształt na przezroczystym tle: system sam go pokoloruje.
    wiersz[offset] = 255;
    wiersz[offset + 1] = 255;
    wiersz[offset + 2] = 255;
    wiersz[offset + 3] = alfaPiksela(x, y);
  }
  wiersze.push(wiersz);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(ROZMIAR, 0);
ihdr.writeUInt32BE(ROZMIAR, 4);
ihdr[8] = 8; // 8 bitów na kanał
ihdr[9] = 6; // RGBA

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(Buffer.concat(wiersze), { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const katalog = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(katalog, { recursive: true });
const cel = join(katalog, 'badge-72.png');
writeFileSync(cel, png);
console.log(`zapisano ${cel} (${png.length} B, ${ROZMIAR}×${ROZMIAR})`);
