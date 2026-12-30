// ─────────────────────────────────────────────────────────────
// Generator ikon marki Talent. — wariant C: sam sygnet `t.`
//
// Po co: ikona aplikacji (ekran główny, karta przeglądarki, splash Androida)
// ma być TYM SAMYM znakiem co wordmark `talent.` na landingu i `/start`,
// a nie osobną „tarczą T.” rysowaną ręcznie. Dlatego litery NIE rysujemy
// tutaj od nowa — bierzemy krzywe z `components/WordmarkTalent.tsx`
// (generowane z Inter 900 przez `scripts/generate-wordmark.mjs`), wycinamy
// pierwszy glif (`t`) i dokładamy kropkę w tym samym miejscu linii bazowej,
// w jakim stoi w wordmarku (odstęp `KROPKA_ODSTEP` + promień `KROPKA_R`).
//
// Kolory są stałe (nie z tokenów): ikona leży na białym tle, więc używa
// jasnej pary marki — `--color-fg` (#0f172a) i `--color-ok` (#15803d) z
// `html.light` w `app/globals.css`. Dzięki temu ikona = wordmark w domyślnym,
// jasnym motywie aplikacji.
//
// Użycie (Playwright jest już w devDependencies — tym samym renderujemy PNG):
//   node scripts/generate-icons.mjs
//
// Skrypt nadpisuje:
//   - `public/icons/icon.svg` (standard, `purpose: any`),
//   - `public/icons/icon-maskable.svg`, `apple-touch-icon.svg` (źródła),
//   - `public/icons/favicon.svg`,
//   - `public/icons/icon-192.png`, `icon-512.png`,
//   - `public/icons/icon-maskable-192.png`, `icon-maskable-512.png`,
//   - `public/icons/apple-touch-icon.png`, `app/apple-icon.png` (180×180),
//   - `public/icons/favicon-16.png`, `favicon-32.png`, `app/favicon.ico`,
//   - blok `SYGNET-TALENT` w `lib/sygnet-talent.ts` (komponent `SygnetTalent`).
// ─────────────────────────────────────────────────────────────

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLIK_WORDMARKA = join(KORZEN, 'components', 'WordmarkTalent.tsx');
const PLIK_SYGNETU = join(KORZEN, 'lib', 'sygnet-talent.ts');
const KATALOG_IKON = join(KORZEN, 'public', 'icons');

/** Paleta jasnego motywu (`html.light` w `app/globals.css`). */
const TLO = '#ffffff';
const LITERA = '#0f172a';
const KROPKA = '#15803d';

/** Odstęp kropki od litery — ten sam co w `scripts/generate-wordmark.mjs`. */
const KROPKA_ODSTEP = 10;

/**
 * Ile wysokości kwadratu zajmuje znak `t.` w każdym wariancie.
 *
 * - `standard` (62%): ikona `any`, `apple-touch-icon` i UI (`icon.svg`) —
 *   znak jest duży, ale wokół zostaje białe tło,
 * - `maskable` (56%): bezpieczna strefa Androida to koło o średnicy 80%
 *   kwadratu. Przy 56% wysokości przekątna prostokąta znaku mieści się
 *   WEWNĄTRZ tego koła, więc kółko ani zaokrąglony kwadrat launchera nigdy
 *   nie utną ani `t`, ani kropki,
 * - `favicon` (72%): przy 16 px liczy się każdy piksel — litera jest większa,
 *   a białe tło wokół niej jest wciąż widać.
 */
const WARIANTY = {
  standard: 0.62,
  maskable: 0.56,
  favicon: 0.72,
};

// ── Odczyt krzywych wordmarka ────────────────────────────────

function wczytajWordmark() {
  const zrodlo = readFileSync(PLIK_WORDMARKA, 'utf8');
  const sciezka = zrodlo.match(/SCIEZKA_WORDMARKA\s*=\s*'([^']{200,})'/)?.[1];
  const kropka = zrodlo.match(/KROPKA_WORDMARKA = \{ cx: ([\d.]+), cy: ([\d.]+), r: ([\d.]+) \}/);

  if (!sciezka || !kropka) {
    console.error(`Nie odczytałem krzywych z ${PLIK_WORDMARKA}.`);
    process.exit(1);
  }

  return { sciezka, cx: Number(kropka[1]), cy: Number(kropka[2]), r: Number(kropka[3]) };
}

