import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { POWODY_NIEOBECNOSCI } from './deklaracje';

/**
 * Strażnik pulpitu rodzica — uwagi z testów z trenerem:
 *
 *  1. powitanie BEZ imienia: konta rodziców często mają w profilu „tata” czy
 *     „mama” i pulpit witał „Cześć, tata!”, co brzmiało jak pomyłka,
 *  2. powody nieobecności są widoczne tylko przy widocznej nieobecności — po
 *     kliknięciu „Obecny” (przez rodzica albo przez trenera) panel powodów
 *     musi zniknąć razem z powodem,
 *  3. przełączenie „Obecny” ↔ „Nieobecny” to JEDNO kliknięcie: „Nieobecny”
 *     zapisuje status od razu, a powód jest opcjonalny (wcześniej przycisk
 *     tylko rozwijał listę powodów i bez wyboru nic się nie zapisywało).
 *
 * Statyczne czytanie źródeł, bo vitest chodzi bez DOM — jak w
 * `lib/obecnosc-naglowek.test.ts`.
 */

const rodzic = join('app', '(rodzic)', 'rodzic');
const layoutRodzica = readFileSync(join('app', '(rodzic)', 'layout.tsx'), 'utf8');
const pulpit = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const szybka = readFileSync(join(rodzic, 'ObecnoscSzybka.tsx'), 'utf8');
const akcjeRodzica = readFileSync(join(rodzic, 'actions.ts'), 'utf8');
const daneRodzica = readFileSync(join('lib', 'rodzic.ts'), 'utf8');
const nawigacjaRodzica = readFileSync(join('components', 'RodzicBottomNav.tsx'), 'utf8');

