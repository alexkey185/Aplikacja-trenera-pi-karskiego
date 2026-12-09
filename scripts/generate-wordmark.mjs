// ─────────────────────────────────────────────────────────────
// Generator wordmarka `talent.` (krzywe w `components/WordmarkTalent.tsx`)
//
// Po co: napis ma wyglądać jak w identyfikacji (gruby Inter 900, ciasny
// tracking), ale musi być SVG w HTML — nie `<text>` z fontu. Napis z fontu
// podmienia się w momencie wczytania `.woff2`: na zimnym starcie telefon
// pokazuje najpierw krój zapasowy, a potem przeskakuje szerokość. Wypalone
// krzywe malują się z pierwszą klatką i nie zależą od sieci.
//
// Użycie (po `npm run build`, bo font bierzemy z outputu `next/font`):
//   npm i --no-save fontkit
//   node scripts/generate-wordmark.mjs
//
// Skrypt nadpisuje DWIE rzeczy, żeby nie mogły się rozjechać:
//   - blok `SCIEZKA-WORDMARKA` w `components/WordmarkTalent.tsx`,
//   - `public/wordmark-bold.svg` (plik brandingu: podgląd, edycja u grafika).
// ─────────────────────────────────────────────────────────────

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Krój i jego ustawienia — jedno miejsce, w którym zmienia się napis. */
const TEKST = 'talent';
const WAGA = 900;
const TRACKING_EM = -0.03;

/**
 * Geometria jak w dotychczasowym brandzie (viewBox `0 0 696 250`): kapitałka
 * 148, linia bazowa 190, lewy margines 25. Dzięki temu napis na `/start` stoi
 * w tym samym miejscu co wcześniej — zmienia się tylko grubość liter.
 */
const KAPITALKA = 148;
const BAZA = 190;
const LEWY = 25;
/** Kropka: na linii bazowej, średnica 0,31 kapitałki (jak w plikach brandingu). */
const KROPKA_R = 23;
const KROPKA_ODSTEP = 10;

const PLIK_KOMPONENTU = join(KORZEN, 'components', 'WordmarkTalent.tsx');
const PLIK_SVG = join(KORZEN, 'public', 'wordmark-bold.svg');
const KATALOG_FONTU = join(KORZEN, '.next', 'static', 'media');
const POCZATEK_BLOKU = '/* >>> SCIEZKA-WORDMARKA';
const KONIEC_BLOKU = '/* <<< SCIEZKA-WORDMARKA */';

async function wczytajFontkit() {
  try {
    return await import('fontkit');
  } catch {
    console.error(
      'Brak pakietu `fontkit`. Doinstaluj go lokalnie (nie trafia do package.json):\n' +
        '  npm i --no-save fontkit',
    );
    process.exit(1);
  }
}

/**
 * Szuka w outputcie `next/font` pliku, który obsługuje wszystkie litery napisu.
 * Inter jest dzielony na `latin` i `latin-ext`, więc nie każdy `.woff2`
 * w katalogu się nadaje — bierzemy ten, który ma wszystkie glify i najwięcej
 * znaków (pełny podzbiór `latin`, z góry preloadowany `.p.woff2`).
 */
function znajdzFont(fontkit, litery) {
  if (!existsSync(KATALOG_FONTU)) {
    console.error(
      'Brak katalogu .next/static/media. Uruchom najpierw `npm run build` —\n' +
        'font Inter pochodzi z outputu next/font, a nie z node_modules.',
    );
    process.exit(1);
  }

  const kandydaci = readdirSync(KATALOG_FONTU)
    .filter((plik) => plik.endsWith('.woff2'))
    .map((plik) => {
      try {
        return { plik, font: fontkit.openSync(join(KATALOG_FONTU, plik)) };
      } catch {
        return null;
      }
    })
    .filter((wpis) => wpis && wpis.font.familyName === 'Inter')
    .filter((wpis) =>
      litery.every((litera) => wpis.font.hasGlyphForCodePoint(litera.codePointAt(0))),
    )
    .sort((a, b) => b.font.numGlyphs - a.font.numGlyphs);

  if (kandydaci.length === 0) {
    console.error('Nie znalazłem w .next/static/media fontu Inter z literami napisu.');
    process.exit(1);
  }

  return kandydaci[0];
}

/** `toSVG()` zwraca absolutne komendy; rozbijamy je na komendę + liczby. */
function rozbijSciezke(d) {
  const komendy = [];
  const wzor = /([MLQCZ])([^MLQCZ]*)/g;
  let trafienie;
  while ((trafienie = wzor.exec(d)) !== null) {
    const liczby = trafienie[2].trim();
    komendy.push({
      komenda: trafienie[1],
      liczby: liczby.length ? liczby.split(/[\s,]+/).map(Number) : [],
    });
  }
  return komendy;
}

/**
 * Przepisuje glif z jednostek fontu (y do góry) do współrzędnych SVG
 * (y w dół), skalowanych do kapitałki wordmarka.
 */