/**
 * Pierwszy glif wordmarka (`t`) — dwa podrysowania: belka (`M100.1 79…`)
 * i trzon z ogonem (`M41.1 52.5…`). Każdy glif w `d` zaczyna się od `M`,
 * więc dzielimy po `M` i bierzemy dwa pierwsze kawałki.
 */
function glifT(sciezkaWordmarka) {
  const czesci = sciezkaWordmarka.split(/(?=M)/).filter(Boolean);
  const litera = `${czesci[0]}${czesci[1] ?? ''}`;
  if (!czesci[0]?.endsWith('Z') || !czesci[1]?.endsWith('Z')) {
    console.error('Pierwszy glif wordmarka nie składa się z dwóch zamkniętych podrysowań.');
    process.exit(1);
  }
  return litera;
}

// ── Geometria ścieżki (M/L/Q/Z, współrzędne bezwzględne) ─────

function rozbijSciezke(d) {
  const komendy = [];
  const wzor = /([MLQZ])([^MLQZ]*)/g;
  let trafienie;
  while ((trafienie = wzor.exec(d)) !== null) {
    const liczby = trafienie[2].trim().length
      ? trafienie[2].trim().split(/[\s,]+/).map(Number)
      : [];
    komendy.push({ komenda: trafienie[1], liczby });
  }
  return komendy;
}

/** Dokładny prostokąt otaczający: punkty końcowe plus ekstrema krzywych Q. */
function graniceSciezki(d) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const dodaj = (x, y) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };

  const ekstremum = (poczatek, kontrola, koniec) => {
    const mianownik = poczatek - 2 * kontrola + koniec;
    if (mianownik === 0) return null;
    const t = (poczatek - kontrola) / mianownik;
    if (t <= 0 || t >= 1) return null;
    return (1 - t) ** 2 * poczatek + 2 * (1 - t) * t * kontrola + t ** 2 * koniec;
  };

  let x = 0;
  let y = 0;
  for (const { komenda, liczby } of rozbijSciezke(d)) {
    if (komenda === 'M' || komenda === 'L') {
      for (let i = 0; i < liczby.length; i += 2) {
        x = liczby[i];
        y = liczby[i + 1];
        dodaj(x, y);
      }
      continue;
    }
    if (komenda !== 'Q') continue;

    for (let i = 0; i < liczby.length; i += 4) {
      const cx = liczby[i];
      const cy = liczby[i + 1];
      const ex = liczby[i + 2];
      const ey = liczby[i + 3];
      const px = ekstremum(x, cx, ex);
      const py = ekstremum(y, cy, ey);
      if (px !== null) dodaj(px, y);
      if (py !== null) dodaj(x, py);
      x = ex;
      y = ey;
      dodaj(x, y);
    }
  }

  return { minX, minY, maxX, maxY };
}

const zaokraglij = (v) => String(+v.toFixed(2));

function przeksztalcSciezke(d, { minX, minY, skala, tx, ty }) {
  const punkty = (liczby) => {
    const wynik = [];
    for (let i = 0; i < liczby.length; i += 2) {
      wynik.push(
        `${zaokraglij((liczby[i] - minX) * skala + tx)} ${zaokraglij(
          (liczby[i + 1] - minY) * skala + ty,
        )}`,
      );
    }
    return wynik.join(' ');
  };

  return rozbijSciezke(d)
    .map(({ komenda, liczby }) => (komenda === 'Z' ? 'Z' : `${komenda}${punkty(liczby)}`))
    .join('');
}

// ── Sygnet `t.` w kwadracie 200×200 ──────────────────────────

/**
 * Zwraca ścieżkę `t` i kropkę przeskalowane do kwadratu `0 0 200 200`
 * z wyśrodkowanym prostokątem otaczającym. Kwadrat 200 jednostek to jednostka
 * projektowa ikony — PNG tylko ją skaluje.
 */
