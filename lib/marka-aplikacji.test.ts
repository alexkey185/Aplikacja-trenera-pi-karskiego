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
    // (`h-11 w-11`), zielona karta „Dziś”, trzy kółka frekwencji i cztery dni
    // okna „dziś + 4” — nagłówki z kartami oraz dni wolne Wariantu B
    // (nagłówek daty i niski pasek `wolne`).
    expect(zrodlo).toContain('border-ok/30');
    expect(zrodlo).toContain('divide-y divide-line');
    // Szkielet frekwencji to trzy osobne kółka `h-5 w-5` — ten sam kształt co
    // `PigulkaFrekwencji` w rozmiarze `md`, a nie jedna pigułka 3-kolumnowa.
    expect(zrodlo).toContain('h-5 w-5 animate-pulse rounded-full border border-line bg-surface-2/60');
    expect(zrodlo).not.toContain('w-[4.5rem]');
    expect(zrodlo).toContain('Array.from({ length: 4 })');
    expect(zrodlo).toContain('h-9 animate-pulse rounded-xl border border-line bg-surface-2/60');
    expect(zrodlo).not.toContain('h-px flex-1 bg-surface-2/40');
    expect(zrodlo).toContain('h-11 w-11');
    // Pod tygodniem stoją już tylko skróty Kadra / Plan — bez szkieletów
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

  it('obie platformy mają szklaną kapsułę z pigułką aktywnej zakładki', () => {
    for (const [platforma, zrodlo] of [
      ['android', nawigacjeMobilne()[0]],
      ['ios', nawigacjeMobilne()[1]],
    ] as const) {
      // Szklana kapsuła przy dolnej krawędzi: 12 px marginesu bocznego
      // (`inset-x-3`), wycentrowana z limitem `max-w-md`, pełne zaokrąglenie,
      // `p-1.5` (62 px wysokości razem z 48 px celu i 1 px ramki z
      // `.nav-glass-pill`) i dół na wspólnym tokenie `--nav-bottom`
      // (`max(0px, var(--safe-bottom) - 0.75rem)`) — kapsuła schodzi 12 px
      // w głąb strefy bezpiecznej, ale nigdy pod krawędź ekranu.
      expect(zrodlo, `wariant ${platforma}`).toContain(
        'fixed inset-x-3 bottom-[var(--nav-bottom)] z-40 mx-auto max-w-md rounded-full nav-glass-pill p-1.5 md:hidden',
      );
      // Zero starych, literalnych klas szkła w komponencie.
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bg-surface-1/80');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('backdrop-blur-md');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bottom-0 ');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bottom-[calc(0.5rem');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bg-surface-1/85');

      // Aktywna pozycja: tonalna pigułka `.nav-glass-active` obejmuje razem
      // ikonę i podpis (stare kółko wokół samej ikony nie wraca).
      expect(zrodlo, `wariant ${platforma}`).toContain("? 'nav-glass-active text-ok'");
      expect(zrodlo, `wariant ${platforma}`).toContain(
        "'text-fg-muted hover:text-fg active:text-fg'",
      );
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bg-ok/15');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('ring-1 ring-ok/30');
      // Animujemy wyłącznie `transition-colors` (bez `transition-all`).
      expect(zrodlo, `wariant ${platforma}`).not.toContain('transition-all');

      // Pięć pozycji w siatce (cztery linki + przycisk „Więcej”), ikona 18 px,
      // cel dotyku 48 px i tylko jeden `span` z etykietą w każdym linku
      // (ikona siedzi w `div`).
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
      expect(zrodlo, `wariant ${platforma}`).not.toContain('left-0 right-0');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('border-t border-surface-2');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('fixed inset-x-4');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('bottom-[max(');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('rounded-[22px]');
      expect(zrodlo, `wariant ${platforma}`).not.toContain('min-h-[44px]');
    }
  });

  it('dolna nawigacja rodzica jest 1:1 z paskiem trenera', () => {
    const zrodlo = czytaj('components', 'RodzicBottomNav.tsx');

    // Kontener identyczny co do klasy z oba warianty trenera: ta sama szklana
    // kapsuła, margines boczny, dół na `--nav-bottom` i padding (62 px wysokości).
    expect(zrodlo).toContain(
      'fixed inset-x-3 bottom-[var(--nav-bottom)] z-40 mx-auto max-w-md rounded-full nav-glass-pill p-1.5 md:hidden',
    );
    // Trzy zakładki z tym samym celem dotyku (48 px), ikonami 18 px i
    // podpisami 10 px co pięć zakładek trenera.
    expect(zrodlo).toContain('grid-cols-3 items-center gap-0.5');
    expect(zrodlo).toContain('min-h-[48px]');
    expect(zrodlo).toContain('h-[18px] w-[18px]');
    expect(zrodlo).toContain('text-[10px]');
    expect(zrodlo).toContain('touch-manipulation');
    expect(zrodlo).toContain('whitespace-nowrap');
    // Aktywna zakładka: ta sama tonalna pigułka `.nav-glass-active`
    // (ikona + podpis) i ten sam zielony podpis co u trenera.
    expect(zrodlo).toContain("? 'nav-glass-active text-ok'");
    expect(zrodlo).toContain("'text-fg-muted hover:text-fg active:text-fg'");
    expect(zrodlo).toContain('aria-label="Nawigacja rodzica (dolna)"');
    expect(zrodlo).toContain('aria-label={item.label}');
    expect(zrodlo).toContain("aria-current={isActive ? 'page' : undefined}");
    // Stara kapsuła rodzica (10 px od dołu, 54 px cele, 32 px ikona, stary
    // ring wokół samej ikony) nie wraca.
    expect(zrodlo).not.toContain('bottom-[calc(0.625rem');
    expect(zrodlo).not.toContain('min-h-[54px]');
    expect(zrodlo).not.toContain('h-8 w-8');
    expect(zrodlo).not.toContain('h-5 w-5');
    expect(zrodlo).not.toContain('text-[11px]');
    expect(zrodlo).not.toContain('shadow-xl backdrop-blur-md');
    expect(zrodlo).not.toContain('bg-surface-1/90');
    expect(zrodlo).not.toContain('backdrop-blur-xl');
    expect(zrodlo).not.toContain('bg-ok/15');
    expect(zrodlo).not.toContain('ring-1 ring-ok/30');
    expect(zrodlo).not.toContain('transition-all');
  });

  it('wszystkie FAB-y mają wspólny wygląd liquid glass 3D z jednego modułu', () => {
    const wspolny = czytaj('components', 'FabPlus.tsx');

    // Kółko ma wspólną klasę materiału (reszta efektu w app/globals.css),
    // focus ring, a ikona siedzi w wrapie z refleksami i jest w 100% kryjąca.
    for (const fragment of [
      'h-14 w-14',
      'rounded-full',
      'fab-liquid-glass',
      'focus-visible:outline-none',
      'focus-visible:ring-2',
      'focus-visible:ring-ok',
      'fab-liquid-glass-wrap',
      'relative z-10',
      'text-ok',
      'strokeWidth={2.5}',
      'h-6 w-6',
    ]) {
      expect(wspolny, `wspólny FAB: brak ${fragment}`).toContain(fragment);
    }
    expect(wspolny).not.toContain('bg-ok/60');
    expect(wspolny).not.toContain('bg-ok-solid');
    expect(wspolny).not.toContain('bg-surface-1/45');
    expect(wspolny).not.toContain('border-ok/35');
    expect(wspolny).not.toContain('backdrop-blur-md');
    expect(wspolny).not.toContain('ring-1 ring-inset');
    expect(wspolny).not.toContain('opacity-');
    expect(wspolny).not.toContain('mask-image');
    expect(wspolny).toContain('bottom-[calc(4.5rem_+_var(--safe-bottom))] right-5');
    // FAB unosi się razem z szklaną kapsułą nawigacji (safe-area), więc nie
    // nachodzi na nią na iPhonie.
    expect(wspolny).toContain('safe-bottom');
    expect(wspolny).not.toContain('bottom-[calc(0.5rem');

    const faby = [
      ['NewEventFAB', czytaj('components', 'NewEventFAB.tsx')],
      ['NewPlayerFAB', czytaj('components', 'NewPlayerFAB.tsx')],
      ['NewTeamFAB', czytaj('components', 'NewTeamFAB.tsx')],
      ['KalendarzKlient', kalendarz()],
      ['StopkaMobile', czytaj('app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx')],
    ] as const;

    for (const [nazwa, zrodlo] of faby) {
      expect(zrodlo, `${nazwa}: wspólna klasa szkła`).toContain('KLASA_FAB_SZKLO');
      expect(zrodlo, `${nazwa}: wspólna ikona`).toContain('IkonaPlusFab');
      expect(zrodlo, `${nazwa}: aria-label`).toContain('aria-label=');
      expect(zrodlo, `${nazwa}: stary rozmiar FAB`).not.toContain('h-12 w-12');
      expect(zrodlo, `${nazwa}: stare kryjące tło`).not.toContain('bg-ok/60');
      expect(zrodlo, `${nazwa}: stara obwódka`).not.toContain('border-ok/40');
      expect(zrodlo, `${nazwa}: stary ring`).not.toContain('ring-1 ring-inset');
      const linieFaba = zrodlo
        .split('\n')
        .filter(
          (linia) => linia.includes('KLASA_FAB_SZKLO') || linia.includes('IkonaPlusFab'),
        )
        .join('\n');
      expect(linieFaba, `${nazwa}: przygaszanie całego przycisku`).not.toContain(
        'opacity-',
      );
    }
  });

  it('mobilny FAB pulpitu ma 56 px i stoi tuż nad pływającą kapsułą', () => {
    const zrodlo = czytaj('app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx');

    expect(zrodlo).toContain('KLASA_FAB_SZKLO');
    expect(zrodlo).toContain('POZYCJA_FAB_MOBILNA');
    expect(zrodlo).toContain('IkonaPlusFab');
    expect(zrodlo).toContain('aria-label="Dodaj wydarzenie"');
    expect(zrodlo).not.toContain('h-12 w-12');
  });

  it('layout rezerwuje dolne miejsce na pasek i FAB', () => {
    const zrodlo = czytaj('app', '(app)', 'layout.tsx');
    // Padding rośnie razem z bezpiecznym dołem, bo szklana kapsuła stoi na
    // `bottom-[var(--nav-bottom)]` — inaczej ostatnie karty
    // wjeżdżałyby pod pasek na iPhonie.
    expect(zrodlo).toContain('pb-[calc(8.5rem_+_var(--safe-bottom))]');
    expect(zrodlo).toContain('md:pb-8');
    // Mobilny nagłówek Pulpitu (bez górnego paska) ma oddech od krawędzi
    // ekranu i respektuje safe area iPhone'a.
    expect(zrodlo).toContain('pt-[max(1.25rem,var(--safe-top))]');
  });

  it('layout rodzica rezerwuje dolne miejsce na szklaną kapsułę', () => {
    const zrodlo = czytaj('app', '(rodzic)', 'layout.tsx');
    expect(zrodlo).toContain('pb-[calc(5rem_+_var(--safe-bottom))]');
    expect(zrodlo).not.toContain('5.75rem');
    expect(zrodlo).toContain('md:pb-10');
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
  it('manifest startuje z /dashboard, ma jasne tło i standardowe ikony sygnetu t.', () => {
    const dane = JSON.parse(czytaj('public', 'manifest.json')) as {
      start_url?: string;
      background_color?: string;
      icons?: { src?: string; sizes?: string; type?: string; purpose?: string }[];
    };
    const ikony = dane.icons ?? [];

    expect(dane.start_url).toBe('/dashboard');
    expect(dane.background_color?.toLowerCase()).toBe('#ffffff');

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

  it('ikona SVG i komponent SygnetTalent rysują ten sam wektor (wariant C: t.)', () => {
    const svg = czytaj('public', 'icons', 'icon.svg');
    const wektor = czytaj('lib', 'sygnet-talent.ts');
    const sciezka = wektor.match(/SCIEZKA_SYGNETU = '([^']{100,})'/)?.[1] ?? '';
    const kropka = wektor.match(/KROPKA_SYGNETU = \{ cx: ([\d.]+), cy: ([\d.]+), r: ([\d.]+) \}/);

    expect(sciezka.length, 'brak SCIEZKA_SYGNETU w lib/sygnet-talent.ts').toBeGreaterThan(100);
    expect(kropka, 'brak KROPKA_SYGNETU w lib/sygnet-talent.ts').not.toBeNull();
    expect(svg).toContain(`d="${sciezka}"`);
    expect(svg).toContain(
      `cx="${kropka?.[1]}" cy="${kropka?.[2]}" r="${kropka?.[3]}"`,
    );

    // Ciemny kafel marki + czysto biała litera `t` + żywa zielona kropka —
    // kolory ciemnej palety `@theme` (`--color-surface-1`, `--color-fg`,
    // `--color-ok`). Ani tarcza `T.` na `#101728`, ani jasny kafel `#ffffff`
    // z poprzednich wariantów nie wracają: iOS z ciemnym stylem ikon
    // przyciemniał jasne tło i nie odwracał ciemnej litery na biel.
    expect(svg).toContain('<rect width="200" height="200" fill="#0f172a"/>');
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).toContain('fill="#4ade80"');
    expect(svg).not.toContain('#101728');
    expect(svg).not.toContain('fill="#15803d"');
    expect(svg.trim().endsWith('</svg>')).toBe(true);
  });

  it('kolory ikony to ciemna paleta marki z app/globals.css, nie literały z sufitu', () => {
    const ciemne = czytaj('app', 'globals.css').match(/@theme\s*\{([^}]*)\}/)?.[1] ?? '';
    const token = (nazwa: string) =>
      ciemne.match(new RegExp(`${nazwa}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();

    expect(token('--color-surface-1'), 'tło kafla ikony').toBe('#0f172a');
    expect(token('--color-fg'), 'litera t').toBe('#ffffff');
    expect(token('--color-ok'), 'kropka .').toBe('#4ade80');

    const svg = czytaj('public', 'icons', 'icon.svg').toLowerCase();
    for (const nazwa of ['--color-surface-1', '--color-fg', '--color-ok'] as const) {
      expect(svg, `${nazwa} w icon.svg`).toContain(`fill="${token(nazwa)}"`);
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


