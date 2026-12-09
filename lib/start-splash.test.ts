import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik ekranu startowego (/start) — pierwszego, co widzi użytkownik
 * po kliknięciu ikony PWA.
 *
 * Wordmark rysuje teraz komponent `WordmarkTalent` (SVG w HTML), a nie tło CSS
 * pobierane z `public/`. Powód był praktyczny: plik w tle leciał osobnym
 * żądaniem, więc na zimnym cache napis „wskakiwał” po kilkuset ms — dokładnie
 * ten przeskok, który było widać przy starcie. Taki układ łatwo zepsuć
 * „poprawką” w jednym z miejsc — stronie, komponencie albo pre-cache'u
 * service workera — a żaden błąd kompilacji tego nie złapie. Ten test czyta
 * źródła i pilnuje kontraktu:
 *
 *  1. `/start` i ekran ładowania używają TEGO SAMEGO komponentu,
 *  2. krzywe w komponencie to te same, pogrubione litery co w plikach brandingu
 *     (`public/wordmark-on-*.svg`) — nikt nie podmieni logo „na oko”,
 *  3. kolory biorą się z tokenów (`currentColor`, `--color-ok`), więc oba
 *     motywy obsługuje jedna definicja, bez pliku na motyw,
 *  4. splash nie pobiera już żadnego pliku z sieci — cache'owany `/start`
 *     wystarcza, żeby napis był widoczny także offline.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const strona = () => czytaj('app', 'start', 'page.tsx');
const komponent = () => czytaj('components', 'WordmarkTalent.tsx');
const ladowanie = () => czytaj('components', 'LadowanieMarki.tsx');
const css = () => czytaj('app', 'globals.css');
const sw = () => czytaj('public', 'sw.js');

/** Ścieżka liter wyciągnięta z komponentu (`SCIEZKA_WORDMARKA = '…'`). */
function sciezkaKomponentu(zrodlo: string): string {
  return zrodlo.match(/SCIEZKA_WORDMARKA\s*=\s*\r?\n?\s*'([^']{200,})'/)?.[1] ?? '';
}

/** Ścieżka liter wyciągnięta z pliku SVG (`<path d="…">`). */
function sciezkaSvg(zrodlo: string): string {
  return zrodlo.match(/<path d="([^"]{200,})"/)?.[1] ?? '';
}

describe('ekran startowy /start', () => {
  it('renderuje wordmark komponentem marki, a nie ikoną z biblioteki', () => {
    const zrodlo = strona();

    expect(zrodlo).toContain("from '@/components/WordmarkTalent'");
    expect(zrodlo).toContain('<WordmarkTalent />');

    // Stary splash (tło CSS) i placeholder z lucide (Zap w kwadracie) zostały
    // świadomie usunięte — powrót któregokolwiek oznacza cofnięcie brandingu.
    expect(zrodlo).not.toContain('splash-wordmark');
    expect(zrodlo).not.toContain('lucide-react');
    expect(zrodlo).not.toContain('<Zap');
  });

  it('komponent daje dostępny obraz i rozmiar mieszczący się w 360 px', () => {
    const zrodlo = komponent();

    expect(zrodlo).toContain('role="img"');
    expect(zrodlo).toMatch(/aria-label="Talent/);

    // Proporcja 696:250 i limit szerokości — inaczej na 360 px napis wystaje
    // poza viewport (to samo ograniczenie, które wcześniej stało w CSS).
    expect(zrodlo).toContain("VIEWBOX_WORDMARKA = '0 0 696 250'");
    expect(zrodlo).toContain('w-[min(70vw,260px)]');

    // Kolory z tokenów zamiast dwóch plików (jeden na motyw).
    expect(zrodlo).toContain('fill="currentColor"');
    expect(zrodlo).toContain('var(--color-ok)');
  });

  it('rysuje te same, pogrubione litery, co pliki brandingu w public/', () => {
    const zKomponentu = sciezkaKomponentu(komponent());
    expect(zKomponentu.length).toBeGreaterThan(1000);

    for (const plik of ['wordmark-on-light.svg', 'wordmark-on-dark.svg']) {
      const pelnaSciezka = join(KORZEN, 'public', plik);
      expect(existsSync(pelnaSciezka), plik).toBe(true);

      // Ta sama geometria w obu wariantach (różnią się tylko kolorami), więc
      // komponent może mieć jedną definicję liter na oba motywy.
      expect(sciezkaSvg(readFileSync(pelnaSciezka, 'utf8')), plik).toBe(zKomponentu);
    }
  });

  it('ekran ładowania w (app) używa tego samego wordmarka i stoi pełnoekranowo', () => {
    const zrodlo = ladowanie();

    expect(zrodlo).toContain("from '@/components/WordmarkTalent'");
    expect(zrodlo).toContain('<WordmarkTalent />');

    // `fixed inset-0` trzyma napis dokładnie tam, gdzie stał splash — blok
    // w treści (`min-h-[65vh]`) przeskakiwał w pionie przy przejściu.
    expect(zrodlo).toContain('fixed inset-0');
    expect(zrodlo).not.toContain('min-h-[65vh]');
    expect(zrodlo).toContain('role="status"');
  });

  it('CSS nie pobiera już wordmarka jako tła', () => {
    const zrodlo = css();

    // Komentarz w globals.css może o klasie wspominać, ale reguły nie ma —
    // napis nie może wrócić do bycia plikiem pobieranym osobnym żądaniem.
    expect(zrodlo).not.toMatch(/\.splash-wordmark\s*\{/);
    expect(zrodlo).not.toMatch(/url\('\/wordmark-on-/);
  });

  it('service worker cache\'uje /start, a nie osobne pliki wordmarka', () => {
    const zrodlo = sw();

    // /start jest serwowany cache-first i ma napis w HTML, więc offline nie
    // potrzebuje już dwóch SVG-ów w pre-cache (były tam tylko jako tło CSS).
    expect(zrodlo).toContain("'/start'");
    expect(zrodlo).not.toContain("'/wordmark-on-dark.svg'");
    expect(zrodlo).not.toContain("'/wordmark-on-light.svg'");
  });
});