function zbudujSygnet(wordmark, udzialWysokosci) {
  const litera = glifT(wordmark.sciezka);
  const graniceLitery = graniceSciezki(litera);
  const kropka = {
    cx: graniceLitery.maxX + KROPKA_ODSTEP + wordmark.r,
    cy: wordmark.cy,
    r: wordmark.r,
  };

  const granice = {
    minX: Math.min(graniceLitery.minX, kropka.cx - kropka.r),
    maxX: Math.max(graniceLitery.maxX, kropka.cx + kropka.r),
    minY: Math.min(graniceLitery.minY, kropka.cy - kropka.r),
    maxY: Math.max(graniceLitery.maxY, kropka.cy + kropka.r),
  };

  const szerokosc = granice.maxX - granice.minX;
  const wysokosc = granice.maxY - granice.minY;
  const skala = (udzialWysokosci * 200) / wysokosc;
  const tx = 100 - (szerokosc / 2) * skala;
  const ty = 100 - (wysokosc / 2) * skala;

  return {
    sciezka: przeksztalcSciezke(litera, { ...granice, skala, tx, ty }),
    kropka: {
      cx: +zaokraglij((kropka.cx - granice.minX) * skala + tx),
      cy: +zaokraglij((kropka.cy - granice.minY) * skala + ty),
      r: +zaokraglij(kropka.r * skala),
    },
    udzialSzerokosci: +((szerokosc * skala) / 200).toFixed(3),
  };
}

