// ─────────────────────────────────────────────────────────────
// Generator ikon marki Talent. — sygnet `t.` na ciemnym kaflu marki
//
// Po co: ikona aplikacji (ekran główny iOS i Androida, karta przeglądarki)
// ma być TYM SAMYM znakiem co wordmark `talent.` na landingu i `/start`,
// a nie osobną „tarczą T.” rysowaną ręcznie. Dlatego litery NIE rysujemy
// tutaj od nowa — bierzemy krzywe z `components/WordmarkTalent.tsx`
// (generowane z Inter 900 przez `scripts/generate-wordmark.mjs`), wycinamy
// pierwszy glif (`t`) i dokładamy kropkę w tym samym miejscu linii bazowej,
// w jakim stoi w wordmarku (odstęp `KROPKA_ODSTEP` + promień `KROPKA_R`).
//
// Znak: pełny, ciemny kafel marki (bez zaokrągleń i marginesu — iOS i Android
// nakładają własne maski), czysto biała litera `t` i żywa zielona kropka `.`.
// Kolory są stałe (nie z tokenów), bo ikona nie reaguje na motyw — bierzemy
// je z ciemnej palety marki (`@theme` w `app/globals.css`, ta sama para co
// `public/wordmark-on-dark.svg`): tło `--color-surface-1` (#0f172a), litera
// `--color-fg` (#ffffff), kropka `--color-ok` (#4ade80).
//
// Dlaczego ciemny kafel na stałe, a nie jasny jak wcześniej: iOS z ciemnym
// stylem ikon pobiera JEDEN płaski `apple-touch-icon.png` i sam przyciemnia
// tło. Przy białym tle i ciemnej literze przyciemniał tło, ale NIE odwracał
// `t` na biel — litera zlewała się z tłem. Ciemny kafel z białą literą
// przechodzi ten proces bez strat, a na jasnym splashu (`background_color:
// #ffffff` w manifeście) i tak mocno kontrastuje.
//
// Użycie (Playwright jest już w devDependencies — tym samym renderujemy PNG):
//   node scripts/generate-icons.mjs
//
// Skrypt nadpisuje:
//   - `public/icons/icon.svg` (standard, `purpose: any` + znak zastępczy w UI),
//   - `public/icons/icon-maskable.svg`, `apple-touch-icon.svg` (źródła),
//   - `public/icons/icon-monochrome.svg` (biały sygnet na przezroczystym tle),
//   - `public/icons/favicon.svg`,
//   - `public/icons/icon-192.png`, `icon-512.png`,
//   - `public/icons/icon-maskable-192.png`, `icon-maskable-512.png`,
//   - `public/icons/icon-monochrome-512.png` (`purpose: monochrome`),
//   - `public/icons/apple-touch-icon.png`, `app/apple-icon.png` (180×180)
//     oraz kopia `public/apple-touch-icon.png` — fallback iOS dla stron bez
//     metadanych Nexta (statyczny landing `/`),
//   - `public/icons/favicon-16.png`, `favicon-32.png`, `app/favicon.ico`,
//   - blok `SYGNET-TALENT` w `lib/sygnet-talent.ts` (komponent `SygnetTalent`).
//
// Ikony `public/icons/badge-72.png` (monochromatyczny badge powiadomień push
// na pasek stanu Androida) mają własny generator `scripts/generate-badge-72.mjs`
// — ten skrypt ich świadomie NIE dotyka.
// ─────────────────────────────────────────────────────────────

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';
import { chromium } from 'playwright';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLIK_WORDMARKA = join(KORZEN, 'components', 'WordmarkTalent.tsx');
const PLIK_SYGNETU = join(KORZEN, 'lib', 'sygnet-talent.ts');
const KATALOG_IKON = join(KORZEN, 'public', 'icons');

/**
 * Ciemna paleta marki (`@theme` w `app/globals.css`, ta sama para co
 * `public/wordmark-on-dark.svg`): kafel `--color-surface-1`, litera
 * `--color-fg`, kropka `--color-ok`.
 */
