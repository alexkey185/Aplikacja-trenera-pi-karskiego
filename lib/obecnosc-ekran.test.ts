import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik ekranu „Obecność” (`/kalendarz/[id]/obecnosc`) po uwagach trenera:
 *
 *  1. przyciski ✓/✗ mają być NEUTRALNE na telefonie i desktopie — jedna baza
 *     wyglądu, delikatne podświetlenie wybranego (bez gradientu, cienia
 *     i `scale`), bo pełny zielony/czerwony kafel czytał się jak osobny,
 *     „ciężki” element obok neutralnego sąsiada,
 *  2. na tym ekranie nie ma wyboru drużyny — drużynę wybiera się na pulpicie,
 *  3. strzałka wstecz wraca tam, skąd przyszliśmy (pulpit → pulpit,
 *     kalendarz → kalendarz), a nie zawsze do kalendarza.
 *
 * Jak `lib/obecnosc-naglowek.test.ts` czyta źródła: vitest chodzi w środowisku
 * `node`, bez DOM, a chodzi o układ klas i adresów, nie o render.
 */

const katalog = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const czytaj = (...sciezka: string[]) => readFileSync(join(...sciezka), 'utf8');

const strona = czytaj(katalog, 'page.tsx');
const wiersz = czytaj(katalog, 'ZawodnikRow.tsx');
/** W komentarzu wolno opisać, co zostało usunięte — w klasach tego nie ma. */
const wierszBezKomentarzy = wiersz.replace(/\/\*[\s\S]*?\*\//g, '');

/** Skróty do listy obecności z pulpitu — wszystkie muszą nieść miejsce powrotu. */
const SKROTY_PULPITU = [
  ['app', '(app)', 'dashboard', 'desktop', 'PanelBocznyDesktop.tsx'],
  ['app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx'],
  ['app', '(app)', 'dashboard', 'mobile', 'WydarzenieMobile.tsx'],
  ['components', 'dashboard', 'ObecnoscDoSprawdzenia.tsx'],
] as const;

describe('ekran „Obecność” — jeden wygląd na telefonie i desktopie', () => {
  it('przyciski obecności mają wspólną, neutralną bazę', () => {
    expect(wiersz).toMatch(/const PRZYCISK =\s*'[^']*w-11 h-11 md:w-10 md:h-10[^']*'/);
    expect(wiersz).toMatch(/const NEUTRALNY =/);
    expect(wiersz).toMatch(/border-line bg-overlay-1 text-fg-muted/);
    // Wybrany = ten sam kształt + delikatne tło 20 % i kolor obramowania.
    expect(wiersz).toMatch(/border-green-500\/60 bg-green-500\/20 text-ok-strong/);
    expect(wiersz).toMatch(/border-red-500\/60 bg-red-500\/20 text-danger-soft/);
    expect(wiersz).toMatch(/\$\{aktywny \? o\.wybrany : NEUTRALNY\}/);
  });

  it('kolor jest tylko na wybranym przycisku — spoczynek jest szary', () => {
    // Ikona bierze kolor z klasy przycisku (`currentColor`). Wcześniej
    // niewybrane przyciski dostawały `text-ok` / `text-danger`, więc 15 wierszy
    // świeciło zielenią i czerwienią i „neutralny” był tylko kształt.
    expect(wiersz).not.toMatch(/aktywny \? '' : o\.color/);
    expect(wiersz).toMatch(/<Icon className="w-5 h-5" strokeWidth=\{2\.5\} \/>/);
    // Kolor statusu pod imieniem zostaje — to informacja, nie przycisk.
    expect(wiersz).toMatch(/opcjaAktywna\?\.color/);
  });

  it('nie wraca do ciężkiego, wypełnionego kafelka', () => {
    // Gradient + cień + powiększenie to był powód zgłoszenia „nieneutralny
    // przycisk” — zaznaczony przycisk udawał inną kontrolkę niż jego sąsiad.
    expect(wierszBezKomentarzy).not.toMatch(/from-green-500 to-green-700/);
    expect(wierszBezKomentarzy).not.toMatch(/from-red-500 to-red-700/);
    expect(wierszBezKomentarzy).not.toMatch(/scale-105/);
    expect(wierszBezKomentarzy).not.toMatch(/shadow-green-900|shadow-red-900/);
  });

  it('zaznaczenie jest widoczne także dla czytnika ekranu', () => {
    expect(wiersz).toMatch(/aria-pressed=\{aktywny\}/);
  });

  it('nie ma przełącznika drużyny — drużynę wybiera się na pulpicie', () => {
    expect(strona).not.toContain("from '@/components/TopBar'");
    expect(strona).not.toContain('<TopBar');
  });

  it('strzałka wstecz prowadzi tam, skąd przyszliśmy', () => {
    expect(strona).toContain("from '@/lib/obecnosc-powrot'");
    expect(strona).toMatch(/powrotZObecnosci\(powrot\)/);
    expect(strona).toMatch(/href=\{gdzieWrocic\.href\}/);
    expect(strona).toMatch(/aria-label=\{gdzieWrocic\.etykieta\}/);
    // Stary, sztywny powrót do kalendarza nie może wrócić.
    expect(strona).not.toMatch(/href="\/kalendarz"/);
  });

  it('skróty z pulpitu i statystyk niosą miejsce powrotu', () => {
    for (const plik of SKROTY_PULPITU) {
      const zrodlo = czytaj(...plik);
      expect(zrodlo, `${plik.join('/')}: brak linkObecnosci`).toContain('linkObecnosci');
      expect(zrodlo, `${plik.join('/')}: brak powrotu na pulpit`).toMatch(
        /linkObecnosci\([^)]*'pulpit'\)/,
      );
    }

    const statystyki = czytaj('app', '(app)', 'statystyki', 'StatystykiClient.tsx');
    expect(statystyki).toMatch(/linkObecnosci\(t\.id, 'statystyki'\)/);
  });
});
