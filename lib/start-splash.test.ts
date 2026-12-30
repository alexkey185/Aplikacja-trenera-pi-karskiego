import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik ekranu startowego (/start) — pierwszego, co widzi użytkownik
 * po kliknięciu ikony PWA.
 *
 * Wordmark rysuje komponent `WordmarkTalent` (SVG w HTML), a nie tło CSS
 * pobierane z `public/`. Powód był praktyczny: plik w tle leciał osobnym
 * żądaniem, więc na zimnym cache napis „wskakiwał” po kilkuset ms — dokładnie
 * ten przeskok, który było widać przy starcie.
 *
 * Drugi powód jest typograficzny: napis ma być GRUBY jak w identyfikacji
 * (Inter 900, ciasny tracking), ale nie może być `<text>` z fontu, bo wtedy
 * podmienia się w momencie wczytania `.woff2` (najpierw krój zapasowy, potem
 * skok szerokości). Dlatego krzywe są wypalone w `d`-path przez
 * `scripts/generate-wordmark.mjs`.
 *
 * Test czyta źródła i pilnuje kontraktu:
 *
 *  1. `/start` używa komponentu marki (a nie ikony z biblioteki),
 *  2. krzywe w komponencie to te same litery co w `public/wordmark-bold.svg`
 *     (nikt nie podmieni logo „na oko”),
 *  3. napis nie zależy od fontu ani od sieci (`<text>`, `font-family`, `url(`),
 *  4. kolory biorą się z tokenów, więc oba motywy obsługuje jedna definicja.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const strona = () => czytaj('app', 'start', 'page.tsx');
const komponent = () => czytaj('components', 'WordmarkTalent.tsx');
const plikBrandu = () => czytaj('public', 'wordmark-bold.svg');
const css = () => czytaj('app', 'globals.css');
const sw = () => czytaj('public', 'sw.js');
const manifest = () => czytaj('public', 'manifest.json');
const ikonaTarczy = () => czytaj('public', 'icons', 'icon.svg');

/**
 * Źródło bez komentarzy. Komentarz w komponencie tłumaczy, czego w nim NIE ma
 * („nie `<text>`, nie `currentColor`”), więc asercje muszą patrzeć na kod.
 */
