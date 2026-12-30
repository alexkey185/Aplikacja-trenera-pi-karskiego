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
  // Selektor musi stać na początku linii — dzięki temu `html.light` nie łapie
  // wzmianki w komentarzu nagłówkowym przed `@theme`.
  const ucieczka = selektor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const trafienie = new RegExp(`(?:^|\\n)\\s*${ucieczka}\\s*\\{`).exec(css);
  if (!trafienie) throw new Error(`Nie znaleziono bloku ${selektor}`);
  const otwarcie = css.indexOf('{', trafienie.index);
  const zamkniecie = css.indexOf('}', otwarcie);
  return css.slice(otwarcie + 1, zamkniecie);
}

function zmienne(zawartosc: string, prefiks: string): Record<string, string> {
  const wynik: Record<string, string> = {};
  const wzor = new RegExp(`(${prefiks}[a-z0-9-]+)\\s*:\\s*([^;]+);`, 'g');
  for (const m of zawartosc.matchAll(wzor)) {
    wynik[m[1]] = m[2].trim();
  }
  return wynik;
}

const tokeny = (zawartosc: string) => zmienne(zawartosc, '--color-');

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
      // Motoryka (`trening_motoryczny`) — akcent musi być czytelny w obu
      // motywach, bo koloruje etykiety, kropki i aktywny segment filtra.
      '--color-motor',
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

  it('tekst na czerwonym przycisku ma kontrast AA w obu motywach', () => {
    // Para `--color-on-danger` / `--color-danger-solid(-hover)` — zaznaczony
    // „Nieobecny” u rodzica. Hover w ciemnym motywie jest CIEMNIEJSZY, bo biały
    // tekst na jaśniejszej czerwieni (np. #ef4444) spadałby poniżej 4,5:1.
    for (const paleta of [ciemne, jasne]) {
      expect(kontrast(paleta, '--color-on-danger', '--color-danger-solid')).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        kontrast(paleta, '--color-on-danger', '--color-danger-solid-hover'),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tekst niewybranych przycisków obecności ma AA na tincie 15% w obu motywach', () => {
    // Niewybrane „Obecny” / „Nieobecny” niosą delikatny tint akcji
    // (`bg-ok/15`, `bg-danger/15`) — tekst `-strong` musi być czytelny także
    // nałożony na ten tint na powierzchni karty.
    for (const paleta of [ciemne, jasne]) {
      for (const [tekst, kolor] of [
        ['--color-ok-strong', '--color-ok'],
        ['--color-danger-strong', '--color-danger'],
      ] as const) {
        const tint = { ...parsuj(paleta[kolor]), a: 0.15 };
        const tlo = naTle(tint, parsuj(paleta['--color-surface-1']));
        const fg = naTle(parsuj(paleta[tekst]), tlo);
        const [jasniejszy, ciemniejszy] = [luminancja(fg), luminancja(tlo)].sort((x, y) => y - x);
        expect(
          (jasniejszy + 0.05) / (ciemniejszy + 0.05),
          `${tekst} na tincie ${kolor} 15%`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('cyfry pigułki frekwencji mają kontrast AA na tintowym tle w obu motywach', () => {
    // Segmenty pigułki to średnio nasycony tint (22% jasny / 28% ciemny),
    // a nie pełny blok koloru. Cyfry muszą mieć AA na tincie nałożonym na
    // powierzchnię karty, a szary segment nie może zniknąć na `surface-2`.
    const zakresy: Record<'ciemne' | 'jasne', [number, number]> = {
      ciemne: [0.25, 0.3],
      jasne: [0.2, 0.25],
    };

    for (const [nazwa, paleta] of [
      ['ciemne', ciemne],
      ['jasne', jasne],
    ] as const) {
      const [min, max] = zakresy[nazwa];
      for (const [tekst, tlo, linia] of [
        ['--color-ok-strong', '--color-ok-pill-bg', '--color-ok-pill-line'],
        ['--color-danger-strong', '--color-danger-pill-bg', '--color-danger-pill-line'],
      ] as const) {
        const tint = parsuj(paleta[tlo]);
        expect(tint.a, `${nazwa}: krycie ${tlo}`).toBeGreaterThanOrEqual(min);
        expect(tint.a, `${nazwa}: krycie ${tlo}`).toBeLessThanOrEqual(max);
        expect(parsuj(paleta[linia]).a, `${nazwa}: krycie ${linia}`).toBeGreaterThanOrEqual(0.3);

        const tloNaKarcie = naTle(tint, parsuj(paleta['--color-surface-1']));
        const cyfry = naTle(parsuj(paleta[tekst]), tloNaKarcie);
        const [jasniejszy, ciemniejszy] = [luminancja(cyfry), luminancja(tloNaKarcie)].sort(
          (x, y) => y - x,
        );
        expect(
          (jasniejszy + 0.05) / (ciemniejszy + 0.05),
          `${nazwa}: ${tekst} na ${tlo}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(kontrast(paleta, '--color-fg-muted', '--color-surface-2')).toBeGreaterThanOrEqual(4.5);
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

describe('szkło 3D pływających FAB-ów (app/globals.css)', () => {
  const szkloCiemne = zmienne(blok(':root'), '--fab-glass-');
  const szkloJasne = zmienne(blok('html.light'), '--fab-glass-');
  const wymagane = [
    '--fab-glass-bg',
    '--fab-glass-bg-hover',
    '--fab-glass-border',
    '--fab-glass-rim-top',
    '--fab-glass-rim-bottom',
    '--fab-glass-dome',
    '--fab-glass-sheen',
    '--fab-glass-depth',
    '--fab-glass-drop',
  ] as const;

  it('obie palety mają komplet zmiennych szkła 3D', () => {
    for (const nazwa of wymagane) {
      expect(szkloCiemne[nazwa], `ciemny: ${nazwa}`).toBeTruthy();
      expect(szkloJasne[nazwa], `jasny: ${nazwa}`).toBeTruthy();
    }
    expect(Object.keys(szkloCiemne).sort()).toEqual(Object.keys(szkloJasne).sort());
  });

  it('tło i obwódka szkła mają zadane krycie w obu motywach', () => {
    expect(szkloCiemne['--fab-glass-bg']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 48%, transparent)',
    );
    expect(szkloJasne['--fab-glass-bg']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 62%, transparent)',
    );
    expect(szkloCiemne['--fab-glass-bg-hover']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 62%, transparent)',
    );
    expect(szkloJasne['--fab-glass-bg-hover']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 78%, transparent)',
    );
    expect(szkloCiemne['--fab-glass-border']).toBe(
      'color-mix(in srgb, var(--color-ok) 42%, transparent)',
    );
    expect(szkloJasne['--fab-glass-border']).toBe(
      'color-mix(in srgb, var(--color-ok) 45%, transparent)',
    );
  });

  it('refleksy, połysk i głębia mają osobne wartości dla obu motywów', () => {
    for (const nazwa of [
      '--fab-glass-rim-top',
      '--fab-glass-rim-bottom',
      '--fab-glass-dome',
      '--fab-glass-sheen',
      '--fab-glass-depth',
      '--fab-glass-drop',
    ] as const) {
      expect(szkloCiemne[nazwa], `ciemny: ${nazwa}`).not.toBe(szkloJasne[nazwa]);
    }
  });

  it('klasy szkła mają refleksy, hover tylko na wskaźniku i fizyczne wciśnięcie', () => {
    expect(css).toMatch(/\.fab-liquid-glass\s*\{[^}]*position:\s*relative/);
    expect(css).toMatch(/\.fab-liquid-glass\s*\{[^}]*border-radius:\s*9999px/);
    expect(css).toMatch(
      /\.fab-liquid-glass\s*\{[^}]*border:\s*1px solid var\(--fab-glass-border\)/,
    );
    expect(css).toMatch(
      /\.fab-liquid-glass\s*\{[^}]*background-color:\s*var\(--fab-glass-bg\)/,
    );
    expect(css).toMatch(
      /\.fab-liquid-glass\s*\{[^}]*backdrop-filter:\s*blur\(8px\) saturate\(150%\)/,
    );
    expect(css).toContain('-webkit-backdrop-filter: blur(8px) saturate(150%)');
    expect(css).toMatch(/\.fab-liquid-glass\s*\{[^}]*box-shadow:[^}]*inset/);
    expect(css).toMatch(/\.fab-liquid-glass-wrap\s*\{[^}]*display:\s*flex/);
    expect(css).toMatch(/\.fab-liquid-glass-wrap\s*\{[^}]*overflow:\s*hidden/);
    expect(css).toContain('.fab-liquid-glass-wrap::before');
    expect(css).toContain('.fab-liquid-glass-wrap::after');
    expect(css).toContain('pointer-events: none');
    expect(css).toContain('@media (hover: hover)');
    expect(css).toMatch(
      /\.fab-liquid-glass:active\s*\{[^}]*transform:\s*translateY\(2px\) scale\(0\.96\)/,
    );
    expect(css).toMatch(/\.fab-liquid-glass:active\s*\{[^}]*box-shadow:[^}]*inset/);
    expect(css).not.toContain('mask-image');
  });
});

describe('szklana kapsuła dolnej nawigacji (app/globals.css)', () => {
  const szkloCiemne = zmienne(blok(':root'), '--nav-glass-');
  const szkloJasne = zmienne(blok('html.light'), '--nav-glass-');
  const wymagane = [
    '--nav-glass-bg',
    '--nav-glass-border',
    '--nav-glass-rim-top',
    '--nav-glass-rim-bottom',
    '--nav-glass-sheen',
    '--nav-glass-drop',
    '--nav-glass-active-bg',
    '--nav-glass-active-border',
    '--nav-glass-active-rim',
    '--nav-glass-fallback-bg',
    '--nav-glass-active-fallback-bg',
  ] as const;

  it('obie palety mają komplet zmiennych szkła nawigacji', () => {
    for (const nazwa of wymagane) {
      expect(szkloCiemne[nazwa], `ciemny: ${nazwa}`).toBeTruthy();
      expect(szkloJasne[nazwa], `jasny: ${nazwa}`).toBeTruthy();
    }
    expect(Object.keys(szkloCiemne).sort()).toEqual(Object.keys(szkloJasne).sort());
  });

  it('krycie tafli mieści się w zakresie z projektu (ciemny 44–52%, jasny 56–64%)', () => {
    expect(szkloCiemne['--nav-glass-bg']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 48%, transparent)',
    );
    expect(szkloJasne['--nav-glass-bg']).toBe(
      'color-mix(in srgb, var(--color-surface-1) 60%, transparent)',
    );
    // Fallback (brak backdrop-filter / prefers-reduced-transparency) — 94–96%.
    expect(parsuj(szkloCiemne['--nav-glass-fallback-bg']).a).toBeGreaterThanOrEqual(0.94);
    expect(parsuj(szkloJasne['--nav-glass-fallback-bg']).a).toBeGreaterThanOrEqual(0.94);
  });

  it('kapsuła ma jedno rozmycie 20 px z saturacją, a aktywna pigułka nie dokłada drugiego', () => {
    expect(css).toMatch(/\.nav-glass-pill\s*\{[^}]*background-color:\s*var\(--nav-glass-bg\)/);
    expect(css).toMatch(
      /\.nav-glass-pill\s*\{[^}]*backdrop-filter:\s*blur\(20px\) saturate\(180%\)/,
    );
    // Przebłysk u góry (`--nav-glass-sheen`) rysuje szklaną taflę nad tłem.
    expect(css).toMatch(
      /\.nav-glass-pill\s*\{[^}]*background-image:\s*linear-gradient\(to bottom, var\(--nav-glass-sheen\), transparent/,
    );
    // Aktywna pigułka jest tonalna — bez własnego `backdrop-filter`.
    const aktywna = blok('.nav-glass-active');
    expect(aktywna).toContain('background-color: var(--nav-glass-active-bg)');
    expect(aktywna).not.toContain('backdrop-filter');
  });

  it('kapsuła i pigułka mają refleksy inset oraz krawędź', () => {
    expect(css).toMatch(/\.nav-glass-pill\s*\{[^}]*border:\s*1px solid var\(--nav-glass-border\)/);
    expect(css).toMatch(/\.nav-glass-pill\s*\{[^}]*box-shadow:[^}]*inset/);
    expect(css).toMatch(
      /\.nav-glass-active\s*\{[^}]*border:\s*1px solid var\(--nav-glass-active-border\)/,
    );
    expect(css).toMatch(/\.nav-glass-active\s*\{[^}]*box-shadow:[^}]*inset/);
  });

  it('dół kapsuły schodzi 12 px w strefę bezpieczną, ale nigdy pod krawędź ekranu', () => {
    // `--nav-bottom` = `max(0px, calc(var(--safe-bottom) - 0.75rem))`:
    // iPhone (34 px) → 22 px od krawędzi, Android/desktop (0 px) → 0 px.
    expect(css).toMatch(
      /--nav-bottom:\s*max\(0px,\s*calc\(var\(--safe-bottom\) - 0\.75rem\)\);/,
    );
  });

  it('ma fallback bez backdrop-filter i przy prefers-reduced-transparency', () => {
    expect(css).toContain('@supports not (backdrop-filter: blur(1px))');
    expect(css).toContain('@media (prefers-reduced-transparency: reduce)');
    expect(css).toContain('background-color: var(--nav-glass-fallback-bg)');
    expect(css).toContain('background-color: var(--nav-glass-active-fallback-bg)');
  });
});