function glifDoSciezki(d, przesuniecieX, skala) {
  const czesci = [];
  for (const { komenda, liczby } of rozbijSciezke(d)) {
    if (komenda === 'Z') {
      czesci.push('Z');
      continue;
    }
    const pary = [];
    for (let i = 0; i < liczby.length; i += 2) {
      const x = przesuniecieX + liczby[i] * skala;
      const y = BAZA - liczby[i + 1] * skala;
      pary.push(`${+x.toFixed(1)} ${+y.toFixed(1)}`);
    }
    czesci.push(komenda + pary.join(' '));
  }
  return czesci.join('');
}


/**
 * Składa cały napis: glify po kolei, z trackingiem, przeskalowane do kapitałki
 * wordmarka. Kropka dostaje tyle miejsca, ile miała w plikach brandingu.
 */
function zbudujWordmark(font) {
  const skala = KAPITALKA / font.capHeight;
  const tracking = TRACKING_EM * font.unitsPerEm;
  const uklad = font.layout(TEKST);

  let pedzel = 0;
  let d = '';
  let prawaKrawedz = 0;

  for (let i = 0; i < uklad.glyphs.length; i += 1) {
    const glif = uklad.glyphs[i];
    const pozycja = uklad.positions[i];
    const x = LEWY + (pedzel + pozycja.xOffset) * skala;

    d += glifDoSciezki(glif.path.toSVG(), x, skala);
    prawaKrawedz = Math.max(prawaKrawedz, x + glif.path.bbox.maxX * skala);
    pedzel += pozycja.xAdvance + tracking;
  }

  const cx = +(prawaKrawedz + KROPKA_ODSTEP + KROPKA_R).toFixed(1);
  const szerokosc = +(cx + KROPKA_R + LEWY).toFixed(1);

  return { d, cx, cy: BAZA - KROPKA_R, r: KROPKA_R, viewBox: `0 0 ${szerokosc} 250` };
}

function zapiszSvg(wordmark) {
  const [, , szerokosc, wysokosc] = wordmark.viewBox.split(' ');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wordmark.viewBox}" ` +
    `width="${szerokosc}" height="${wysokosc}" role="img"><title>talent.</title>` +
    `<path d="${wordmark.d}" fill="#f1f5f9"/>` +
    `<circle cx="${wordmark.cx}" cy="${wordmark.cy}" r="${wordmark.r}" fill="#4ade80"/></svg>\n`;
  writeFileSync(PLIK_SVG, svg);
  console.log(`zapisano ${PLIK_SVG} (${svg.length} B)`);
}

/** Nadpisuje blok w komponencie — dzięki temu SVG i UI nie mogą się rozjechać. */
function zapiszKomponent(wordmark) {
  const zrodlo = readFileSync(PLIK_KOMPONENTU, 'utf8');
  const poczatek = zrodlo.indexOf(POCZATEK_BLOKU);
  const koniec = zrodlo.indexOf(KONIEC_BLOKU);

  if (poczatek === -1 || koniec === -1 || koniec < poczatek) {
    console.error(
      `Nie znalazłem bloku ${POCZATEK_BLOKU} ... ${KONIEC_BLOKU} w ${PLIK_KOMPONENTU}.`,
    );
    process.exit(1);
  }

  const blok = [
    `${POCZATEK_BLOKU} — generowane przez scripts/generate-wordmark.mjs */`,
    `export const SCIEZKA_WORDMARKA = '${wordmark.d}';`,
    '/** Wymiary viewBoxa logo — proporcje pilnuje strażnik w testach. */',
    `export const VIEWBOX_WORDMARKA = '${wordmark.viewBox}';`,
    '/** Kropka marki: siedzi na linii bazowej, w kolorze `--color-ok`. */',
    `export const KROPKA_WORDMARKA = { cx: ${wordmark.cx}, cy: ${wordmark.cy}, r: ${wordmark.r} };`,
    KONIEC_BLOKU,
  ].join('\n');

  writeFileSync(
    PLIK_KOMPONENTU,
    zrodlo.slice(0, poczatek) + blok + zrodlo.slice(koniec + KONIEC_BLOKU.length),
  );
  console.log(`zaktualizowano ${PLIK_KOMPONENTU}`);
}

const fontkit = await wczytajFontkit();
const { plik, font: bazowy } = znajdzFont(fontkit, [...TEKST]);
const font = bazowy.getVariation({ wght: WAGA });

if (!font) {
  console.error(`Font ${plik} nie jest zmienny — nie ustawię wagi ${WAGA}.`);
  process.exit(1);
}

const wordmark = zbudujWordmark(font);
console.log(
  `${plik}: ${TEKST}, waga ${WAGA}, tracking ${TRACKING_EM}em → ${wordmark.viewBox}`,
);

zapiszSvg(wordmark);
zapiszKomponent(wordmark);

