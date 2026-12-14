import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy mobilnej oprawy trenera: szkielety ładowania i dolna nawigacja
 * w stylu aplikacji mobilnej (pływający pasek).
 *
 * Wszystko to czysty JSX plus klasy Tailwinda — żaden błąd typów nie zauważy,
 * że ktoś przywrócił logo na cały ekran przy zwykłej zmianie zakładki albo
 * przykleił pasek do krawędzi. Test czyta źródła i pilnuje kontraktu:
 *
 *  1. przejście między trasami pokazuje SZKIELET docelowego ekranu (także na
 *     telefonie) — wordmark `talent.` jest zarezerwowany dla `/start`,
 *  2. szkielet ma dostępny komunikat „Ładowanie…” i pulsuje jak dotąd,
 *  3. dolna nawigacja ma dostępną nazwę i wyróżnioną aktywną pozycję.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const wordmark = () => czytaj('components', 'WordmarkTalent.tsx');
const ladowaniePulpitu = () => czytaj('app', '(app)', 'dashboard', 'loading.tsx');
const ladowanieSekcji = () => czytaj('app', '(app)', 'loading.tsx');
const ladowanieUstawien = () => czytaj('app', '(app)', 'ustawienia', 'loading.tsx');
const nawigacja = () => czytaj('components', 'BottomNav.tsx');
const powitanieMobile = () =>
  czytaj('app', '(app)', 'dashboard', 'mobile', 'PodsumowanieDniaMobile.tsx');
const powitanieDesktop = () =>
  czytaj('app', '(app)', 'dashboard', 'desktop', 'PodsumowanieDniaDesktop.tsx');

describe('ładowanie tras w (app) — szkielet, nie logo', () => {
  it('pulpit zapowiada na telefonie mobilną kartę powitania i listę dni', () => {
    const zrodlo = ladowaniePulpitu();

    // Blok mobilny musi istnieć i być ukryty od `md` (tam wchodzi układ
    // dwukolumnowy), inaczej telefon dostaje siatkę siedmiu kolumn, która
    // przy 360 px wypełnia cały ekran pulsującymi prostokątami.
    expect(zrodlo).toContain('md:hidden');
    expect(zrodlo).toContain('grid-cols-7');
    expect(zrodlo).toContain('animate-pulse');

    // Kształt z prawdziwego widoku mobilnego: karta powitania (border
    // `surface-3/70`) i kwadraty daty w wierszach dni.
    expect(zrodlo).toContain('border-surface-3/70');
    expect(zrodlo).toContain('h-11 w-11');

    // Szkielet jest dekoracją — czytnik ekranu ma dostać jeden komunikat.
    expect(zrodlo).toContain('aria-hidden="true"');
    expect(zrodlo).toContain('role="status"');
  });

  it('fallback całej sekcji (app) też ma szkielet na telefonie', () => {
    const zrodlo = ladowanieSekcji();

    expect(zrodlo).toContain('w-full md:hidden');
    expect(zrodlo).toContain('animate-pulse');
    expect(zrodlo).toContain('role="status"');

    // Układ desktopowy zostaje bez zmian (max-w-2xl, trzy karty).
    expect(zrodlo).toContain('max-w-2xl');
    expect(zrodlo).toContain('hidden w-full max-w-2xl overflow-hidden md:block');
  });

  it('pełnoekranowy wordmark nie wraca do ładowania tras', () => {
    // `LadowanieMarki` stał na `fixed inset-0` przy KAŻDYM wejściu w trasę
    // i czytał się jak restart aplikacji (zgłoszenie: „z kadry na pulpit jest
    // dalej logo aplikacji”). Wordmark ma sens tylko na `/start`.
    expect(existsSync(join(KORZEN, 'components', 'LadowanieMarki.tsx'))).toBe(false);

    for (const zrodlo of [ladowaniePulpitu(), ladowanieSekcji()]) {
      expect(zrodlo).not.toContain('WordmarkTalent');
      expect(zrodlo).not.toContain('fixed inset-0');
    }
  });

  it('wordmark bierze kolory z tokenów, a nie z koloru rodzica', () => {
    const zrodlo = wordmark();
    // Komentarz w komponencie tłumaczy, czego w nim NIE ma (`currentColor`),
    // więc asercje patrzą na kod bez komentarzy.
    const kod = zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

    // `currentColor` przygaszał logo na ciemnym tle, gdy rodzic ustawiał
    // `text-fg-muted` — dlatego kolor liter idzie wprost z tokenu.
    expect(kod).toContain('fill="var(--color-fg)"');
    expect(kod).toContain('fill="var(--color-ok)"');
    expect(kod).not.toContain('currentColor');
  });
});

