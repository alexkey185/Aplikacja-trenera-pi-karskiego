import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik pulpitu desktopowego po przebudowie (grudzień 2026).
 *
 * Ustalenia z trenerem:
 *  • siatka 7 dni jest WYŚRODKOWANA na dniu — „DZIŚ” stoi zawsze na środku,
 *    dni po lewej są przygaszone, a strzałki przesuwają okno o tydzień,
 *  • gdy oglądane okno nie jest bieżące, nagłówek daje link „Wróć do dziś”,
 *  • dzisiejsze wydarzenia mają własną kartę „DZISIAJ” (Opcja B), a każdy
 *    wiersz jest w całości linkiem do ekranu obecności (osobny przycisk
 *    „Obecność >” zniknął), „Nadchodzące” startują od jutra (bez dublowania),
 *  • pigułka „Kadra: N zawodników” w karcie powitalnej ma tę samą wysokość
 *    co pigułki drużyny i liczby wydarzeń (bez `min-h-11` z widoku telefonu),
 *  • widok mobilny (`dashboard/mobile/`) zostaje bez zmian.
 *
 * Test czyta źródła, bo vitest chodzi w środowisku `node` bez DOM — tak samo
 * jak `karta-dzis.test.ts` dla widoku telefonu.
 */

const pulpitPage = readFileSync(join('app', '(app)', 'dashboard', 'page.tsx'), 'utf8');
const dashboardClient = readFileSync(
  join('app', '(app)', 'dashboard', 'dashboardClient.tsx'),
  'utf8',
);
const siatka = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'SiatkaTygodnia.tsx'),
  'utf8',
);
const karta = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'KartaDzisiaj.tsx'),
  'utf8',
);
const panelBoczny = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'PanelBocznyDesktop.tsx'),
  'utf8',
);
const podsumowanie = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'PodsumowanieDniaDesktop.tsx'),
  'utf8',
);
const tydzienMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx'),
  'utf8',
);