describe('pulpit rodzica', () => {
  it('wita po imieniu, a bez imienia w profilu wraca do „Cześć!”', () => {
    // Źródło imienia to te same metadane, których używa formularz profilu.
    expect(pulpit).toContain("import { daneProfilu } from '@/lib/profil';");
    expect(pulpit).toContain('daneProfilu(user?.user_metadata ?? null).imie');
    // Brak imienia (konto „tata”/„mama”) nie może dać „Cześć, !”.
    expect(pulpit).toContain(": 'Cześć!';");
    expect(pulpit).toMatch(/\{\s*powitanie\s*\}/);
  });

  it('powody widoczne tylko przy widocznej nieobecności', () => {
    // Panel powodów jest przywiązany do WŁASNEJ nieobecności rodzica
    // (`zgloszonaNieobecnosc`) ORAZ do widocznego statusu
    // (`widocznaNieobecnosc`), a nie do osobnego stanu „otwarte”. Gdy trener
    // poprawi zgłoszenie na „obecny” (dziecko przyszło), panel i „Wyczyść”
    // znikają razem z powodem — wcześniej zostawał podświetlony powód
    // „Sprawy rodzinne” mimo zielonego „Obecny”.
    expect(szybka).toMatch(/\{widocznaNieobecnosc && \(\s*<div/);
    expect(szybka).toContain("const zgloszonaNieobecnosc = status === 'nieobecny';");
    expect(szybka).toContain(
      "const widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny';",
    );
    // Etykieta powodu z jednego helpera — bez fallbacku „Inne” na nieznaną
    // wartość, bo taki powód nie istnieje (CHECK w bazie).
    expect(szybka).toContain('etykietaPowoduNieobecnosci(biezacy, powod)');
    expect(szybka).not.toContain("POWOD_LABEL[powod]");
    expect(szybka).not.toContain('powodyOtwarte');
  });

  it('przełączenie w obie strony to jedno kliknięcie', () => {
    // „Nieobecny” musi być przyciskiem `submit` z ukrytym statusem — gdy był
    // `type="button"` z rozwijaniem powodów, rodzic musiał klikać dwa razy
    // i wybrać powód, żeby zmienić zdanie z „Obecny” na „Nieobecny”.
    expect(szybka).toMatch(/name="status" value="nieobecny"/);
    expect(szybka).not.toMatch(/type="button"[\s\S]{0,200}setPowodyOtwarte/);
    // Powód zostaje jako OPCJA przy nieobecności.
    expect(szybka).toContain('POWODY_NIEOBECNOSCI.map');
    expect(szybka).toMatch(/name="powod"/);
  });

  it('powód nie jest wymagany przy nieobecności', () => {
    // Wymuszony powód blokował jedno-kliknięciowe przełączenie.
    expect(akcjeRodzica).toContain('powodNieobecnosci(');
    expect(akcjeRodzica).not.toContain("'Wybierz powód nieobecności.'");
  });

  it('karta DZIŚ ma neutralne tło i zieloną ramkę (Styl B)', () => {
    // Pełne zielone wypełnienie karty gryzło się z czerwonym „Nieobecny”
    // i żółtymi pigułkami powodów. Dzisiejszy dzień wyróżnia zielona ramka,
    // pigułka DZIŚ i akcent ikony typu — tło jest takie jak w pozostałych
    // kartach, więc kolory statusów i powodów są czytelne.
    expect(pulpit).toContain("'border-2 border-ok/65 bg-surface-1'");
    expect(pulpit).toContain("'border border-line bg-surface-1'");
    expect(pulpit).not.toContain('bg-green-500/[0.07]');
    expect(pulpit).not.toContain('border-green-500/50');
    expect(pulpit).toContain('border-ok-pill-line bg-ok-pill-bg text-ok-strong');
    expect(pulpit).toContain("dzisiejsze ? 'border-ok/45 bg-ok/10' : stylTypu.ramka");
    expect(pulpit).toContain("dzisiejsze ? 'text-ok' : stylTypu.ikona");
  });

  it('powody tworzą równą siatkę 2×2 z „Wyczyść” w nagłówku (Układ 2)', () => {
    // Nagłówek z etykietą po lewej i cofnięciem deklaracji po prawej,
    // a pod nim wszystkie cztery powody: 2×2 na telefonie, jeden rząd od `md`.
    expect(szybka).toContain('flex items-center justify-between gap-2');
    expect(szybka).toContain('grid grid-cols-2 gap-2 md:grid-cols-4');
    expect(szybka).toContain('min-h-[40px]');
    expect(szybka).toContain('min-h-[32px]');
    expect(szybka).toContain('px-2');
    expect(szybka).toContain('Wyczyść');
    // Kolejność z `POWODY_NIEOBECNOSCI` daje wiersze:
    // Choroba | Wyjazd oraz Sprawy rodzinne | Inne.
    expect(POWODY_NIEOBECNOSCI.map((powodnik) => powodnik.label)).toEqual([
      'Choroba',
      'Wyjazd',
      'Sprawy rodzinne',
      'Inne',
    ]);
  });

  it('komponent szybkiej obecności używa wyłącznie tokenów motywu', () => {
    // Żadnych literałów palety Tailwinda — kolory statusów i powodów
    // pochodzą z tokenów `--color-*` w app/globals.css.
    expect(szybka).not.toMatch(
      /\b(?:bg|border|text|from|to|via)-(?:green|red|yellow|amber|rose|emerald|slate|gray|zinc|neutral|stone)-\d{2,3}/,
    );
    expect(szybka).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('zaznaczone przyciski mają pełny, nasycony kolor, a niewybrane własny tint', () => {
    // Zgłoszenie (grudzień 2026): „przyciski obecny i nieobecny… zrób bardziej
    // żywy kolor”. Zaznaczenie to pełne wypełnienie z pary `-solid` + `on-*`,
    // a niewybrany sąsiad nie jest już szary — nosi delikatny tint akcji.
    expect(szybka).toContain('border-ok-solid bg-ok-solid text-on-ok');
    expect(szybka).toContain('border-danger-solid bg-danger-solid text-on-danger');
    expect(szybka).toContain('hover:bg-ok-solid-hover');
    expect(szybka).toContain('hover:bg-danger-solid-hover');
    expect(szybka).toContain('border-ok/55 bg-ok/15 text-ok-strong');
    expect(szybka).toContain('border-danger/55 bg-danger/15 text-danger-strong');
  });

  it('po wyborze jednej opcji druga jest wyszarzona, klikalna i ma obniżoną przezroczystość', () => {
    // Stan początkowy (brak deklaracji) zostaje kolorowy, ale po wyborze
    // „Obecny” lub „Nieobecny” sąsiad traci kolor akcji: neutralne tło,
    // ramka i tekst z tokenów motywu + delikatne `opacity`.
    expect(szybka).toContain('const WYSZARZONY =');
    expect(szybka).toContain(
      'border-line bg-surface-2 text-fg-muted opacity-60 hover:bg-surface-3 hover:text-fg hover:opacity-100',
    );
    expect(szybka).not.toMatch(
      /WYSZARZONY\s*=\s*[^;]*\b(?:bg-ok|bg-danger|text-ok|text-danger|border-ok|border-danger)/,
    );
    expect(szybka).toContain(
      '${obecny ? WYBRANY_OBECNY : nieobecny ? WYSZARZONY : NEUTRALNY_OBECNY}',
    );
    expect(szybka).toContain(
      '${nieobecny ? WYBRANY_NIEOBECNY : obecny ? WYSZARZONY : NEUTRALNY_NIEOBECNY}',
    );
    // Wyszarzony przycisk musi dać się kliknąć (zmiana zdania) — `disabled`
    // należy wyłącznie do trwającego zapisu (`disabled={ustawianie}`).
    expect(szybka).not.toMatch(/disabled=\{(?:obecny|nieobecny)\}/);
  });

  it('panel pokazuje zawsze 3 najbliższe wydarzenia', () => {
    // Rodzic ma na pulpicie dokładnie 3 najbliższe karty — limit zapytania
    // równa się liczbie kart, żeby nie dociągać deklaracji dla pozycji spoza
    // listy. Karta dziecka zostaje przy swoich 5 najbliższych zajęciach.
    const panel = daneRodzica.slice(
      daneRodzica.indexOf('export const getRodzicPanel'),
      daneRodzica.indexOf('export const getDzieckoSzczegoly'),
    );
    expect(panel).toContain('.limit(3)');
    expect(panel).not.toContain('.limit(5)');

    const kartaDziecka = daneRodzica.slice(
      daneRodzica.indexOf('export const getDzieckoSzczegoly'),
    );
    expect(kartaDziecka).toContain('.limit(5)');
  });

  it('dane panelu pobierają logo_url drużyny dziecka', () => {
    expect(daneRodzica).toContain('druzynaLogoUrl: string | null;');
    expect(daneRodzica).toContain('druzyna:druzyny(id, nazwa, rocznik, kolor, logo_url)');
    expect(daneRodzica).toContain('druzynaLogoUrl: druzyna?.logo_url ?? null,');
  });

  it('herb klubu stoi w górnym wierszu obok wordmarka talent.', () => {
    expect(layoutRodzica).toContain("import Image from 'next/image';");
    expect(layoutRodzica).toContain("import { getDzieciRodzica } from '@/lib/rodzic';");
    expect(layoutRodzica).toContain('const dzieci = await getDzieciRodzica();');
    expect(layoutRodzica).not.toContain('getRodzicPanel');
    expect(layoutRodzica).toContain(
      'const herbKlubu = dzieci.find((dziecko) => dziecko.druzynaLogoUrl) ?? null;',
    );
    expect(layoutRodzica).toContain('mx-auto flex w-full max-w-6xl items-center justify-between gap-3');
    expect(layoutRodzica).toContain('talent<span className="text-ok">.</span>');
    expect(layoutRodzica).toContain('<div className="flex shrink-0 items-center gap-2">');
    expect(layoutRodzica).toMatch(/<Suspense fallback=\{null\}>\s*<PanelTreneraLink \/>/);

    const kafelek =
      /<div className="h-\[60px\] w-\[60px\][^"]*">[\s\S]*?<\/div>/.exec(layoutRodzica)?.[0] ?? '';
    expect(kafelek).toContain('shrink-0 overflow-hidden rounded-2xl');
    expect(kafelek).toContain('block h-full w-full object-cover');
    expect(kafelek).toContain('alt={`Herb klubu ${herbKlubu.druzynaNazwa}`}');
    expect(kafelek).toContain('src="/icons/icon.svg"');
    // Pełne wypełnienie: zero obramowania, obwódki, tła i paddingu.
    expect(kafelek).not.toMatch(/\b(?:border|ring|bg-surface-\d|p-\d|p-\[)/);
  });

  it('Cześć! zajmuje pełną szerokość pod górnym wierszem', () => {
    expect(pulpit).not.toContain("import Image from 'next/image';");
    expect(pulpit).not.toContain('herbyKlubow');
    expect(pulpit).not.toContain('herbKlubu');
    expect(pulpit).not.toContain('flex animate-fadeIn items-start justify-between gap-3');
    expect(pulpit).toContain('mt-3 mb-5 animate-fadeIn sm:mb-6');
    expect(pulpit).toMatch(/\{\s*powitanie\s*\}/);
  });

  it('panel rodzica ma układ 2-kolumnowy od `lg` (dziecko po lewej, wydarzenia po prawej)', () => {
    expect(pulpit).toContain('lg:grid-cols-[340px_minmax(0,1fr)]');
    expect(pulpit).toContain('lg:sticky lg:top-6');
    expect(pulpit).toContain('<div className="min-w-0">');
    // Nazwa drużyny pod wydarzeniem nie dubluje się przy jednej drużynie.
    expect(pulpit).toContain('{wieleDruzyn && (');
  });

  it('górna pigułka nawigacji podświetla aktywną zakładkę', () => {
    const nawigacja = readFileSync(join('components', 'RodzicNawigacjaGorna.tsx'), 'utf8');
    expect(nawigacja).toContain('usePathname');
    expect(nawigacja).toContain("aria-current={aktywny ? 'page' : undefined}");
    expect(nawigacja).toContain('bg-ok-pill-bg text-ok-strong');
    expect(layoutRodzica).toContain('<RodzicNawigacjaGorna />');
    // Nagłówek i treść w jednym kontenerze — równe krawędzie na desktopie.
    expect(layoutRodzica).toContain('mx-auto flex w-full max-w-6xl items-center justify-between gap-3');
    expect(layoutRodzica).toContain('mx-auto w-full max-w-6xl p-4 md:p-6');
  });

  it('kalendarz i layout współdzielą jedno pobranie dzieci (React.cache)', () => {
    expect(daneRodzica).toContain('export const getDzieciRodzica = cache(');
    expect(daneRodzica).toContain('const lista = await getDzieciRodzica();');
    expect(layoutRodzica).toContain('const dzieci = await getDzieciRodzica();');
    expect(layoutRodzica).not.toContain('getRodzicPanel');

    const kalendarz = daneRodzica.slice(daneRodzica.indexOf('export const getRodzicKalendarz'));
    expect(kalendarz).toContain('const dzieci = await getDzieciRodzica();');
    expect(kalendarz).not.toContain('getRodzicPanel');
    // Runda 2: wydarzenia + okresy wolne, runda 3: tylko dla treningIds, równolegle.
    expect(kalendarz).toContain("from('okresy_wolne')");
    expect(kalendarz).toContain('if (idsWydarzen.length > 0)');
    expect(kalendarz).toContain("from('deklaracje_obecnosci')");
    expect(kalendarz).toContain('getWpisyObecnosci(idsWydarzen)');
    expect(kalendarz).toMatch(/Promise\.all\(\[[\s\S]*from\('deklaracje_obecnosci'\)[\s\S]*getWpisyObecnosci\(idsWydarzen\)/);
  });

  it('kalendarz rodzica ma belkę z licznikiem, filtry i panel dnia (Opcja C)', () => {
    const siatka = readFileSync(join('components', 'SiatkaRodzica.tsx'), 'utf8');
    const kalendarz = readFileSync(join(rodzic, 'kalendarz', 'page.tsx'), 'utf8');

    // Belka miesiąca: licznik rozwija podsumowanie 4 kategorii.
    expect(siatka).toContain('aria-expanded={podsumowanieOtwarte}');
    expect(siatka).toContain('aria-label="Podsumowanie miesiąca"');
    expect(siatka).toContain("label: 'Treningi'");
    expect(siatka).toContain("label: 'Mecze'");
    expect(siatka).toContain("label: 'Sparingi'");
    expect(siatka).toContain("label: 'Turnieje'");
    expect(siatka).toContain('tabular-nums');
    expect(siatka).toContain('whitespace-nowrap');

    // Siatka + legenda-filtr (bez „okres wolny”/„święto”) + panel dnia po prawej.
    expect(siatka).toContain('const pokazFiltr = dzieci.length > 1 || druzynyDzieci.length > 1;');
    expect(siatka).toContain('aria-pressed={filtr === null}');
    expect(siatka).toContain('lg:grid-cols-[minmax(0,1fr)_380px]');
    expect(siatka).toContain('lg:sticky lg:top-6');
    expect(kalendarz).not.toContain('okres wolny');
    expect(kalendarz).not.toContain('Przerwy i dni wolne');

    // Ten sam komponent deklaracji co w panelu → zmiana od razu w `/rodzic`.
    expect(siatka).toContain('ObecnoscSzybka');
    expect(siatka).toContain('moznaZglosic');
    // Okres wolny jako JEDEN baner w panelu dnia, nie osobna karta pod siatką.
    expect(siatka).toContain('Przerwa:');
  });

  it('przejście na Kalendarz ma własny szkielet i jawny prefetch RSC', () => {
    expect(existsSync(join(rodzic, 'kalendarz', 'loading.tsx'))).toBe(true);
    expect(nawigacjaRodzica).toContain('prefetch={true}');
    expect(nawigacjaRodzica).toContain('href={item.href}');
  });
});