describe('dolna nawigacja jak w aplikacji mobilnej', () => {
  it('ma dostępną nazwę i oznacza aktywną pozycję', () => {
    const zrodlo = nawigacja();

    expect(zrodlo).toContain('aria-label="Nawigacja (dolna)"');
    expect(zrodlo).toContain("aria-current={active ? 'page' : undefined}");
  });

  it('jest dokowany do dolnej krawędzi ekranu z wyróżnioną aktywną pozycją', () => {
    const zrodlo = nawigacja();

    // Dokowany pasek: pełna szerokość, górna linia i rozmyte tło dochodzące
    // do samej dolnej krawędzi (pod Home Indicatorem). Przyciski siedzą nad
    // safe-area (`--safe-bottom` = env(safe-area-inset-bottom, 0px)).
    expect(zrodlo).toContain(
      'fixed inset-x-0 bottom-0',
    );
    expect(zrodlo).toContain(
      'border-t border-line bg-surface-1/95 pb-[var(--safe-bottom)] backdrop-blur-md md:hidden',
    );

    // Aktywna zakładka: tylko kolor akcentu + poświata wokół samej ikony.
    // Prostokątny klocek tła na całej kolumnie nie może wrócić.
    expect(zrodlo).toContain("active ? 'text-ok' : 'text-fg-muted hover:text-fg active:text-fg'");
    expect(zrodlo).toContain("active ? 'bg-ok/15' : ''");
    expect(zrodlo).not.toContain('bg-green-500/15 text-ok');

    // Pięć pozycji, podpisy w jednej linii i cel dotyku ≥ 48 px.
    expect(zrodlo).toContain('grid-cols-5 items-center px-1.5 py-0.5');
    expect(zrodlo).toContain('min-h-[48px]');
    expect(zrodlo).toContain('<span className="whitespace-nowrap">{item.short}</span>');

    // Pływająca kapsuła i starsze warianty nie mogą wrócić.
    expect(zrodlo).not.toContain('inset-x-3');
    expect(zrodlo).not.toContain('inset-x-2');
    expect(zrodlo).not.toContain('rounded-[22px]');
    expect(zrodlo).not.toContain('bottom-[calc(0.5rem');
    expect(zrodlo).not.toContain('bottom-[calc(0.625rem');
  });

  it('karta użytkownika w pasku bocznym pokazuje rolę w aktywnej drużynie', () => {
    const zrodlo = nawigacja();

    expect(zrodlo).toContain('href="/ustawienia"');
    expect(zrodlo).toContain("if (rola === 'admin') return 'Kierownik'");
    expect(zrodlo).toContain("if (rola === 'trener') return 'Trener'");
    expect(zrodlo).toContain('uzytkownik?: UzytkownikNawigacji | null');
    // Sekcja danych nazywa się „Dane”, nie „Statystyki”.
    expect(zrodlo).toContain("label: 'Dane'");
    expect(zrodlo).toContain("short: 'Dane'");
  });
});

describe('szkielety tras z własnym loading.tsx', () => {
  it('Ustawienia pokazują szkielet, a nie wordmark z fallbacku sekcji', () => {
    const zrodlo = ladowanieUstawien();

    // Ustawienia to formularz, nie start aplikacji: logo na cały ekran
    // czytało się jak ponowne uruchomienie apki.
    expect(zrodlo).not.toContain('LadowanieMarki');
    expect(zrodlo).not.toContain('WordmarkTalent');

    // Kształt strony: nagłówek z logo drużyny + karty (Wygląd, Powiadomienia,
    // Profil) i przycisk wylogowania na końcu.
    expect(zrodlo).toContain('animate-pulse');
    expect(zrodlo).toContain('max-w-4xl');
    expect(zrodlo).toContain('space-y-6');
    expect(zrodlo).toContain('role="status"');
  });
});

describe('powitanie trenera z imieniem', () => {
  it('telefon i desktop korzystają ze wspólnego powitania, nie ze stałej', () => {
    for (const czytajPlik of [powitanieMobile, powitanieDesktop]) {
      const zrodlo = czytajPlik();

      // Jedno źródło prawdy: `powitanieTrenera()` z `lib/dashboard-prezentacja`.
      // Zdanie „Cześć trenerze!” wpisane na sztywno wróciłoby do komponentu
      // przy pierwszej okazji i rozjechało oba widoki.
      expect(zrodlo).toContain('powitanieTrenera(imieTrenera)');
      expect(zrodlo).toContain('imieTrenera?: string | null');
      expect(zrodlo).not.toContain('>Cześć trenerze!<');
    }
  });
});