const TLO = '#0f172a';
const LITERA = '#ffffff';
const KROPKA = '#4ade80';

/** Sylwetka dla `purpose: monochrome` — biała na przezroczystym tle. */
const MONO = '#ffffff';

/** Minimalny kontrast biała litera / tło kafla, jakiego wymaga marka. */
const MIN_KONTRAST = 12;

/** Odstęp kropki od litery — ten sam co w `scripts/generate-wordmark.mjs`. */
const KROPKA_ODSTEP = 10;

/**
 * Ile wysokości kwadratu zajmuje znak `t.` w każdym wariancie.
 *
 * - `standard` (62%): ikona `any`, `apple-touch-icon` i UI (`icon.svg`) —
 *   znak jest duży, a wokół zostaje ciemne tło kafla. Ta wartość jest też
 *   wektorem sygnetu dla `/start` (`lib/sygnet-talent.ts`), więc jej zmiana
 *   zmienia wielkość znaku na splashu.
 * - `maskable` (60%): bezpieczna strefa maskowalnej ikony to koło o promieniu
 *   40% boku. Najdalszy punkt atramentu (róg trzonu `t`) leży ~0,624
 *   wysokości znaku od środka, więc przy 60% promień atramentu to ~37%
 *   płótna — okrągłe, łezkowe i zaokrąglone maski launcherów Androida nie
 *   utną ani `t`, ani kropki. Skrypt sprawdza to programowo
 *   (`promienAtramentu`).
 * - `favicon` (72%): przy 16 px liczy się każdy piksel — litera jest większa,
 *   a ciemne tło kafla wokół niej jest wciąż widać.
 * - `monochrome` (60%): ta sama strefa bezpieczna co `maskable`, ale bez tła
 *   (przezroczysty PNG z białą sylwetką dla ikon tematycznych Androida 13+).
 */
const WARIANTY = {
  standard: 0.62,
  maskable: 0.6,
  favicon: 0.72,
  monochrome: 0.6,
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

// ── Strefa bezpieczna ikon maskowalnych ──────────────────────

/**
 * Najdalszy punkt atramentu sygnetu od środka kwadratu 200×200, w jednostkach
 * projektowych — promień okręgu, w którym mieści się cały znak `t.`.
 *
 * Liczymy po realnym kształcie (krzywe Q próbkowane co 1/32, kropka jako
 * okrąg), a nie po prostokącie otaczającym: najdalszym punktem jest róg
 * trzonu `t`, a narożniki prostokąta otaczającego są puste.
 */
function promienAtramentu({ sciezka, kropka }) {
  let max = 0;
  const dodaj = (x, y) => {
    max = Math.max(max, Math.hypot(x - 100, y - 100));
  };

  let x = 0;
  let y = 0;
  for (const { komenda, liczby } of rozbijSciezke(sciezka)) {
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
      for (let k = 1; k <= 32; k++) {
        const t = k / 32;
        dodaj(
          (1 - t) ** 2 * x + 2 * (1 - t) * t * cx + t ** 2 * ex,
          (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t ** 2 * ey,
        );
      }
      x = ex;
      y = ey;
    }
  }

  for (let k = 0; k < 64; k++) {
    const kat = (k / 64) * Math.PI * 2;
    dodaj(kropka.cx + kropka.r * Math.cos(kat), kropka.cy + kropka.r * Math.sin(kat));
  }

  return max;
}

// ── Kontrast kolorów znaku ───────────────────────────────────

function luminancja(hex) {
  const n = parseInt(hex.slice(1), 16);
  const kanal = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * kanal((n >> 16) & 255) +
    0.7152 * kanal((n >> 8) & 255) +
    0.0722 * kanal(n & 255)
  );
}

function kontrast(kolor, tlo) {
  const [jasniejszy, ciemniejszy] = [luminancja(kolor), luminancja(tlo)].sort((a, b) => b - a);
  return (jasniejszy + 0.05) / (ciemniejszy + 0.05);
}

