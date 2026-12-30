import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik ikon aplikacji „na pikselach”.
 *
 * Pozostałe testy patrzą na źródła (`icon.svg`, `manifest.json`) — ten czyta
 * wygenerowane PNG. Kontrakt, bez którego ikona psuje się na telefonie:
 *
 *  1. iOS (`apple-touch-icon`) i Android (`any`, `maskable`) dostają
 *     NIEPRZEZROCZYSTY PNG w przestrzeni RGB — bez kanału alfa i bez ani
 *     jednego przezroczystego piksela. iOS z ciemnym stylem ikon przyciemnia
 *     jeden płaski plik; przy jasnym tle i ciemnej literze `t` litera znikała,
 *  2. pełny ciemny kafel od krawędzi do krawędzi (narożniki = tło kafla),
 *  3. czysto biała litera `t` o kontraście >= 12:1 do tła kafla i wyraźna
 *     zielona kropka `.`,
 *  4. `maskable` i `monochrome` trzymają znak w kole bezpiecznym 40% boku,
 *  5. `monochrome` ma przezroczyste tło — system sam barwi sylwetkę,
 *  6. `badge-72.png` (sylwetka do paska stanu Androida) jest nietknięty,
 *     bo ma własny generator `scripts/generate-badge-72.mjs`.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci));

const TLO = '#0f172a';
const LITERA = '#ffffff';
const KROPKA = '#4ade80';

type Obraz = {
  szerokosc: number;
  wysokosc: number;
  typKoloru: number;
  kanaly: number;
  piksele: Buffer;
  piksel: (x: number, y: number) => string;
  alfa: (x: number, y: number) => number;
};

/** 8-bitowy PNG bez przeplotu (RGB albo RGBA) → próbki i dwie wygody testu. */
function zdekodujPng(buf: Buffer): Obraz {
  let przesuniecie = 8;
  let naglowek = { szerokosc: 0, wysokosc: 0, glebia: 0, typKoloru: 0, przeplot: 0 };
  const idat: Buffer[] = [];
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

  const kanaly = naglowek.typKoloru === 2 ? 3 : naglowek.typKoloru === 6 ? 4 : 0;
  if (naglowek.glebia !== 8 || naglowek.przeplot !== 0 || kanaly === 0) {
    throw new Error(`Nieobsługiwany PNG: typ ${naglowek.typKoloru}, głębia ${naglowek.glebia}`);
  }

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

  const hex = (n: number) => n.toString(16).padStart(2, '0');
  const off = (x: number, y: number) => (y * naglowek.szerokosc + x) * kanaly;

  return {
    szerokosc: naglowek.szerokosc,
    wysokosc: naglowek.wysokosc,
    typKoloru: naglowek.typKoloru,
    kanaly,
    piksele,
    piksel: (x, y) => {
      const i = off(x, y);
      return `#${hex(piksele[i])}${hex(piksele[i + 1])}${hex(piksele[i + 2])}`;
    },
    alfa: (x, y) => (kanaly === 4 ? piksele[off(x, y) + 3] : 255),
  };
}

/** Udział pikseli w dokładnie tym kolorze (0..1). */
function udzial(obraz: Obraz, kolor: string): number {
  let trafione = 0;
  const wszystkie = obraz.szerokosc * obraz.wysokosc;
  for (let i = 0; i < wszystkie; i++) {
    const o = i * obraz.kanaly;
    const hex =
      `#${obraz.piksele[o].toString(16).padStart(2, '0')}` +
      `${obraz.piksele[o + 1].toString(16).padStart(2, '0')}` +
      `${obraz.piksele[o + 2].toString(16).padStart(2, '0')}`;
    if (hex === kolor) trafione++;
  }
  return trafione / wszystkie;
}

/**
 * Najdalszy piksel atramentu od środka kwadratu jako ułamek boku.
 * `tlo = null` → tłem jest przezroczystość (ikona `monochrome`).
 */
function promienAtramentu(obraz: Obraz, tlo: string | null): number {
  const srodek = obraz.szerokosc / 2;
  let max = 0;
  for (let y = 0; y < obraz.wysokosc; y++) {
    for (let x = 0; x < obraz.szerokosc; x++) {
      const atrament = tlo === null ? obraz.alfa(x, y) > 8 : obraz.piksel(x, y) !== tlo;
      if (!atrament) continue;
      max = Math.max(max, Math.hypot(x + 0.5 - srodek, y + 0.5 - srodek));
    }
  }
  return max / obraz.szerokosc;
}

function luminancja(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const kanal = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * kanal((n >> 16) & 255) + 0.7152 * kanal((n >> 8) & 255) + 0.0722 * kanal(n & 255);
}

function kontrast(kolor: string, tlo: string): number {
  const [jasniejszy, ciemniejszy] = [luminancja(kolor), luminancja(tlo)].sort((a, b) => b - a);
  return (jasniejszy + 0.05) / (ciemniejszy + 0.05);
}

/** Ikony, które muszą być nieprzezroczystym RGB: iOS, Android i favicony. */
const BEZ_ALFY = [
  ['public/icons', 'apple-touch-icon.png', 180],
  ['public', 'apple-touch-icon.png', 180],
  ['app', 'apple-icon.png', 180],
  ['public/icons', 'icon-192.png', 192],
  ['public/icons', 'icon-512.png', 512],
  ['public/icons', 'icon-maskable-192.png', 192],
  ['public/icons', 'icon-maskable-512.png', 512],
  ['public/icons', 'favicon-16.png', 16],
  ['public/icons', 'favicon-32.png', 32],
] as const;

