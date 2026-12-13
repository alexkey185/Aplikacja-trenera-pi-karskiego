import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik palety motywów.
 *
 * app/globals.css trzyma dwie palety: domyślną (ciemną) w bloku @theme
 * i jasną w bloku html.light. Jeśli ktoś doda token tylko do jednej z nich,
 * w drugim motywie kolor "zniknie" (odziedziczy wartość z drugiej palety)
 * albo będzie nieczytelny. Ten test pilnuje:
 *  1. parytetu nazw tokenów w obu paletach,
 *  2. minimalnego kontrastu tekstu na powierzchni (WCAG AA / AAA).
 */

const css = readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8');

function blok(selektor: string): string {
  const start = css.indexOf(selektor);
  if (start === -1) throw new Error(`Nie znaleziono bloku ${selektor}`);
  const otwarcie = css.indexOf('{', start);
  const zamkniecie = css.indexOf('}', otwarcie);
  return css.slice(otwarcie + 1, zamkniecie);
}

function tokeny(zawartosc: string): Record<string, string> {
  const wynik: Record<string, string> = {};
  for (const m of zawartosc.matchAll(/(--color-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    wynik[m[1]] = m[2].trim();
  }
  return wynik;
}

const ciemne = tokeny(blok('@theme'));
const jasne = tokeny(blok('html.light'));

type Rgb = { r: number; g: number; b: number; a: number };

function parsuj(wartosc: string): Rgb {
  const hex = wartosc.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgba = wartosc.match(/rgba?\(([^)]+)\)/);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1].split(',').map((s) => s.trim());
    return { r: +r, g: +g, b: +b, a: +a };
  }
  throw new Error(`Nie umiem sparsować koloru: ${wartosc}`);
}

/** Nakłada kolor z kanałem alfa na nieprzezroczyste tło. */
function naTle(kolor: Rgb, tlo: Rgb): Rgb {
  return {
    r: kolor.r * kolor.a + tlo.r * (1 - kolor.a),
    g: kolor.g * kolor.a + tlo.g * (1 - kolor.a),
    b: kolor.b * kolor.a + tlo.b * (1 - kolor.a),
    a: 1,
  };
}

/** Względna luminancja wg WCAG 2.1. */
function luminancja({ r, g, b }: Rgb): number {
  const kanal = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
}

function kontrast(paleta: Record<string, string>, tekst: string, tlo: string): number {
  const t = parsuj(paleta[tlo]);
  const fg = naTle(parsuj(paleta[tekst]), t);
  const [jasniejszy, ciemniejszy] = [luminancja(fg), luminancja(t)].sort((x, y) => y - x);
  return (jasniejszy + 0.05) / (ciemniejszy + 0.05);
}

describe('paleta motywów (app/globals.css)', () => {
  it('każdy token z @theme ma odpowiednik w html.light', () => {
    const bezJasnego = Object.keys(ciemne).filter((t) => !(t in jasne));
    expect(bezJasnego).toEqual([]);
  });

  it('html.light nie definiuje tokenów spoza @theme', () => {
    const nadmiarowe = Object.keys(jasne).filter((t) => !(t in ciemne));
    expect(nadmiarowe).toEqual([]);
  });

  it('deklaruje color-scheme dla obu motywów', () => {
    expect(css).toMatch(/html\s*{[^}]*color-scheme:\s*dark/);
    expect(css).toMatch(/html\.light\s*{[^}]*color-scheme:\s*light/);
  });

  it('tekst główny ma kontrast AAA (>= 7) na powierzchni', () => {
    expect(kontrast(ciemne, '--color-fg', '--color-surface-0')).toBeGreaterThanOrEqual(7);
    expect(kontrast(jasne, '--color-fg', '--color-surface-1')).toBeGreaterThanOrEqual(7);
  });

  it('tekst przygaszony ma kontrast AA (>= 4.5) na powierzchni', () => {
    expect(kontrast(ciemne, '--color-fg-muted', '--color-surface-0')).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(jasne, '--color-fg-muted', '--color-surface-1')).toBeGreaterThanOrEqual(4.5);
  });

  it('kolory semantyczne są czytelne na powierzchni w obu motywach', () => {
    const semantyczne = [
      '--color-ok',
      '--color-danger',
      '--color-warn',
      '--color-info',
    ] as const;

    for (const token of semantyczne) {
      expect(kontrast(ciemne, token, '--color-surface-0')).toBeGreaterThanOrEqual(4.5);
      expect(kontrast(jasne, token, '--color-surface-1')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tekst na zielonym przycisku głównym ma kontrast AA w obu motywach', () => {
    // Para `--color-on-ok` / `--color-ok-solid(-hover)` to jedyne miejsce,
    // gdzie tekst leży na wypełnieniu marki. Wcześniej stał tam `text-fg`
    // (biel) na jasnej zieleni — w jasnym motywie dawało to ~2.2:1.
    for (const paleta of [ciemne, jasne]) {
      expect(kontrast(paleta, '--color-on-ok', '--color-ok-solid')).toBeGreaterThanOrEqual(4.5);
      expect(kontrast(paleta, '--color-on-ok', '--color-ok-solid-hover')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('pierścień fokusu ma kontrast >= 3 na obu powierzchniach (WCAG 2.4.11)', () => {
    for (const paleta of [ciemne, jasne]) {
      for (const powierzchnia of ['--color-surface-0', '--color-surface-1'] as const) {
        expect(kontrast(paleta, '--color-focus', powierzchnia)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('globalne reguły dostępności są zdefiniowane', () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*2px solid var\(--color-focus\)/);
    expect(css).toMatch(/::selection\s*{[^}]*background-color:\s*var\(--color-focus\)/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it('tło aplikacji w jasnym motywie używa tokenów, nie hexów', () => {
    const tlo = blok('html.light .app-bg-desktop');
    expect(tlo).not.toMatch(/#[0-9a-f]{3,8}/i);
    expect(tlo).toMatch(/var\(--color-surface-3\)/);
  });
});