describe('karta „DZISIAJ” i brak dublowania wydarzeń', () => {
  it('karta renderuje się tylko w dzień z wydarzeniami', () => {
    expect(karta).toMatch(/if \(wydarzenia\.length === 0\) return null/);
    expect(karta).toMatch(/<section/);
    expect(karta).toMatch(/aria-label="Dzisiaj"/);
  });

  it('nagłówek stoi na akcencie, a wnętrze na `surface-1`', () => {
    // Zielony gradient + biały tekst pigułki brałyby `fg`, który na zieleni
    // jasnego motywu ma ~3:1 — dlatego etykiety używają `surface-1`.
    expect(karta).toContain('bg-gradient-to-br from-ok to-ok-strong');
    expect(karta).toContain('text-surface-1');
    expect(karta).toContain('border-ok/50');
    expect(karta).toContain('bg-surface-1');
    expect(karta).toContain('shadow-ok/15');
    expect(karta).toMatch(/formatLiczbeWydarzen\(liczba\)/);
  });

  it('cały wiersz jest linkiem do ekranu obecności, a pigułka frekwencji stoi z prawej', () => {
    expect(karta).toContain('divide-y divide-line');
    expect(karta).toContain('tabular-nums');
    expect(karta).toContain('min-w-0 flex-1');
    expect(karta).toContain('formatTypWydarzenia(trening.typ)');
    expect(karta).toMatch(/<PigulkaFrekwencji podsumowanie=\{pigulki\[trening\.id\]\} \/>/);
    // Wiersz jest linkiem w całości — tak jak karty „Nadchodzących”.
    expect(karta).toContain("linkObecnosci(trening.id, 'pulpit')");
    expect(karta).toMatch(/<Link\s+key=\{trening\.id\}\s+href=\{linkObecnosci\(trening\.id, 'pulpit'\)\}/);
    expect(karta).toContain('hover:bg-surface-2/60');
    expect(karta).toContain('focus-visible:ring-2');
    // ...więc osobny przycisk „Obecność >” nie ma prawa wrócić.
    expect(karta).not.toMatch(/>\s*Obecność\s*</);
    expect(karta).not.toContain('ChevronRight');
    // Dokładnie jeden `<Link` w karcie = zero szans na zagnieżdżone `<a>`.
    expect(karta.match(/<Link/g)).toHaveLength(1);
    // Nazwa drużyny tylko przy kilku drużynach — przy jednej to szum.
    expect(karta).toMatch(/grafikWszystkichDruzyn && trening\.druzyna_nazwa/);
  });

  it('stoi między siatką a dolnymi kartami pulpitu', () => {
    const siatkaIdx = dashboardClient.indexOf('<SiatkaTygodnia');
    const kartaIdx = dashboardClient.indexOf('<KartaDzisiaj');
    const panelIdx = dashboardClient.indexOf('<PanelBocznyDesktop');
    expect(siatkaIdx).toBeGreaterThan(-1);
    expect(kartaIdx).toBeGreaterThan(siatkaIdx);
    expect(panelIdx).toBeGreaterThan(kartaIdx);
    expect(dashboardClient).toMatch(/<KartaDzisiaj[\s\S]*?pigulki=\{pigulki\}/);
  });

  it('„Nadchodzące” startują od jutra, bo dziś jest już w karcie wyżej', () => {
    expect(panelBoczny).toMatch(/const jutroISO = toISO\(addDays\(parseISO\(dzisISO\), 1\)\)/);
    expect(panelBoczny).toMatch(/wybierzNadchodzace\([\s\S]*?jutroISO,/);
  });

  it('widok mobilny zostaje bez zmian', () => {
    // Ta przebudowa dotyczy wyłącznie `dashboard/desktop/` i `page.tsx`.
    expect(tydzienMobile).toMatch(/dniOdDzisiaj\(dniISO, dzisISO\)/);
    expect(tydzienMobile).not.toMatch(/oknoSiedmiuDni|srodekOknaISO/);
  });
});

describe('ruchome okno 7 dni na desktopie', () => {
  it('strona liczy okno wyśrodkowane na dniu, a nie poniedziałek–niedziela', () => {
    // `oknoSiedmiuDni` ma własne testy jednostkowe w `dates.test.ts`; tutaj
    // pilnujemy, że pulpit faktycznie z niego korzysta i że `?w=` przesuwa
    // ŚRODEK okna, a nie początek tygodnia.
    expect(pulpitPage).toContain('oknoSiedmiuDni');
    expect(pulpitPage).toMatch(/let srodekOkna = dzisStr/);
    expect(pulpitPage).toMatch(/srodekOkna = params\.w/);
    expect(pulpitPage).toMatch(/const dniOkna = oknoSiedmiuDni\(srodekOkna\)/);
    expect(pulpitPage).toMatch(/dniISO=\{dniOkna\}/);
    expect(pulpitPage).toMatch(/pierwszyDzienISO=\{odOkna\}/);
    expect(pulpitPage).toMatch(/ostatniDzienISO=\{doOkna\}/);
  });

  it('desktop pobiera dokładnie wyświetlane 7 dni, mobile okno dziś + 4 dni', () => {
    // Zakres RPC wybiera urządzenie: bez tego siatka desktopu pokazywałaby
    // dni bez wydarzeń (zapytanie szło tylko za poniedziałek–niedzielę).
    expect(pulpitPage).toMatch(/widokMobilny = device !== 'desktop'/);
    expect(pulpitPage).toMatch(/const dniMobile = dniPulpituMobilnego\(dzisStr\)/);
    expect(pulpitPage).toMatch(/const odMobilnego = dniMobile\[0\]/);
    expect(pulpitPage).toMatch(/const doMobilnego = dniMobile\[dniMobile\.length - 1\]/);
    expect(pulpitPage).toMatch(/const odWidoku = widokMobilny \? odMobilnego : odOkna/);
    expect(pulpitPage).toMatch(/const doWidoku = widokMobilny \? doMobilnego : doOkna/);
    // Wszystkie okna Pulpitu (widok, „Nadchodzące”, „do sprawdzenia”, miesiąc)
    // jadą JEDNYM wywołaniem RPC o wspólnym zakresie — wcześniej były to cztery
    // osobne wywołania (4 × 210–370 ms w produkcji). Podział na wycinki robi
    // `podzielTreningi` (testy jednostkowe w `lib/pulpit-zapytania.test.ts`).
    expect(pulpitPage).toContain('scalonyZakres(');
    expect(pulpitPage).toMatch(/p_od: zakresRpc\.od/);
    expect(pulpitPage).toMatch(/p_do: zakresRpc\.do/);
    expect(pulpitPage).toContain('podzielTreningi(');
    expect(pulpitPage.match(/rpc\('get_treningi_z_frekwencja'/g)).toHaveLength(1);
    // Oba warianty mobilne (Android i iOS) dostają okno „dziś + 4 dni”,
    // a `device === 'ios'` wybiera właściwy widok.
    expect(pulpitPage).toMatch(/device === 'ios'/);
    expect(pulpitPage).toMatch(/<DashboardAndroid[\s\S]*?dniISO=\{dniMobile\}/);
    expect(pulpitPage).toMatch(/<DashboardIos[\s\S]*?dniISO=\{dniMobile\}/);
  });

  it('siatka przygasza minione dni i akcentuje dzisiejszy kafelek', () => {
    expect(siatka).toMatch(/dataISO < dzisISO/);
    expect(siatka).toMatch(/opacity-75/);
    expect(siatka).toMatch(/aria-current=\{czyDzis \? 'date' : undefined\}/);
    // Akcent wyłącznie na tokenach motywu — te same co karta „DZISIAJ”.
    expect(siatka).toContain('border-ok/60');
    expect(siatka).toContain('ring-ok/20');
    expect(siatka).not.toMatch(/green-\d{3}/);
    expect(siatka).not.toMatch(/blue-\d{3}/);
    // Etykieta DZIŚ na środkowym kafelku.
    expect(siatka).toMatch(/<EtykietaDzis/);
    expect(siatka).toMatch(/Dziś/);
  });

  it('nagłówek pokazuje realny zakres i link „Wróć do dziś” poza bieżącym oknem', () => {
    expect(siatka).toMatch(/formatDataKrotka\(pierwszyDzienISO\)/);
    expect(siatka).toMatch(/formatDataKrotka\(ostatniDzienISO\)/);
    expect(siatka).toMatch(/const oknoBiezace = srodekOknaISO === dzisISO/);
    expect(siatka).toMatch(/href="\/dashboard"/);
    expect(siatka).toMatch(/Wróć do dziś/);
    // Strzałki przeskakują o pełne okno (7 dni) i mają etykiety dla czytnika.
    expect(siatka).toMatch(/href=\{`\/dashboard\?w=\$\{prevOkno\}`\}/);
    expect(siatka).toMatch(/href=\{`\/dashboard\?w=\$\{nextOkno\}`\}/);
    expect(siatka).toMatch(/aria-label="Poprzednie 7 dni"/);
    expect(siatka).toMatch(/aria-label="Następne 7 dni"/);
  });
});

describe('pigułka „Kadra: N zawodników” w karcie powitalnej', () => {
  it('ma ten sam zestaw klas wysokości co pigułka „N wydarzeń dziś”', () => {
    // Trener zgłosił, że link do kadry „wystaje” ponad sąsiadów — nosił
    // `min-h-11` (44 px celu dotyku) skopiowane z widoku telefonu.
    // `(?:[^>]*?)?` przepuszcza atrybuty dopisane między `href` a `className`
    // (dziś `prefetch={false}` — Pulpit nie prefetchuje automatycznie tras).
    const kadra = podsumowanie.match(
      /<Link\s+href="\/kadra"\s+(?:[^>]*?\s)?className="([^"]+)"/,
    );
    expect(kadra).not.toBeNull();
    const klasyKadry = kadra![1].split(/\s+/);

    // Rdzeń obu pigułek: padding, promień, ramka, tło i rozmiar pisma.
    const rdzen =
      'inline-flex items-center gap-1.5 rounded-lg border border-line bg-overlay-1 px-2.5 py-1 text-[11px] font-semibold text-fg-soft';
    expect(podsumowanie).toContain(`${rdzen}">`);
    for (const klasa of rdzen.split(' ')) expect(klasyKadry).toContain(klasa);

    // Wysokość pilnuje treść w jednej linii — bez zawijania pigułka nie
    // urosłaby ponad sąsiadów przy dłuższej liczbie zawodników.
    expect(klasyKadry).toContain('whitespace-nowrap');
    expect(klasyKadry).not.toContain('min-h-11');
    expect(klasyKadry).toContain('hover:bg-overlay-2');
    expect(klasyKadry).toContain('hover:text-fg');
  });

  it('ikony obu pigułek mają ten sam rozmiar i są ukryte przed czytnikiem', () => {
    expect(podsumowanie).toContain('<Users className="h-3.5 w-3.5 text-info" aria-hidden />');
    expect(podsumowanie).toContain('<CalendarDays className="h-3.5 w-3.5 text-ok" aria-hidden />');
    // Link zostaje — treść „Kadra: N zawodników” jest jego nazwą dla czytnika.
    expect(podsumowanie).toMatch(/href="\/kadra"/);
    expect(podsumowanie).toMatch(/Kadra: \{liczbaZawodnikow\}/);
  });
});