function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/** Ścieżka liter wyciągnięta z komponentu (`SCIEZKA_WORDMARKA = '…'`). */
function sciezkaKomponentu(zrodlo: string): string {
  return zrodlo.match(/SCIEZKA_WORDMARKA\s*=\s*'([^']{200,})'/)?.[1] ?? '';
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

  it('stawia sygnet t. (tę samą ikonę co PWA) nad wordmarkiem, w kafelku z tokenów', () => {
    const zrodlo = strona();

    // Wariant C: ekran główny telefonu → splash → Pulpit to jeden znak.
    expect(zrodlo).toContain("from '@/components/SygnetTalent'");
    expect(zrodlo).toContain('<SygnetTalent');
    expect(zrodlo.indexOf('<SygnetTalent')).toBeLessThan(zrodlo.indexOf('<WordmarkTalent />'));

    // Kafelek sygnetu: białe/granatowe tło z tokenu i ramka `border-line`,
    // żeby biała ikona nie zlewała się z jasnym tłem splashu.
    expect(zrodlo).toContain('border border-line bg-surface-1');
    expect(zrodlo).toContain('rounded-[28px]');

    // Sygnet nie dubluje etykiety wordmarka — jest dekoracją (aria-hidden).
    const sygnet = czytaj('components', 'SygnetTalent.tsx');
    expect(sygnet).toContain('aria-hidden="true"');
    expect(sygnet).toContain('fill="var(--color-fg)"');
    expect(sygnet).toContain('fill="var(--color-ok)"');
    expect(sygnet).not.toContain('currentColor');
  });

  it('komponent daje dostępny obraz i rozmiar mieszczący się w 360 px', () => {
    const zrodlo = komponent();

    expect(zrodlo).toContain('role="img"');
    expect(zrodlo).toMatch(/aria-label="Talent/);

    // Limit szerokości — inaczej na 360 px napis wystaje poza viewport.
    expect(zrodlo).toContain('w-[min(70vw,260px)]');
  });

  it('rysuje te same litery i tę samą kropkę co plik brandingu w public/', () => {
    const zKomponentu = sciezkaKomponentu(komponent());
    expect(zKomponentu.length).toBeGreaterThan(1000);

    const brand = plikBrandu();
    expect(brand.match(/<path d="([^"]{200,})"/)?.[1]).toBe(zKomponentu);

    // Kropka też musi się zgadzać: komponent i plik brandingu mają leżeć
    // na tej samej geometrii (średnica i pozycja względem linii bazowej).
    const kropka = komponent().match(
      /KROPKA_WORDMARKA = \{ cx: ([\d.]+), cy: ([\d.]+), r: ([\d.]+) \}/,
    );
    expect(kropka, 'brak KROPKA_WORDMARKA w komponencie').not.toBeNull();
    expect(brand).toContain(
      `<circle cx="${kropka?.[1]}" cy="${kropka?.[2]}" r="${kropka?.[3]}"`,
    );

    // Proporcje: viewBox komponentu = viewBox pliku brandingu.
    const viewBox = komponent().match(/VIEWBOX_WORDMARKA = '([^']+)'/)?.[1];
    expect(viewBox).toBeTruthy();
    expect(brand).toContain(`viewBox="${viewBox}"`);
  });

  it('nie zależy od fontu ani od żadnego pliku z sieci', () => {
    const zrodlo = komponent();
    const kod = bezKomentarzy(zrodlo);

    // Napis z `<text>` podmieniałby się po wczytaniu `.woff2` — dokładnie ten
    // skok szerokości, który był widać na zimnym starcie telefonu.
    expect(kod).not.toMatch(/<text[\s>]/);
    expect(kod).not.toMatch(/font-family|fontFamily/);
    expect(kod).not.toMatch(/url\(/);
    expect(kod).not.toMatch(/<image[\s>]/);

    // Krzywe są generowane, więc komponent musi wskazywać źródło ich powstania.
    expect(zrodlo).toContain('scripts/generate-wordmark.mjs');
  });

  it('bierze kolory z tokenów, a nie z koloru rodzica', () => {
    const kod = bezKomentarzy(komponent());

    // `currentColor` dziedziczył kolor po kontenerze: przygaszony `color`
    // rodzica robił z logo szary napis na ciemnym tle. `fill` ma być wprost
    // z tokenu, wtedy motyw przełącza go sam.
    expect(kod).toContain('fill="var(--color-fg)"');
    expect(kod).toContain('fill="var(--color-ok)"');
    expect(kod).not.toContain('currentColor');
  });

  it('CSS nie pobiera już wordmarka jako tła', () => {
    const zrodlo = css();

    // Komentarz w globals.css może o klasie wspominać, ale reguły nie ma —
    // napis nie może wrócić do bycia plikiem pobieranym osobnym żądaniem.
    expect(zrodlo).not.toMatch(/\.splash-wordmark\s*\{/);
    expect(zrodlo).not.toMatch(/url\('\/wordmark-on-/);
  });

  it('manifest startuje z /dashboard, ma standardowe ikony sygnetu t. i jasne tło splashu', () => {
    const dane = JSON.parse(manifest()) as {
      start_url?: string;
      background_color?: string;
      theme_color?: string;
      icons?: { src?: string; sizes?: string; type?: string; purpose?: string }[];
    };
    const jasneTlo = css().match(
      /html\.light\s*\{[^}]*--color-surface-0:\s*(#[0-9a-fA-F]{6})/,
    )?.[1];
    const ciemnyKafel = css().match(
      /@theme\s*\{[^}]*--color-surface-1:\s*(#[0-9a-fA-F]{6})/,
    )?.[1];
    const tloSygnetu = ikonaTarczy().match(
      /<rect[^>]*fill="(#[0-9a-fA-F]{6})"/,
    )?.[1];

    expect(dane.start_url).toBe('/dashboard');
    expect(jasneTlo, 'brak --color-surface-0 w html.light').toBeTruthy();
    expect(ciemnyKafel, 'brak --color-surface-1 w @theme').toBeTruthy();
    expect(tloSygnetu, 'brak tła ikony w public/icons/icon.svg').toBe(ciemnyKafel);
    // Tło systemowego splashu Androida zostaje JAŚNE (białe), a sama ikona to
    // ciemny kafel marki. To celowy kontrast: ciemny kwadrat z białą literą `t`
    // czyta się na jasnym splashu mocniej niż jasny kafel, który zlałby się
    // z tłem ekranu startowego.
    expect(dane.background_color?.toLowerCase()).toBe('#ffffff');
    expect(dane.theme_color?.toLowerCase()).toBe(jasneTlo?.toLowerCase());
    expect(tloSygnetu?.toLowerCase()).not.toBe(dane.background_color?.toLowerCase());

    // Standardowe ikony z sygnetem `t.`: `any` dla pulpitu/ekranu startowego
    // i `maskable` dla ekranu głównego.
    expect(dane.icons).toEqual([
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-monochrome-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'monochrome',
      },
    ]);
  });

  it('nie zostawia nieużywanego pliku splashu z samym napisem talent.', () => {
    expect(
      existsSync(join(KORZEN, 'public', 'icons', 'splash-talent-512.png')),
    ).toBe(false);
    expect(manifest()).not.toContain('splash-talent');
  });

  it('nie dodaje apple-touch-startup-image z tarczą dla iOS', () => {
    for (const zrodlo of [czytaj('app', 'layout.tsx'), strona()]) {
      expect(zrodlo).not.toContain('apple-touch-startup-image');
      expect(zrodlo).not.toContain('appleTouchStartupImage');
    }
  });

  it("service worker cache'uje /start, a nie osobne pliki wordmarka", () => {
    const zrodlo = sw();

    // /start jest serwowany cache-first i ma napis w HTML, więc offline nie
    // potrzebuje SVG-ów w pre-cache (były tam tylko jako tło CSS).
    expect(zrodlo).toContain("'/start'");
    expect(zrodlo).not.toContain("'/wordmark-on-dark.svg'");
    expect(zrodlo).not.toContain("'/wordmark-on-light.svg'");
    expect(zrodlo).not.toContain("'/wordmark-bold.svg'");

    // Wersja cache musi być podbita przy każdej zmianie napisu — inaczej
    // telefon z otwartą kartą trzyma stary HTML z lekkim logo.
    expect(zrodlo).toMatch(/CACHE_NAME = 'talent-static-v\d+'/);

    // Shell `/start` ma odświeżać się w tle (stale-while-revalidate): po
    // wdrożeniu stary HTML wskazywałby na chunki, których już nie ma, a
    // przekierowanie na Pulpit siedzi właśnie w tym HTML-u.
    const obslugaStartu = zrodlo.slice(
      zrodlo.indexOf("if (url.pathname === '/start')"),
      zrodlo.indexOf("if (request.mode === 'navigate')"),
    );
    expect(obslugaStartu).toContain('caches.match');
    expect(obslugaStartu).toContain('fetch(request)');
    expect(obslugaStartu).toContain("cache.put('/start'");
  });
});
