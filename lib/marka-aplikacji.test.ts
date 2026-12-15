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
const czytaj = (...czesci: string[]) =>
  readFileSync(join(KORZEN, ...czesci), 'utf8').replace(/\r\n/g, '\n');

const wordmark = () => czytaj('components', 'WordmarkTalent.tsx');
const ladowaniePulpitu = () => czytaj('app', '(app)', 'dashboard', 'loading.tsx');
const ladowanieSekcji = () => czytaj('app', '(app)', 'loading.tsx');
const ladowanieUstawien = () => czytaj('app', '(app)', 'ustawienia', 'loading.tsx');
const nawigacja = () => czytaj('components', 'BottomNav.tsx');
const daneNawigacji = () => czytaj('components', 'nawigacja', 'dane.ts');
const nawigacjeMobilne = () => [
  czytaj('components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'),
  czytaj('components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'),
];
const kalendarz = () => czytaj('app', '(app)', 'kalendarz', 'KalendarzKlient.tsx');
const drawerOkresow = () =>
  czytaj('app', '(app)', 'kalendarz', 'OkresyWolneDrawer.tsx');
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

    // Kształt z prawdziwego widoku mobilnego: niski wiersz powitania
    // (`h-11 w-11`), zielona karta „Dziś” i wiersze tygodnia z przerywaną ramką.
    expect(zrodlo).toContain('border-ok/30');
    expect(zrodlo).toContain('divide-y divide-line');
    expect(zrodlo).toContain('border-dashed border-line');
    expect(zrodlo).toContain('h-11 w-11');
    // Pod tygodniem stoją już tylko skróty Kadra / Dane — bez szkieletów
    // karty FREKWENCJA i listy NADCHODZĄCE.
    expect(zrodlo).toContain('mt-3 grid grid-cols-2 gap-2');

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
  it('oba warianty (Android i iOS) mają dostępną nazwę i oznaczają aktywną pozycję', () => {
    const [android, ios] = nawigacjeMobilne();

    for (const [platforma, zrodlo] of [['android', android], ['ios', ios]] as const) {
      expect(zrodlo, `wariant ${platforma}`).toContain('aria-label="Nawigacja (dolna)"');
      expect(zrodlo, `wariant ${platforma}`).toContain(`data-platforma="${platforma}"`);
      expect(zrodlo, `wariant ${platforma}`).toContain(
        "aria-current={active ? 'page' : undefined}",
      );
    }
  });

  it('obie platformy mają pływającą kapsułę z poświatą aktywnej ikony', () => {
    for (const [platforma, zrodlo] of [
      ['android', nawigacjeMobilne()[0]],
      ['ios', nawigacjeMobilne()[1]],
    ] as const) {
      // Kapsuła odklejona od krawędzi: 12 px marginesu bocznego (`mx-3`),
      // pełne zaokrąglenie, szkło, ramka i cień, dół 0.5rem + safe area.
      expect(zrodlo, `wariant ${platforma}`).toContain(
        'fixed inset-x-0 bottom-[calc(0.5rem_+_env(safe-area-inset-bottom))] z-40 mx-3 rounded-full border border-line bg-surface-1/80 p-1.5 shadow-xl shadow-shadow/20 backdrop-blur-md md:hidden',
      );
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bg-surface-1/85');

      // Aktywna pozycja: zielona poświata wokół ikony i zielony podpis.
      expect(zrodlo, `wariant ${platforma}`).toContain(
        'bg-ok/15 shadow-[0_0_14px_var(--color-ok-glow)] ring-1 ring-ok/30',
      );
      expect(zrodlo, `wariant ${platforma}`).toContain("? 'text-ok'");
      expect(zrodlo, `wariant ${platforma}`).toContain(
        "'text-fg-muted hover:text-fg active:text-fg'",
      );

      // Pięć pozycji, ikona 18 px, cel dotyku 48 px i tylko jeden `span`
      // z etykietą w każdym linku (ikona siedzi w `div`).
      expect(zrodlo, `wariant ${platforma}`).toContain('grid-cols-5 items-center gap-0.5');
      expect(zrodlo, `wariant ${platforma}`).toContain('min-h-[48px]');
      expect(zrodlo, `wariant ${platforma}`).toContain('h-[18px] w-[18px]');
      expect(zrodlo, `wariant ${platforma}`).toContain(
        '<div\n                  aria-hidden="true"',
      );
      expect(zrodlo, `wariant ${platforma}`).toContain(
        '<span className="whitespace-nowrap">{item.short}</span>',
      );

      // Stary dokowany pasek, wariant z inset-x-4 i wąski margines nie wracają.
      expect(zrodlo, `wariant ${platforma}`).not.toContain('fixed inset-x-0 bottom-0');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('fixed inset-x-4');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bottom-[max(');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('rounded-[22px]');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('min-h-[44px]');
    }
  });

  it('dolna nawigacja rodzica ma to samo półprzezroczyste szkło co trener', () => {
    const zrodlo = czytaj('components', 'RodzicBottomNav.tsx');

    expect(zrodlo).toContain(
      'fixed inset-x-3 bottom-[calc(0.625rem_+_var(--safe-bottom))] z-40 rounded-full border border-line bg-surface-1/80 shadow-xl backdrop-blur-md md:hidden',
    );
    expect(zrodlo).toContain('aria-label="Nawigacja rodzica (dolna)"');
    expect(zrodlo).toContain("aria-current={isActive ? 'page' : undefined}");
    expect(zrodlo).not.toContain('bg-surface-1/90');
    expect(zrodlo).not.toContain('backdrop-blur-xl');
  });

  it('pozostałe zielone FAB-y mają 48 px, ikonę 20 px i 12 px nad paskiem', () => {
    const faby = [
      ['NewEventFAB', czytaj('components', 'NewEventFAB.tsx')],
      ['NewPlayerFAB', czytaj('components', 'NewPlayerFAB.tsx')],
      ['NewTeamFAB', czytaj('components', 'NewTeamFAB.tsx')],
      ['KalendarzKlient', kalendarz()],
    ] as const;

    for (const [nazwa, zrodlo] of faby) {
      expect(zrodlo, `${nazwa}: średnica FAB`).toContain('h-12 w-12');
      expect(zrodlo, `${nazwa}: ikona FAB`).toContain('h-5 w-5');
      expect(zrodlo, `${nazwa}: pozycja nad paskiem`).toContain(
        'bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)]',
      );
      expect(zrodlo, `${nazwa}: stary rozmiar FAB`).not.toContain('h-14 w-14');
      expect(zrodlo, `${nazwa}: stara pozycja FAB`).not.toContain('bottom-[calc(88px');
      expect(zrodlo, `${nazwa}: półprzezroczyste szkło`).toContain('bg-ok/60');
      expect(zrodlo, `${nazwa}: rozmycie tła`).toContain('backdrop-blur-md');
      expect(zrodlo, `${nazwa}: hover FAB`).toContain('hover:bg-ok/80');
      expect(zrodlo, `${nazwa}: active FAB`).toContain('active:bg-ok/90');
      expect(zrodlo, `${nazwa}: obwódka FAB`).toContain('border border-ok/40');
      expect(zrodlo, `${nazwa}: obwódka i cień`).toContain('ring-1 ring-inset ring-fg/20');
      expect(zrodlo, `${nazwa}: ikona 100% krycia`).toContain('opacity-100');
      expect(zrodlo, `${nazwa}: grubość ikony`).toContain('strokeWidth={2.5}');
      expect(zrodlo, `${nazwa}: cień`).toContain('shadow-lg');
      const liniaFaba =
        zrodlo
          .split('\n')
          .find((linia) => linia.includes('rounded-full') && linia.includes('bg-ok/60')) ??
        '';
      expect(liniaFaba, `${nazwa}: kontrast ikony na szkle`).toContain('text-fg');
      expect(liniaFaba, `${nazwa}: stare kryjące tło`).not.toContain('bg-ok-solid');
      expect(liniaFaba, `${nazwa}: stara przezroczystość`).not.toContain('bg-ok/85');
      expect(liniaFaba, `${nazwa}: przygaszanie całego przycisku`).not.toContain('opacity-');
    }
  });

  it('mobilny FAB pulpitu ma 56 px i stoi tuż nad pływającą kapsułą', () => {
    const zrodlo = czytaj('app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx');

    expect(zrodlo).toContain('h-14 w-14');
    expect(zrodlo).toContain('h-6 w-6');
    expect(zrodlo).toContain(
      'bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)]',
    );
    expect(zrodlo).not.toContain('h-12 w-12');
    expect(zrodlo).toContain('bg-ok/60');
    expect(zrodlo).toContain('backdrop-blur-md');
    expect(zrodlo).toContain('hover:bg-ok/80 active:bg-ok/90');
    expect(zrodlo).toContain('border border-ok/40');
    expect(zrodlo).toContain('ring-1 ring-inset ring-fg/20');
    expect(zrodlo).toContain('opacity-100');
    expect(zrodlo).toContain('strokeWidth={2.5}');
    expect(zrodlo).toContain('shadow-lg');
    const liniaFaba =
      zrodlo
        .split('\n')
        .find((linia) => linia.includes('rounded-full') && linia.includes('bg-ok/60')) ??
      '';
    expect(liniaFaba).toContain('text-fg');
    expect(liniaFaba).not.toContain('bg-ok-solid');
    expect(liniaFaba).not.toContain('bg-ok/85');
    expect(liniaFaba).not.toContain('opacity-');
  });

  it('layout rezerwuje dolne miejsce na pasek i FAB', () => {
    const zrodlo = czytaj('app', '(app)', 'layout.tsx');
    expect(zrodlo).toContain('pb-[calc(9rem_+var(--safe-bottom))]');
    // Mobilny nagłówek Pulpitu (bez górnego paska) ma oddech od krawędzi
    // ekranu i respektuje safe area iPhone'a.
    expect(zrodlo).toContain('pt-[max(1.25rem,var(--safe-top))]');
  });

  it('karta użytkownika w pasku bocznym pokazuje rolę w aktywnej drużynie', () => {
    const zrodlo = nawigacja();
    const dane = daneNawigacji();

    expect(zrodlo).toContain('href="/ustawienia"');
    expect(dane).toContain("if (rola === 'admin') return 'Kierownik'");
    expect(dane).toContain("if (rola === 'trener') return 'Trener'");
    expect(zrodlo).toContain('uzytkownik?: UzytkownikNawigacji | null');
    // Sekcja danych nazywa się „Dane”, nie „Statystyki”.
    expect(dane).toContain("label: 'Dane'");
    expect(dane).toContain("short: 'Dane'");
  });
});