function svgSygnetu({ sciezka, kropka }, rozmiar = 200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${rozmiar}" height="${rozmiar}">
  <rect width="200" height="200" fill="${TLO}"/>
  <path d="${sciezka}" fill="${LITERA}"/>
  <circle cx="${kropka.cx}" cy="${kropka.cy}" r="${kropka.r}" fill="${KROPKA}"/>
</svg>
`;
}

// ── Generator ────────────────────────────────────────────────

const wordmark = wczytajWordmark();
const sygnety = Object.fromEntries(
  Object.entries(WARIANTY).map(([nazwa, udzial]) => [nazwa, zbudujSygnet(wordmark, udzial)]),
);

for (const [nazwa, sygnet] of Object.entries(sygnety)) {
  console.log(
    `sygnet ${nazwa}: szerokość ${(sygnet.udzialSzerokosci * 100).toFixed(1)}% kwadratu, ` +
      `kropka cx=${sygnet.kropka.cx} cy=${sygnet.kropka.cy} r=${sygnet.kropka.r}`,
  );
}

mkdirSync(KATALOG_IKON, { recursive: true });

// Pliki źródłowe SVG (pełne białe tło od krawędzi do krawędzi).
writeFileSync(join(KATALOG_IKON, 'icon.svg'), svgSygnetu(sygnety.standard));
writeFileSync(join(KATALOG_IKON, 'icon-maskable.svg'), svgSygnetu(sygnety.maskable));
writeFileSync(join(KATALOG_IKON, 'apple-touch-icon.svg'), svgSygnetu(sygnety.standard));
writeFileSync(join(KATALOG_IKON, 'favicon.svg'), svgSygnetu(sygnety.favicon));

// Blok w `lib/sygnet-talent.ts` — komponent `SygnetTalent` rysuje ten sam
// wektor w HTML (bez żądania sieciowego), więc ikona i splash nie mogą się
// rozjechać.
const POCZATEK_BLOKU = '/* >>> SYGNET-TALENT';
const KONIEC_BLOKU = '/* <<< SYGNET-TALENT */';
const zrodloSygnetu = readFileSync(PLIK_SYGNETU, 'utf8');
const poczatek = zrodloSygnetu.indexOf(POCZATEK_BLOKU);
const koniec = zrodloSygnetu.indexOf(KONIEC_BLOKU);
if (poczatek === -1 || koniec === -1 || koniec < poczatek) {
  console.error(`Nie znalazłem bloku ${POCZATEK_BLOKU} … ${KONIEC_BLOKU} w ${PLIK_SYGNETU}.`);
  process.exit(1);
}
const blokSygnetu = [
  `${POCZATEK_BLOKU} — generowane przez scripts/generate-icons.mjs */`,
  `export const SCIEZKA_SYGNETU = '${sygnety.standard.sciezka}';`,
  '/** Kropka sygnetu `t.` — ten sam wektor co w ikonach PWA. */',
  `export const KROPKA_SYGNETU = { cx: ${sygnety.standard.kropka.cx}, cy: ${sygnety.standard.kropka.cy}, r: ${sygnety.standard.kropka.r} };`,
  '/** Kwadrat projektowy ikony (200 jednostek) — ten sam co w `public/icons/icon.svg`. */',
  "export const VIEWBOX_SYGNETU = '0 0 200 200';",
  KONIEC_BLOKU,
].join('\n');
writeFileSync(
  PLIK_SYGNETU,
  zrodloSygnetu.slice(0, poczatek) + blokSygnetu + zrodloSygnetu.slice(koniec + KONIEC_BLOKU.length),
);
console.log(`zaktualizowano ${PLIK_SYGNETU.replace(KORZEN, '.')}`);

// ── PNG (Chromium z Playwrighta) ─────────────────────────────

/** Ikony mają pełne białe tło (także `apple-touch-icon` — iOS nie lubi alfy). */
async function renderPng(przegladarka, nazwaWariantu, rozmiar) {
  const html =
    '<!doctype html><html><head><meta charset="utf-8">' +
    `<style>html,body{margin:0;padding:0;background:${TLO}}svg{display:block}</style></head>` +
    `<body>${svgSygnetu(sygnety[nazwaWariantu], rozmiar)}</body></html>`;

  const kontekst = await przegladarka.newContext({
    viewport: { width: rozmiar, height: rozmiar },
    deviceScaleFactor: 1,
  });
  try {
    const strona = await kontekst.newPage();
    await strona.setContent(html, { waitUntil: 'load' });
    const png = await strona.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: rozmiar, height: rozmiar },
    });

    const naglowekOk = png.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    const szerokosc = png.readUInt32BE(16);
    const wysokosc = png.readUInt32BE(20);
    if (!naglowekOk || szerokosc !== rozmiar || wysokosc !== rozmiar) {
      throw new Error(`zły PNG ${rozmiar}: ${szerokosc}×${wysokosc}`);
    }
    return png;
  } finally {
    await kontekst.close();
  }
}

/** ICO z osadzonymi PNG (Vista+ czyta wprost PNG; 16/32/48 px). */
function icoZPng(lista) {
  const naglowek = Buffer.alloc(6);
  naglowek.writeUInt16LE(0, 0);
  naglowek.writeUInt16LE(1, 2);
  naglowek.writeUInt16LE(lista.length, 4);

  const wpisy = [];
  let offset = 6 + 16 * lista.length;
  for (const { rozmiar, dane } of lista) {
    const wpis = Buffer.alloc(16);
    wpis[0] = rozmiar >= 256 ? 0 : rozmiar;
    wpis[1] = rozmiar >= 256 ? 0 : rozmiar;
    wpis.writeUInt16LE(1, 4);
    wpis.writeUInt16LE(32, 6);
    wpis.writeUInt32LE(dane.length, 8);
    wpis.writeUInt32LE(offset, 12);
    offset += dane.length;
    wpisy.push(wpis);
  }

  return Buffer.concat([naglowek, ...wpisy, ...lista.map(({ dane }) => dane)]);
}

const przegladarka = await chromium.launch();
try {
  const zadania = [
    ['standard', 192, join(KATALOG_IKON, 'icon-192.png')],
    ['standard', 512, join(KATALOG_IKON, 'icon-512.png')],
    ['maskable', 192, join(KATALOG_IKON, 'icon-maskable-192.png')],
    ['maskable', 512, join(KATALOG_IKON, 'icon-maskable-512.png')],
    ['standard', 180, join(KATALOG_IKON, 'apple-touch-icon.png')],
    ['standard', 180, join(KORZEN, 'app', 'apple-icon.png')],
    ['favicon', 16, join(KATALOG_IKON, 'favicon-16.png')],
    ['favicon', 32, join(KATALOG_IKON, 'favicon-32.png')],
  ];

  for (const [wariant, rozmiar, cel] of zadania) {
    const png = await renderPng(przegladarka, wariant, rozmiar);
    writeFileSync(cel, png);
    console.log(`zapisano ${cel.replace(KORZEN, '.')} (${png.length} B, ${rozmiar}×${rozmiar})`);
  }

  const pngi = [];
  for (const rozmiar of [16, 32, 48]) {
    pngi.push({ rozmiar, dane: await renderPng(przegladarka, 'favicon', rozmiar) });
  }
  const ico = icoZPng(pngi);
  const celIco = join(KORZEN, 'app', 'favicon.ico');
  writeFileSync(celIco, ico);
  console.log(`zapisano ${celIco.replace(KORZEN, '.')} (${ico.length} B, 16/32/48 px)`);
} finally {
  await przegladarka.close();
}
