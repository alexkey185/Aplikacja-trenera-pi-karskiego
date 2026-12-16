import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik logo klubu i znaku zastępczego `T.`.
 *
 * Grafika ma wypełniać 100% zaokrąglonego kontenera od krawędzi do krawędzi —
 * bez ramki, obwódki, jasnego tła, paddingu i `object-contain`, które w jasnym
 * motywie rysowały biały/szary kontur wokół kafelka.
 */
const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('LogoDruzyny — full-bleed herb lub tarcza T.', () => {
  it('wspólny komponent używa object-cover i pełnego przycięcia kontenera', () => {
    const zrodlo = bezKomentarzy(czytaj('components', 'LogoDruzyny.tsx'));

    expect(zrodlo).toContain('shrink-0 overflow-hidden');
    expect(zrodlo).toContain('block h-full w-full object-cover');
    expect(zrodlo).toContain('src="/icons/icon.svg"');
    expect(zrodlo).not.toContain('object-contain');
    expect(zrodlo).not.toMatch(/\bp-1(?:\.5)?\b/);
    expect(zrodlo).not.toContain('bg-white');
    expect(zrodlo).not.toContain('border-line');
  });

  it('domyślny znak T. ma ciemne tło w 100% viewBox (bez marginesu)', () => {
    const svg = czytaj('public', 'icons', 'icon.svg');

    expect(svg).toMatch(/viewBox="0 0 200 200"/);
    expect(svg).toMatch(/<rect width="200" height="200" fill="#101728"\/>/);
  });

  it('wszystkie renderowane miejsca korzystają z pełnego wypełnienia', () => {
    const pageHeaderLogo = bezKomentarzy(czytaj('components', 'PageHeaderLogo.tsx'));
    expect(pageHeaderLogo).toContain('LogoDruzyny');
    expect(pageHeaderLogo).not.toContain('bg-white');
    expect(pageHeaderLogo).not.toContain('object-contain');
    expect(pageHeaderLogo).not.toContain('p-1.5');
    expect(pageHeaderLogo).not.toContain('ring-1');

    const topBar = bezKomentarzy(czytaj('components', 'TopBar.tsx'));
    expect(topBar).toContain('LogoDruzyny');
    expect(topBar).not.toContain('<Users');

    // Desktop nie dubluje herbu przy powitaniu — stoi on już w `PageHeader`
    // nad kartą (`Pulpit`) i w `TopBar`. Herb obok `Cześć, <Imię>` zostaje
    // wyłącznie w widoku mobilnym (< md), gdzie górny nagłówek znika.
    const desktop = bezKomentarzy(
      czytaj('app', '(app)', 'dashboard', 'desktop', 'PodsumowanieDniaDesktop.tsx'),
    );
    expect(desktop).not.toContain('LogoDruzyny');

    const druzyny = bezKomentarzy(czytaj('app', '(app)', 'druzyny', 'page.tsx'));
    expect(druzyny).toContain('LogoDruzyny');
    expect(druzyny).not.toContain('object-contain');
    expect(druzyny).not.toMatch(/\bp-1(?:\.5)?\b/);

    const upload = bezKomentarzy(czytaj('components', 'ClubLogoUpload.tsx'));
    expect(upload).toContain('LogoDruzyny');
    expect(upload).not.toContain('object-contain');
    expect(upload).not.toContain('border-dashed');

    const zaproszenie = bezKomentarzy(czytaj('app', 'zaproszenia', '[token]', 'page.tsx'));
    expect(zaproszenie).toContain('LogoDruzyny');

    for (const zrodlo of [
      bezKomentarzy(
        czytaj('app', '(app)', 'dashboard', 'mobile', 'PodsumowanieDniaMobile.tsx'),
      ),
      bezKomentarzy(czytaj('app', '(rodzic)', 'layout.tsx')),
    ]) {
      expect(zrodlo).toContain('block h-full w-full object-cover');
      expect(zrodlo).toContain('overflow-hidden rounded-2xl');
      expect(zrodlo).not.toContain('object-contain');
    }

    // Szkielet nagłówka Kadry nie rysuje ramki wokół przyszłego logo.
    expect(czytaj('app', '(app)', 'kadra', 'loading.tsx')).not.toContain(
      'h-12 w-12 animate-pulse rounded-2xl border border-line',
    );
  });
});