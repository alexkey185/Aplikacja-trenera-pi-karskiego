import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik logo klubu i znaku zastępczego `t.` (sygnet marki Talent).
 *
 * Grafika ma wypełniać 100% zaokrąglonego kontenera od krawędzi do krawędzi —
 * bez ramki, obwódki, jasnego tła, paddingu i `object-contain`, które w jasnym
 * motywie rysowały biały/szary kontur wokół kafelka.
 */
const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('LogoDruzyny — full-bleed herb lub sygnet t.', () => {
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

  it('domyślny znak zastępczy (sygnet t.) ma pełny ciemny kafel w 100% viewBox (bez marginesu)', () => {
    const svg = czytaj('public', 'icons', 'icon.svg');

    expect(svg).toMatch(/viewBox="0 0 200 200"/);
    // Ciemny kafel marki od krawędzi do krawędzi — ten sam co ikona na ekranie
    // głównym iOS i Androida (żadnego białego marginesu ani ramki).
    expect(svg).toMatch(/<rect width="200" height="200" fill="#0f172a"\/>/);
    // Litera czysto biała, kropka w żywej zieleni marki — kolory ciemnej
    // palety `@theme` (`--color-fg`, `--color-ok`), a nie jasnego motywu.
    expect(svg).toMatch(/<path d="M[^"]{100,}" fill="#ffffff"\/>/);
    expect(svg).toMatch(/<circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+" fill="#4ade80"\/>/);
    // Zero zaokrąglenia rogów — maski iOS i Androida nakłada system.
    expect(svg).not.toMatch(/\brx=|\bry=/);
  });

  it('wszystkie renderowane miejsca korzystają z pełnego wypełnienia', () => {
    const pageHeaderLogo = bezKomentarzy(czytaj('components', 'PageHeaderLogo.tsx'));
    expect(pageHeaderLogo).toContain('LogoDruzyny');
    expect(pageHeaderLogo).not.toContain('bg-white');
    expect(pageHeaderLogo).not.toContain('object-contain');
    expect(pageHeaderLogo).not.toContain('p-1.5');
    expect(pageHeaderLogo).not.toContain('ring-1');

    // Przełącznik drużyny w `TopBar` nie dubluje herbu: herb stoi w nagłówku
    // strony (`PageHeader`), a drużynę w przycisku i na liście menu znaczy
    // kropka w jej kolorze (`getKolorDruzyny`). Miniaturkowy herb przy 20 px
    // zlewał się w plamę i zabierał szerokość nazwie drużyny.
    const topBar = bezKomentarzy(czytaj('components', 'TopBar.tsx'));
    expect(topBar).not.toContain('LogoDruzyny');
    expect(topBar).not.toContain('<Users');
    expect(topBar).toContain('getKolorDruzyny(');
    expect(topBar).toContain('rounded-full');

    // Desktop nie dubluje herbu przy powitaniu — stoi on już w `PageHeader`
    // nad kartą (`Pulpit`). Herb obok `Cześć, <Imię>` zostaje wyłącznie
    // w widoku mobilnym (< md), gdzie górny nagłówek znika.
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