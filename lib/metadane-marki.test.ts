import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik metadanych marki — tytuł, opis i podglądy linków.
 *
 * WhatsApp, Messenger i przeglądarka czytają te same pola co wyszukiwarki:
 * `<title>`, `description`, `og:*` i `twitter:*`. Wartości muszą być spójne
 * w layoucie Next.js, trasach statycznych, landingu z `public/` (serwowanym
 * przez rewrite `/`), manifeście PWA i awaryjnym fallbacku service workera.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const TYTUL = 'Talent.';
const OPIS = 'Twoja drużyna, Twoje zasady';
const STARE = ['Aplikacja Trenera', 'Zarządzaj drużyną i obecnością'];

describe('metadane marki Talent.', () => {
  it('globalny layout ustawia tytuł i opis w dokumencie, Open Graph i Twitter', () => {
    const zrodlo = czytaj('app', 'layout.tsx');

    expect(zrodlo).toContain(`const TYTUL = '${TYTUL}';`);
    expect(zrodlo).toContain(`const OPIS = '${OPIS}';`);
    expect(zrodlo).toContain('title: TYTUL');
    expect(zrodlo).toContain('description: OPIS');
    expect(zrodlo).toContain('siteName: TYTUL');
    expect(zrodlo).toContain("card: 'summary_large_image'");
    expect(zrodlo).toContain("url: '/twitter-image.png'");

    for (const fraza of STARE) {
      expect(zrodlo).not.toContain(fraza);
    }
  });

  it('obrazy podglądu linków mają 1200×630 i są zgodne z metadanymi layoutu', () => {
    for (const plik of ['opengraph-image.png', 'twitter-image.png']) {
      const dane = readFileSync(join(KORZEN, 'app', plik));

      // PNG z nagłówkiem IHDR: szerokość i wysokość w bajtach 16–23.
      expect(dane.subarray(0, 8).toString('hex'), plik).toBe('89504e470d0a1a0a');
      expect(`${dane.readUInt32BE(16)}x${dane.readUInt32BE(20)}`, plik).toBe('1200x630');
    }

    const zrodlo = czytaj('app', 'layout.tsx');
    expect((zrodlo.match(/width: 1200/g) ?? []).length).toBe(2);
    expect((zrodlo.match(/height: 630/g) ?? []).length).toBe(2);
    expect(zrodlo).not.toContain('height: 600');
    expect(zrodlo).not.toContain('1200×600');
  });

  it('każda trasa z własnym metadata używa nowego tytułu i opisu', () => {
    const trasy = [
      ['app', 'auth', 'layout.tsx'],
      ['app', 'start', 'page.tsx'],
      ['app', 'instalacja', 'page.tsx'],
      ['app', 'offline', 'page.tsx'],
      ['app', 'prywatnosc', 'page.tsx'],
      ['app', 'regulamin', 'page.tsx'],
      ['app', 'zaproszenia', '[token]', 'page.tsx'],
    ] as const;

    for (const trasa of trasy) {
      const zrodlo = czytaj(...trasa);
      expect(zrodlo, trasa.join('/')).toContain(`title: '${TYTUL}'`);
      expect(zrodlo, trasa.join('/')).toContain(`description: '${OPIS}'`);
    }
  });

  it('landing ma nowe metadane w <head> i aktualny nagłówek hero', () => {
    const html = czytaj('public', 'talent-landing-v10-intro.html');
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));

    expect(head).toContain(`<title>${TYTUL}</title>`);
    expect(head).toContain(`<meta name="description" content="${OPIS}">`);
    expect(head).toContain(`<meta property="og:site_name" content="${TYTUL}">`);
    expect(head).toContain(`<meta property="og:title" content="${TYTUL}">`);
    expect(head).toContain(`<meta property="og:description" content="${OPIS}">`);
    expect(head).toContain(`<meta name="twitter:title" content="${TYTUL}">`);
    expect(head).toContain(`<meta name="twitter:description" content="${OPIS}">`);
    expect(head).toContain('<meta property="og:image" content="https://www.talentapp.pl/opengraph-image.png">');
    expect(head).toContain('<meta name="twitter:image" content="https://www.talentapp.pl/twitter-image.png">');

    // Nagłówek hero i końcowe CTA mówią teraz to samo zdanie.
    expect(html).toContain('<h1 id="h1"><span class="ln"><span style="--d:0">Twoja</span> <span style="--d:1">drużyna,</span>');
    expect(html).toContain('<h2 id="h2f">Twoja drużyna, Twoje zasady.</h2>');

    for (const fraza of STARE) {
      expect(head).not.toContain(fraza);
    }
  });

  it('manifest PWA i fallback offline też niosą nową markę', () => {
    const manifest = JSON.parse(czytaj('public', 'manifest.json')) as {
      name?: string;
      short_name?: string;
      description?: string;
    };
    const sw = czytaj('public', 'sw.js');

    expect(manifest.name).toBe(TYTUL);
    expect(manifest.short_name).toBe(TYTUL);
    expect(manifest.description).toBe(OPIS);
    expect(sw).toContain(`<title>${TYTUL}</title>`);
    expect(sw).toContain(`<meta name="description" content="${OPIS}">`);
  });
});
