import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy mobilnej oprawy trenera: ekran ładowania z wordmarkiem
 * i dolna nawigacja w stylu aplikacji mobilnej (pływający pasek).
 *
 * Oba elementy to czysty JSX plus klasy Tailwinda — żaden błąd typów nie
 * zauważy, że ktoś przywrócił pulsujące klocki na cały ekran telefonu albo
 * przykleił pasek do krawędzi z górną linią. Test czyta źródła i pilnuje
 * kontraktu:
 *
 *  1. `LadowanieMarki` rysuje wordmark z CSS (a nie ikonę z biblioteki),
 *  2. telefon pokazuje wordmark, a szkielet zostaje od `md`,
 *  3. dolna nawigacja ma dostępną nazwę i wyróżnioną aktywną pozycję.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const marka = () => czytaj('components', 'LadowanieMarki.tsx');
const wordmark = () => czytaj('components', 'WordmarkTalent.tsx');
const ladowaniePulpitu = () => czytaj('app', '(app)', 'dashboard', 'loading.tsx');
const ladowanieSekcji = () => czytaj('app', '(app)', 'loading.tsx');
const ladowanieUstawien = () => czytaj('app', '(app)', 'ustawienia', 'loading.tsx');
const nawigacja = () => czytaj('components', 'BottomNav.tsx');
const powitanieMobile = () =>
  czytaj('app', '(app)', 'dashboard', 'mobile', 'PodsumowanieDniaMobile.tsx');
const powitanieDesktop = () =>
  czytaj('app', '(app)', 'dashboard', 'desktop', 'PodsumowanieDniaDesktop.tsx');

describe('ekran ładowania z wordmarkiem', () => {
  it('rysuje pogrubiony wordmark marki, a nie ikonę z biblioteki', () => {
    const zrodlo = marka();

    // Wordmark to teraz SVG w HTML (`WordmarkTalent`), a nie tło CSS: tło
    // leciało osobnym żądaniem i napis „wskakiwał” po chwili — to był ten
    // przeskok przy starcie. Tego samego komponentu używa /start.
    expect(zrodlo).toContain("from '@/components/WordmarkTalent'");
    expect(zrodlo).toContain('<WordmarkTalent />');

    // Komunikat dla czytników ekranu — bez niego splash jest „cichy”.
    expect(zrodlo).toContain('role="status"');

    // Placeholder z lucide (ikona w kwadracie) był świadomie odrzucony.
    expect(zrodlo).not.toContain('lucide-react');
  });

  it('stoi pełnoekranowo, więc napis nie przeskakuje względem /start', () => {
    const zrodlo = marka();

    expect(zrodlo).toContain('fixed inset-0');
    expect(zrodlo).toContain('md:hidden');
    // Ten sam odstęp kropek co na /start trzyma je w tej samej odległości.
    expect(zrodlo).toContain('mt-7');
  });

  it('wordmark ma jedną definicję liter i kolory z tokenów', () => {
    const zrodlo = wordmark();

    expect(zrodlo).toContain('fill="currentColor"');
    expect(zrodlo).toContain('var(--color-ok)');
  });

  it('pulpit pokazuje wordmark na telefonie, a szkielet dopiero od md', () => {
    const zrodlo = ladowaniePulpitu();

    expect(zrodlo).toContain('<LadowanieMarki className="md:hidden" />');
    expect(zrodlo).toContain('hidden w-full overflow-hidden md:block');
    // Siatka tygodnia zostaje w szkieletcie (desktop), ale nie może być
    // jedynym widokiem ładowania — na telefonie wypełniała cały ekran.
    expect(zrodlo).toContain('grid-cols-7');
  });

  it('fallback całej sekcji (app) zachowuje się tak samo', () => {
    const zrodlo = ladowanieSekcji();

    expect(zrodlo).toContain('<LadowanieMarki className="md:hidden" />');
    expect(zrodlo).toContain('hidden w-full max-w-2xl overflow-hidden md:block');
  });
});

describe('dolna nawigacja jak w aplikacji mobilnej', () => {
  it('ma dostępną nazwę i oznacza aktywną pozycję', () => {
    const zrodlo = nawigacja();

    expect(zrodlo).toContain('aria-label="Nawigacja (dolna)"');
    expect(zrodlo).toContain("aria-current={active ? 'page' : undefined}");
  });

  it('jest pływającym paskiem z wyróżnioną aktywną pozycją', () => {
    const zrodlo = nawigacja();

    // inset-x-2 + zaokrąglenie + cień = pasek „nad” treścią, jak w apkach.
    expect(zrodlo).toContain('inset-x-2');
    expect(zrodlo).toContain('rounded-[22px]');
    expect(zrodlo).toContain('bg-surface-1/95');

    // Aktywna pozycja ma własne tło, nie tylko kolor tekstu.
    expect(zrodlo).toContain('bg-green-500/15 text-ok');

    // Pięć pozycji i cel dotyku ≥ 54 px — pasek ma być wygodny dla palca.
    expect(zrodlo).toContain('grid-cols-5');
    expect(zrodlo).toContain('min-h-[54px]');

    // Stary wariant przyklejony do krawędzi z górną linią nie może wrócić.
    expect(zrodlo).not.toContain('border-t border-surface-2');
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