/** Pełny, ciemny kafel ikony (iOS, Android `any`/`maskable`, favicon). */
function svgSygnetu({ sciezka, kropka }, rozmiar = 200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${rozmiar}" height="${rozmiar}">
  <rect width="200" height="200" fill="${TLO}"/>
  <path d="${sciezka}" fill="${LITERA}"/>
  <circle cx="${kropka.cx}" cy="${kropka.cy}" r="${kropka.r}" fill="${KROPKA}"/>
</svg>
`;
}

/** Sylwetka ikon tematycznych Androida 13+ — biały znak na przezroczystym tle. */
function svgMonochromatyczny({ sciezka, kropka }, rozmiar = 200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${rozmiar}" height="${rozmiar}">
  <path d="${sciezka}" fill="${MONO}"/>
  <circle cx="${kropka.cx}" cy="${kropka.cy}" r="${kropka.r}" fill="${MONO}"/>
</svg>
`;
}

// ── PNG bez dodatkowych zależności ───────────────────────────
//
// iOS i Android chcą ikon w przestrzeni RGB bez kanału alfa (przezroczystość
// iOS „naprawia” po swojemu, a Android potrafi złożyć ikonę na czarnym tle).
// Zrzut z Chromium jest RGB tylko wtedy, gdy strona jest w pełni kryjąca, a w
// projekcie nie ma `sharp` ani `pngjs` — dlatego kodujemy PNG sami (zlib +
// nagłówki): dekodujemy zrzut, sprawdzamy, że alfa jest w 100% kryjąca, i
// zapisujemy same kanały RGB. Kanał alfa zostaje wyłącznie w ikonie
// `monochrome`, która z definicji jest przezroczysta.

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = TABELA_CRC[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunkPng(typ, dane) {
  const dlugosc = Buffer.alloc(4);
  dlugosc.writeUInt32BE(dane.length);
  const tresc = Buffer.concat([Buffer.from(typ, 'ascii'), dane]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tresc));
  return Buffer.concat([dlugosc, tresc, crc]);
}

