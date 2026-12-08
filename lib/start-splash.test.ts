import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik ekranu startowego (/start) — pierwszego, co widzi użytkownik
 * po kliknięciu ikony PWA.
 *
 * Wordmark nie jest <img>-em, tylko tłem CSS: `.splash-wordmark` podmienia
 * plik zależnie od klasy na <html> (`html.light` → wersja ciemna, brak klasy
 * → wersja jasna). Taki układ łatwo zepsuć „poprawką” w jednym z trzech
 * miejsc — komponencie, CSS albo pre-cache'u service workera — a żaden błąd
 * kompilacji tego nie złapie. Ten test czyta źródła i pilnuje spójności:
 *
 *  1. strona używa klasy i ma dostępną nazwę (role="img" + aria-label),
 *  2. CSS definiuje oba warianty i wskazuje na pliki, które istnieją,
 *  3. sw.js pre-cache'uje oba pliki, więc splash z cache nie jest pusty.
 */

const KORZEN = process.cwd();
const PLIK_STRONY = join(KORZEN, 'app', 'start', 'page.tsx');
const PLIK_CSS = join(KORZEN, 'app', 'globals.css');
const PLIK_SW = join(KORZEN, 'public', 'sw.js');

const strona = () => readFileSync(PLIK_STRONY, 'utf8');
const css = () => readFileSync(PLIK_CSS, 'utf8');
const sw = () => readFileSync(PLIK_SW, 'utf8');

/** Wyciąga zawartość reguły CSS po selektorze; `null`, gdy reguły nie ma. */
function regula(zrodlo: string, selektor: string): string | null {
  const wzor = new RegExp(`${selektor}\\s*\\{([^}]*)\\}`, 'm');
  return wzor.exec(zrodlo)?.[1] ?? null;
}

describe('ekran startowy /start', () => {
  it('renderuje wordmark jako dostępny obraz, a nie ikonę z biblioteki', () => {
    const zrodlo = strona();

    expect(zrodlo).toContain('splash-wordmark');
    expect(zrodlo).toContain('role="img"');
    expect(zrodlo).toMatch(/aria-label="Talent/);

    // Placeholder z lucide (Zap w zielonym kwadracie) został świadomie usunięty
    // — powrót tej ikony oznacza, że ktoś cofnął zmianę brandingu.
    expect(zrodlo).not.toContain('lucide-react');
    expect(zrodlo).not.toContain('<Zap');
  });

  it('CSS podstawia ciemny wordmark domyślnie i jasny w motywie jasnym', () => {
    const zrodlo = css();

    const bazowa = regula(zrodlo, '\\.splash-wordmark');
    expect(bazowa, 'brak reguły .splash-wordmark w app/globals.css').not.toBeNull();
    expect(bazowa).toContain("url('/wordmark-on-dark.svg')");

    const jasna = regula(zrodlo, 'html\\.light\\s+\\.splash-wordmark');
    expect(jasna, 'brak nadpisania html.light .splash-wordmark').not.toBeNull();
    expect(jasna).toContain("url('/wordmark-on-light.svg')");

    // Rozmiar musi być ograniczony szerokością ekranu, inaczej na 360 px
    // wordmark (proporcja 696:250) wystaje poza viewport.
    expect(bazowa).toContain('min(70vw');
  });

  it('każdy plik wordmarku wskazany w CSS istnieje w public/', () => {
    const odwolania = [...css().matchAll(/url\('(\/wordmark-[^']+)'\)/g)].map((m) => m[1]);

    expect(odwolania.length).toBeGreaterThanOrEqual(2);
    for (const sciezka of new Set(odwolania)) {
      expect(existsSync(join(KORZEN, 'public', sciezka.replace(/^\//, ''))), sciezka).toBe(true);
    }
  });

  it('service worker pre-cache\'uje wordmarki razem z /start', () => {
    const zrodlo = sw();

    // /start jest serwowany cache-first, więc bez tych plików pierwszy ekran
    // offline byłby pusty (tło CSS nie miałoby czego pokazać).
    expect(zrodlo).toContain("'/start'");
    expect(zrodlo).toContain("'/wordmark-on-dark.svg'");
    expect(zrodlo).toContain("'/wordmark-on-light.svg'");
  });
});
