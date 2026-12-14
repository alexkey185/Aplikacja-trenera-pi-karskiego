// ─────────────────────────────────────────────────────────────
// Generator obrazów podglądu linków (`app/opengraph-image.png`
// i `app/twitter-image.png`, 1200×630 px).
//
// Po co: WhatsApp, Messenger i media społecznościowe pokazują obraz
// z konwencji Next.js. Domyślne grafiki ze startera zostały zastąpione
// marką Talent. — ciemne boisko, znak `talent.` z krzywych
// `public/wordmark-bold.svg` i podpis „Twoja drużyna, Twoje zasady”.
//
// Użycie:
//   node scripts/generate-og-image.mjs
//
// Skrypt renderuje HTML w Chromium z Playwrighta (już w devDependencies),
// żeby podpis był złożony lokalnym plikiem Inter z `public/fonts/`.
// ─────────────────────────────────────────────────────────────

import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const SZEROKOSC = 1200;
const WYSOKOSC = 630;

const PLIK_OG = join(KORZEN, 'app', 'opengraph-image.png');
const PLIK_TWITTER = join(KORZEN, 'app', 'twitter-image.png');
const PLIK_WORDMARKA = join(KORZEN, 'public', 'wordmark-bold.svg');
const FONT_LATIN = join(KORZEN, 'public', 'fonts', 'inter-latin-v1.woff2');
const FONT_LATIN_EXT = join(KORZEN, 'public', 'fonts', 'inter-latin-ext-v1.woff2');

/** Wyciąga z pliku brandingu krzywe i kropkę, żeby obraz nie rozjechał się z UI. */
function wczytajWordmark() {
  const svg = readFileSync(PLIK_WORDMARKA, 'utf8');
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
  const sciezka = svg.match(/<path d="([^"]+)"/)?.[1];
  const kropka = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);

  if (!viewBox || !sciezka || !kropka) {
    console.error(`Nie odczytałem krzywych z ${PLIK_WORDMARKA}.`);
    process.exit(1);
  }

  return {
    viewBox,
    sciezka,
    kropka: { cx: kropka[1], cy: kropka[2], r: kropka[3] },
  };
}

function zbudujHtml(wordmark) {
  const latin = readFileSync(FONT_LATIN).toString('base64');
  const latinExt = readFileSync(FONT_LATIN_EXT).toString('base64');

  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<style>
@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${latinExt}) format('woff2');unicode-range:U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF}
@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${latin}) format('woff2');unicode-range:U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${SZEROKOSC}px;height:${WYSOKOSC}px;overflow:hidden;background:#06130f}
.canvas{position:relative;width:${SZEROKOSC}px;height:${WYSOKOSC}px;overflow:hidden;background:
  radial-gradient(ellipse 62% 68% at 50% 44%,rgba(16,185,129,.17) 0%,rgba(16,185,129,0) 68%),
  radial-gradient(ellipse 45% 55% at 12% 8%,rgba(16,185,129,.12) 0%,rgba(16,185,129,0) 60%),
  radial-gradient(ellipse 52% 62% at 92% 98%,rgba(6,78,59,.3) 0%,rgba(16,185,129,0) 66%),
  linear-gradient(135deg,#06130f 0%,#071711 46%,#0a1f18 100%)}
.stripes{position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(16,185,129,.045) 0 84px,transparent 84px 168px);-webkit-mask-image:linear-gradient(180deg,transparent 0%,#000 18%,#000 82%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0%,#000 18%,#000 82%,transparent 100%)}
.pitch{position:absolute;inset:0;width:${SZEROKOSC}px;height:${WYSOKOSC}px}
.halo{position:absolute;left:50%;top:46%;width:780px;height:340px;transform:translate(-50%,-50%);background:radial-gradient(ellipse at center,rgba(16,185,129,.24),rgba(16,185,129,0) 68%);filter:blur(22px)}
.vignette{position:absolute;inset:0;background:radial-gradient(ellipse 85% 85% at 50% 50%,transparent 52%,rgba(2,8,6,.58) 100%)}
.content{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:80px;gap:34px}
.wordmark{display:block;width:720px;height:auto;filter:drop-shadow(0 18px 34px rgba(0,0,0,.42))}
.tagline{font-family:Inter,'Segoe UI',Arial,sans-serif;font-weight:500;font-size:35px;line-height:1.2;letter-spacing:.005em;color:#cbd5e1;text-align:center}
</style>
</head>
<body>
<div class="canvas">
  <div class="stripes"></div>
  <svg class="pitch" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g fill="none" stroke="#d1fae5" stroke-opacity=".11" stroke-width="1.6" stroke-linejoin="round">
      <rect x="72" y="42" width="1056" height="546" rx="2"/>
      <line x1="600" y1="42" x2="600" y2="588"/>
      <circle cx="600" cy="315" r="98"/>
      <rect x="72" y="184" width="156" height="262"/>
      <rect x="972" y="184" width="156" height="262"/>
      <rect x="72" y="252" width="64" height="126"/>
      <rect x="1064" y="252" width="64" height="126"/>
      <path d="M 228 257 A 92 92 0 0 1 228 373"/>
      <path d="M 972 257 A 92 92 0 0 0 972 373"/>
    </g>
    <circle cx="600" cy="315" r="3.2" fill="#10b981" fill-opacity=".45"/>
  </svg>
  <div class="halo"></div>
  <div class="content">
    <svg class="wordmark" viewBox="${wordmark.viewBox}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Talent.">
      <path d="${wordmark.sciezka}" fill="#f8fafc"/>
      <circle cx="${wordmark.kropka.cx}" cy="${wordmark.kropka.cy}" r="${wordmark.kropka.r}" fill="#22c55e"/>
    </svg>
    <div class="tagline">Twoja drużyna, Twoje zasady</div>
  </div>
  <div class="vignette"></div>
</div>
</body>
</html>`;
}

/** Nie zapisujemy pliku, jeśli render nie wyszedł dokładnie 1200×630. */
function sprawdzPng(png) {
  const naglowekOk = png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  const szerokosc = png.readUInt32BE(16);
  const wysokosc = png.readUInt32BE(20);

  if (!naglowekOk || szerokosc !== SZEROKOSC || wysokosc !== WYSOKOSC) {
    throw new Error(`Nieprawidłowy PNG: ${szerokosc}×${wysokosc} (oczekiwano ${SZEROKOSC}×${WYSOKOSC}).`);
  }
}

const wordmark = wczytajWordmark();
const html = zbudujHtml(wordmark);

const przegladarka = await chromium.launch();
try {
  const kontekst = await przegladarka.newContext({
    viewport: { width: SZEROKOSC, height: WYSOKOSC },
    deviceScaleFactor: 1,
  });
  const strona = await kontekst.newPage();
  await strona.setContent(html, { waitUntil: 'load' });
  await strona.evaluate(() => document.fonts.ready);

  const png = await strona.screenshot({
    type: 'png',
    clip: { x: 0, y: 0, width: SZEROKOSC, height: WYSOKOSC },
  });
  sprawdzPng(png);

  writeFileSync(PLIK_OG, png);
  copyFileSync(PLIK_OG, PLIK_TWITTER);
} finally {
  await przegladarka.close();
}

console.log(`zapisano ${PLIK_OG} i ${PLIK_TWITTER} (${SZEROKOSC}×${WYSOKOSC} px)`);