/** Dekoduje 8-bitowy PNG bez przeplotu (RGB, RGBA, szarość, szarość+alfa). */
function zdekodujPng(buf) {
  let przesuniecie = 8;
  let naglowek = null;
  const idat = [];
  while (przesuniecie < buf.length) {
    const dlugosc = buf.readUInt32BE(przesuniecie);
    const typ = buf.toString('ascii', przesuniecie + 4, przesuniecie + 8);
    const dane = buf.subarray(przesuniecie + 8, przesuniecie + 8 + dlugosc);
    if (typ === 'IHDR') {
      naglowek = {
        szerokosc: dane.readUInt32BE(0),
        wysokosc: dane.readUInt32BE(4),
        glebia: dane[8],
        typKoloru: dane[9],
        przeplot: dane[12],
      };
    }
    if (typ === 'IDAT') idat.push(dane);
    przesuniecie += 12 + dlugosc;
  }
  if (!naglowek || naglowek.glebia !== 8 || naglowek.przeplot !== 0) {
    throw new Error('Nieobsługiwany PNG (oczekuję 8 bitów i braku przeplotu).');
  }
  const kanaly = { 0: 1, 2: 3, 4: 2, 6: 4 }[naglowek.typKoloru];
  if (!kanaly) throw new Error(`Nieobsługiwany typ koloru PNG: ${naglowek.typKoloru}.`);

  const szerokoscBajtow = naglowek.szerokosc * kanaly;
  const surowe = inflateSync(Buffer.concat(idat));
  const piksele = Buffer.alloc(szerokoscBajtow * naglowek.wysokosc);
  let poprzedni = Buffer.alloc(szerokoscBajtow);

  for (let y = 0; y < naglowek.wysokosc; y++) {
    const filtr = surowe[y * (szerokoscBajtow + 1)];
    const wiersz = surowe.subarray(
      y * (szerokoscBajtow + 1) + 1,
      y * (szerokoscBajtow + 1) + 1 + szerokoscBajtow,
    );
    const biezacy = Buffer.alloc(szerokoscBajtow);
    for (let i = 0; i < szerokoscBajtow; i++) {
      const a = i >= kanaly ? biezacy[i - kanaly] : 0;
      const b = poprzedni[i];
      const c = i >= kanaly ? poprzedni[i - kanaly] : 0;
      let v = wiersz[i];
      if (filtr === 1) v = (v + a) & 255;
      else if (filtr === 2) v = (v + b) & 255;
      else if (filtr === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (filtr === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      biezacy[i] = v;
    }
    biezacy.copy(piksele, y * szerokoscBajtow);
    poprzedni = biezacy;
  }

  return { ...naglowek, kanaly, piksele };
}

/**
 * Zapisuje 8-bitowy PNG. `kanaly` = 3 (RGB, bez kanału alfa) albo 4 (RGBA).
 * Filtr wiersza wybieramy heurystycznie (najmniejsza suma bezwzględnych
 * różnic) — bez tego płaskie tło z antyaliasowanym znakiem ważyłoby dużo więcej.
 */
function zakodujPng({ szerokosc, wysokosc, kanaly, piksele }) {
  const naglowek = Buffer.alloc(13);
  naglowek.writeUInt32BE(szerokosc, 0);
  naglowek.writeUInt32BE(wysokosc, 4);
  naglowek[8] = 8;
  naglowek[9] = kanaly === 3 ? 2 : 6;
  naglowek[10] = 0;
  naglowek[11] = 0;
  naglowek[12] = 0;

  const szerokoscBajtow = szerokosc * kanaly;
  const wiersze = [];
  let poprzedni = Buffer.alloc(szerokoscBajtow);

  for (let y = 0; y < wysokosc; y++) {
    const biezacy = piksele.subarray(y * szerokoscBajtow, (y + 1) * szerokoscBajtow);
    let najlepszy = null;

    for (let filtr = 0; filtr <= 4; filtr++) {
      const wiersz = Buffer.alloc(szerokoscBajtow + 1);
      wiersz[0] = filtr;
      let suma = 0;
      for (let i = 0; i < szerokoscBajtow; i++) {
        const v = biezacy[i];
        const a = i >= kanaly ? biezacy[i - kanaly] : 0;
        const b = poprzedni[i];
        const c = i >= kanaly ? poprzedni[i - kanaly] : 0;
        let wartosc = v;
        if (filtr === 1) wartosc = (v - a) & 255;
        else if (filtr === 2) wartosc = (v - b) & 255;
        else if (filtr === 3) wartosc = (v - ((a + b) >> 1)) & 255;
        else if (filtr === 4) {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          wartosc = (v - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
        }
        wiersz[i + 1] = wartosc;
        suma += wartosc < 128 ? wartosc : 256 - wartosc;
      }
      if (!najlepszy || suma < najlepszy.suma) najlepszy = { wiersz, suma };
    }

    wiersze.push(najlepszy.wiersz);
    poprzedni = biezacy;
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunkPng('IHDR', naglowek),
    chunkPng('IDAT', deflateSync(Buffer.concat(wiersze), { level: 9 })),
    chunkPng('IEND', Buffer.alloc(0)),
  ]);
}

// ── Generator ────────────────────────────────────────────────

const wordmark = wczytajWordmark();
const sygnety = Object.fromEntries(
  Object.entries(WARIANTY).map(([nazwa, udzial]) => [nazwa, zbudujSygnet(wordmark, udzial)]),
);

/** Promień koła bezpiecznego maskowalnej ikony — 40% boku kwadratu (80/200). */
const STREFA_BEZPIECZNA = 0.4 * 200;

for (const [nazwa, sygnet] of Object.entries(sygnety)) {
  console.log(
    `sygnet ${nazwa}: szerokość ${(sygnet.udzialSzerokosci * 100).toFixed(1)}% kwadratu, ` +
      `promień atramentu ${((promienAtramentu(sygnet) / 200) * 100).toFixed(1)}% boku, ` +
      `kropka cx=${sygnet.kropka.cx} cy=${sygnet.kropka.cy} r=${sygnet.kropka.r}`,
  );
}

// Okrągła, łezkowa i zaokrąglona maska launchera Androida nie może uciąć
// ani `t`, ani kropki — stąd twardy limit promienia atramentu.
for (const nazwa of ['maskable', 'monochrome']) {
  const promien = promienAtramentu(sygnety[nazwa]);
  if (promien > STREFA_BEZPIECZNA) {
    console.error(
      `sygnet ${nazwa}: promień atramentu ${promien.toFixed(1)} przekracza strefę ` +
        `bezpieczną ${STREFA_BEZPIECZNA} (40% boku kwadratu). Zmniejsz udział w WARIANTY.`,
    );
    process.exit(1);
  }
}

// Biała litera na ciemnym kaflu musi bić 12:1 (WCAG AAA dla tekstu to 7:1),
// a kropka ma być wyraźnie widoczna na tym samym tle.
const kontrastLitery = kontrast(LITERA, TLO);
const kontrastKropki = kontrast(KROPKA, TLO);
console.log(
  `kontrast: litera/tło ${kontrastLitery.toFixed(2)}:1, kropka/tło ${kontrastKropki.toFixed(2)}:1`,
);
if (kontrastLitery < MIN_KONTRAST) {
  console.error(`kontrast litery ${kontrastLitery.toFixed(2)}:1 < ${MIN_KONTRAST}:1`);
  process.exit(1);
}
if (kontrastKropki < 3) {
  console.error(`kropka zlewa się z tłem (${kontrastKropki.toFixed(2)}:1)`);
  process.exit(1);
}

mkdirSync(KATALOG_IKON, { recursive: true });

// Pliki źródłowe SVG (pełny ciemny kafel od krawędzi do krawędzi).
writeFileSync(join(KATALOG_IKON, 'icon.svg'), svgSygnetu(sygnety.standard));
writeFileSync(join(KATALOG_IKON, 'icon-maskable.svg'), svgSygnetu(sygnety.maskable));
writeFileSync(join(KATALOG_IKON, 'apple-touch-icon.svg'), svgSygnetu(sygnety.standard));
writeFileSync(join(KATALOG_IKON, 'favicon.svg'), svgSygnetu(sygnety.favicon));
writeFileSync(join(KATALOG_IKON, 'icon-monochrome.svg'), svgMonochromatyczny(sygnety.monochrome));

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

/** Zrzut kwadratu `rozmiar×rozmiar` z podanego HTML (opcjonalnie z przezroczystym tłem). */
async function zrzut(przegladarka, html, rozmiar, przezroczyste) {
  const kontekst = await przegladarka.newContext({
    viewport: { width: rozmiar, height: rozmiar },
    deviceScaleFactor: 1,
  });
  try {
    const strona = await kontekst.newPage();
    await strona.setContent(html, { waitUntil: 'load' });
    const png = await strona.screenshot({
      type: 'png',
      omitBackground: przezroczyste,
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

/**
 * Ikona iOS/Androida (także `apple-touch-icon`, `any`, `maskable` i favicon):
 * nieprzezroczysty PNG w przestrzeni RGB — bez kanału alfa, bez ani jednego
 * przezroczystego piksela. Jeśli zrzut wyszedł RGBA, sprawdzamy krycie
 * wszystkich pikseli i odrzucamy kanał alfa.
 */
async function renderPngRgb(przegladarka, nazwaWariantu, rozmiar) {
  const html =
    '<!doctype html><html><head><meta charset="utf-8">' +
    `<style>html,body{margin:0;padding:0;background:${TLO}}svg{display:block}</style></head>` +
    `<body>${svgSygnetu(sygnety[nazwaWariantu], rozmiar)}</body></html>`;

  const obraz = zdekodujPng(await zrzut(przegladarka, html, rozmiar, false));
  if (obraz.kanaly === 3) {
    return zakodujPng({
      szerokosc: rozmiar,
      wysokosc: rozmiar,
      kanaly: 3,
      piksele: obraz.piksele,
    });
  }
  if (obraz.kanaly !== 4) {
    throw new Error(`ikona ${nazwaWariantu}/${rozmiar}: nieoczekiwany układ kanałów`);
  }

  const rgb = Buffer.alloc(rozmiar * rozmiar * 3);
  for (let i = 0; i < rozmiar * rozmiar; i++) {
    const alfa = obraz.piksele[i * 4 + 3];
    if (alfa !== 255) {
      throw new Error(
        `ikona ${nazwaWariantu}/${rozmiar}: piksel ${i} nie jest kryjący (alfa ${alfa})`,
      );
    }
    rgb[i * 3] = obraz.piksele[i * 4];
    rgb[i * 3 + 1] = obraz.piksele[i * 4 + 1];
    rgb[i * 3 + 2] = obraz.piksele[i * 4 + 2];
  }
  return zakodujPng({ szerokosc: rozmiar, wysokosc: rozmiar, kanaly: 3, piksele: rgb });
}

/**
 * Ikona tematyczna Androida 13+ (`purpose: monochrome`): biała sylwetka `t.`
 * na przezroczystym tle. To JEDYNA ikona z kanałem alfa — system sam barwi
 * sylwetkę na kolor motywu, więc przezroczystość musi zostać nietknięta.
 */
async function renderPngMonochromatyczny(przegladarka, rozmiar) {
  const html =
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head>' +
    `<body>${svgMonochromatyczny(sygnety.monochrome, rozmiar)}</body></html>`;

  const png = await zrzut(przegladarka, html, rozmiar, true);
  const obraz = zdekodujPng(png);
  if (obraz.kanaly !== 4) {
    throw new Error(`monochrome/${rozmiar}: oczekuję PNG z kanałem alfa`);
  }
  let puste = 0;
  let kryjace = 0;
  for (let i = 0; i < rozmiar * rozmiar; i++) {
    const alfa = obraz.piksele[i * 4 + 3];
    if (alfa === 0) puste++;
    if (alfa === 255) kryjace++;
  }
  if (puste === 0 || kryjace === 0) {
    throw new Error(
      `monochrome/${rozmiar}: oczekuję i tła (alfa 0), i sylwetki (alfa 255); ` +
        `puste=${puste}, kryjące=${kryjace}`,
    );
  }
  return png;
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
    const png = await renderPngRgb(przegladarka, wariant, rozmiar);
    writeFileSync(cel, png);
    console.log(`zapisano ${cel.replace(KORZEN, '.')} (${png.length} B, ${rozmiar}×${rozmiar}, RGB)`);
  }

  // Fallback iOS pod domyślnym adresem `/apple-touch-icon.png`. Strony Nexta
  // mają `<link rel="apple-touch-icon" href="/apple-icon.png…">` z metadanych,
  // ale landing `/` jest statycznym HTML-em bez tych linków — iOS szuka wtedy
  // właśnie tego adresu. Ten sam plik co `app/apple-icon.png`.
  const apple = readFileSync(join(KORZEN, 'app', 'apple-icon.png'));
  const celAppleRoot = join(KORZEN, 'public', 'apple-touch-icon.png');
  writeFileSync(celAppleRoot, apple);
  console.log(`zapisano ${celAppleRoot.replace(KORZEN, '.')} (${apple.length} B, 180×180, RGB)`);

  // Ikona tematyczna Androida 13+ — jedyna z kanałem alfa (przezroczyste tło).
  const monochromatyczna = await renderPngMonochromatyczny(przegladarka, 512);
  const celMono = join(KATALOG_IKON, 'icon-monochrome-512.png');
  writeFileSync(celMono, monochromatyczna);
  console.log(
    `zapisano ${celMono.replace(KORZEN, '.')} (${monochromatyczna.length} B, 512×512, RGBA)`,
  );

  const pngi = [];
  for (const rozmiar of [16, 32, 48]) {
    pngi.push({ rozmiar, dane: await renderPngRgb(przegladarka, 'favicon', rozmiar) });
  }
  const ico = icoZPng(pngi);
  const celIco = join(KORZEN, 'app', 'favicon.ico');
  writeFileSync(celIco, ico);
  console.log(`zapisano ${celIco.replace(KORZEN, '.')} (${ico.length} B, 16/32/48 px)`);
} finally {
  await przegladarka.close();
}