describe('kalendarz — okresy wolne bez menu eksportu', () => {
  it('nie ma już akcji „Eksport PDF” ani ukrytego menu „…”', () => {
    const zrodlo = kalendarz();

    expect(zrodlo).not.toContain('Eksport PDF');
    expect(zrodlo).not.toContain('/kalendarz/eksport');
    expect(zrodlo).not.toContain('MoreHorizontal');
    expect(zrodlo).not.toContain('Więcej akcji kalendarza');
  });

  it('otwiera panel okresów wolnych bezpośrednim przyciskiem z licznikiem', () => {
    const zrodlo = kalendarz();

    expect(zrodlo).toContain('onClick={() => setOkresyOtwarte(true)}');
    expect(zrodlo).toContain('aria-haspopup="dialog"');
    expect(zrodlo).toContain('{liczbaPrzerw}');
    expect(zrodlo).toContain('<OkresyWolneDrawer');
  });

  it('drawer jest w portalu nad nawigacją i nie ucina własnej treści', () => {
    const zrodlo = drawerOkresow();

    expect(zrodlo).toContain('createPortal');
    expect(zrodlo).toContain('document.body');
    expect(zrodlo).toContain('z-[100]');
    expect(zrodlo).toContain('role="dialog"');
    expect(zrodlo).toContain('overflow-y-auto');
    expect(zrodlo).toContain('overscroll-contain');
    expect(zrodlo).toContain('useModalBack');
    expect(zrodlo).toContain('useModalA11y');
    expect(zrodlo).toContain('OkresyWolnePanel');
    expect(zrodlo).not.toContain('onMouseDown');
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

describe('ikony PWA marki Talent.', () => {
  it('manifest startuje z /dashboard, ma ciemne tło i standardowe ikony tarczy T.', () => {
    const dane = JSON.parse(czytaj('public', 'manifest.json')) as {
      start_url?: string;
      background_color?: string;
      icons?: { src?: string; sizes?: string; type?: string; purpose?: string }[];
    };
    const ikony = dane.icons ?? [];

    expect(dane.start_url).toBe('/dashboard');
    expect(dane.background_color?.toLowerCase()).toBe('#101728');

    expect(ikony.filter((ikona) => ikona.purpose === 'any').map((ikona) => ikona.src)).toEqual([
      '/icons/icon-192.png',
      '/icons/icon-512.png',
    ]);
    expect(
      ikony.filter((ikona) => ikona.purpose === 'maskable').map((ikona) => ikona.src),
    ).toEqual(['/icons/icon-maskable-192.png', '/icons/icon-maskable-512.png']);

    // Każdy plik z manifestu musi istnieć i mieć wymiary zadeklarowane w `sizes`.
    for (const ikona of ikony) {
      const plik = readFileSync(join(KORZEN, 'public', ikona.src!.replace(/^\//, '')));
      expect(plik.subarray(0, 8).toString('hex'), ikona.src).toBe('89504e470d0a1a0a');
      expect(`${plik.readUInt32BE(16)}x${plik.readUInt32BE(20)}`).toBe(ikona.sizes);
      expect(ikona.type).toBe('image/png');
    }
  });
});

describe('powitanie trenera z imieniem', () => {
  it('telefon i desktop korzystają ze wspólnego powitania, nie ze stałej', () => {
    for (const czytajPlik of [powitanieMobile, powitanieDesktop]) {
      const zrodlo = czytajPlik();

      // Jedno źródło prawdy: `powitanieTrenera()` z `lib/dashboard-prezentacja`.
      // Telefon prosi o wersję bez wykrzyknika, desktop zostaje przy pełnej.
      expect(zrodlo).toContain('powitanieTrenera(imieTrenera');
      expect(zrodlo).toContain('imieTrenera?: string | null');
      expect(zrodlo).not.toContain('>Cześć trenerze!<');
    }
  });
});