describe('ikony aplikacji — piksele, nie tylko źródła', () => {
  it('iOS i Android `any`/`maskable` mają nieprzezroczysty PNG w RGB, 1:1 z manifestem', () => {
    const manifest = JSON.parse(czytaj('public', 'manifest.json').toString('utf8')) as {
      icons: { src: string; sizes: string; purpose: string }[];
    };

    for (const ikona of manifest.icons.filter(
      (wpis) => wpis.purpose === 'any' || wpis.purpose === 'maskable',
    )) {
      const obraz = zdekodujPng(czytaj('public', ikona.src.replace(/^\//, '')));
      expect(obraz.typKoloru, ikona.src).toBe(2); // RGB, bez kanału alfa
      expect(`${obraz.szerokosc}x${obraz.wysokosc}`).toBe(ikona.sizes);
    }

    for (const [katalog, plik, bok] of BEZ_ALFY) {
      const obraz = zdekodujPng(czytaj(katalog, plik));
      expect(obraz.typKoloru, plik).toBe(2);
      expect(obraz.kanaly, plik).toBe(3);
      expect([obraz.szerokosc, obraz.wysokosc], plik).toEqual([bok, bok]);

      // Narożniki to tło kafla — żadnej przezroczystości, żadnego marginesu.
      for (const [x, y] of [
        [0, 0],
        [bok - 1, 0],
        [0, bok - 1],
        [bok - 1, bok - 1],
      ] as const) {
        expect(obraz.piksel(x, y), `${plik}: róg ${x},${y}`).toBe(TLO);
      }

      expect(udzial(obraz, TLO), `${plik}: tło kafla`).toBeGreaterThan(0.6);
      expect(udzial(obraz, LITERA), `${plik}: czysto biała litera t`).toBeGreaterThan(0.05);
      expect(udzial(obraz, KROPKA), `${plik}: żywa zielona kropka`).toBeGreaterThan(0.01);
      expect(kontrast(TLO, LITERA), `${plik}: kontrast litery`).toBeGreaterThanOrEqual(12);
      expect(kontrast(TLO, KROPKA), `${plik}: kontrast kropki`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('fallback `public/apple-touch-icon.png` jest identyczny z `app/apple-icon.png`', () => {
    // iOS bez linku `apple-touch-icon` (statyczny landing `/`, bo `/` to rewrite
    // HTML-a, a nie strona Nexta) sam pyta o `/apple-touch-icon.png`. Kopia musi
    // być tym samym plikiem, inaczej landing miałby inną ikonę niż aplikacja.
    const app = czytaj('app', 'apple-icon.png');
    const root = czytaj('public', 'apple-touch-icon.png');
    expect(root.equals(app)).toBe(true);
  });

  it('`maskable` trzyma znak w kole bezpiecznym 40% boku (żadna maska go nie utnie)', () => {
    for (const [plik, bok] of [
      ['icon-maskable-192.png', 192],
      ['icon-maskable-512.png', 512],
    ] as const) {
      const obraz = zdekodujPng(czytaj('public', 'icons', plik));
      const promien = promienAtramentu(obraz, TLO);
      // 1 px tolerancji na antyalias krawędzi.
      expect(
        promien,
        `${plik}: promień atramentu ${(promien * 100).toFixed(1)}% boku`,
      ).toBeLessThanOrEqual(0.4 + 1 / bok);
      // Znak nie może być przy tym schowany w maczku — ma wypełniać strefę.
      expect(promien, `${plik}: znak za mały`).toBeGreaterThan(0.3);
    }
  });

  it('`monochrome` to biała sylwetka na przezroczystym tle (system sam ją barwi)', () => {
    const obraz = zdekodujPng(czytaj('public', 'icons', 'icon-monochrome-512.png'));
    expect(obraz.typKoloru).toBe(6); // RGBA — tu alfa jest obowiązkowa
    expect([obraz.szerokosc, obraz.wysokosc]).toEqual([512, 512]);
    for (const [x, y] of [
      [0, 0],
      [511, 0],
      [0, 511],
      [511, 511],
    ] as const) {
      expect(obraz.alfa(x, y), `róg ${x},${y}`).toBe(0);
    }
    expect(udzial(obraz, LITERA), 'biała sylwetka').toBeGreaterThan(0.05);
    expect(promienAtramentu(obraz, null), 'strefa bezpieczna').toBeLessThanOrEqual(0.4 + 1 / 512);
  });

  it('`badge-72.png` (sylwetka do paska stanu Androida) zostaje nietknięty', () => {
    const plik = czytaj('public', 'icons', 'badge-72.png');
    // Świadomy pin: badge ma WŁASNY generator (`scripts/generate-badge-72.mjs`)
    // i musi zostać białą sylwetką na przezroczystym tle — gdyby generator ikon
    // nadpisał go ciemnym kaflem, Android pokazałby w pasku stanu plamę.
    expect(createHash('sha256').update(plik).digest('hex')).toBe(
      '9d8773edeaa543d73bffdc8de3d069dba58f5e1635c65b499c60e372e8ef04af',
    );
    const obraz = zdekodujPng(plik);
    expect(obraz.typKoloru).toBe(6);
    expect([obraz.szerokosc, obraz.wysokosc]).toEqual([72, 72]);
    expect(obraz.alfa(0, 0)).toBe(0);
  });

  it('generator ikon w ogóle nie sięga po badge-72.png', () => {
    const kod = czytaj('scripts', 'generate-icons.mjs')
      .toString('utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(kod).not.toContain('badge-72');
  });
});
