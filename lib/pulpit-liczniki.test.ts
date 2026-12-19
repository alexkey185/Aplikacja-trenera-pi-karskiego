import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik miejsca, w którym pulpit pokazuje frekwencję.
 *
 * Ustalenie z trenerem (grudzień 2026): pigułka przy wydarzeniu pokazuje
 * WSZYSTKO, co wiadomo o frekwencji — odpowiedzi rodziców (`deklaracje_obecnosci`)
 * i wpisy trenera (`obecnosc`) — ale wpis trenera wygrywa z deklaracją.
 * Rodzic zgłasza nieobecność (dziecko na czerwono), dziecko przychodzi na
 * trening i trener odhacza obecność: w pigułce ma być JEDNO zielone, a nie
 * jednocześnie czerwone i zielone.
 *
 * Wcześniej stały obok siebie dwie plakietki: „✓ 9 │ ✗ 2” z listy obecności
 * (po prawej) i pigułka deklaracji z podpisem „deklaracje” (pod opisem). Ten
 * sam zawodnik liczył się dwa razy, liczby się nie zgadzały, a miejsce
 * w wierszu się marnowało.
 *
 * Test czyta źródła, bo komponentów nie da się tu wyrenderować (vitest chodzi
 * w środowisku `node`, bez DOM). Samo scalanie per zawodnik ma testy
 * jednostkowe w `lib/deklaracje.test.ts` — tutaj pilnujemy układu wierszy
 * i tego, skąd strona bierze dane.
 */

const pigulka = readFileSync(join('components', 'dashboard', 'PigulkaFrekwencji.tsx'), 'utf8');
const eventCard = readFileSync(join('components', 'EventCard.tsx'), 'utf8');
const modalDnia = readFileSync(join('components', 'ModalDnia.tsx'), 'utf8');
const panelBoczny = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'PanelBocznyDesktop.tsx'),
  'utf8',
);
const stopkaMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx'),
  'utf8',
);
const tydzienMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx'),
  'utf8',
);
const podsumowanieDnia = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'PodsumowanieDniaMobile.tsx'),
  'utf8',
);
const dashboardMobile = [
  readFileSync(
    join('app', '(app)', 'dashboard', 'mobile', 'DashboardAndroid.tsx'),
    'utf8',
  ),
  readFileSync(
    join('app', '(app)', 'dashboard', 'mobile', 'DashboardIos.tsx'),
    'utf8',
  ),
];
const dashboardClient = readFileSync(
  join('app', '(app)', 'dashboard', 'dashboardClient.tsx'),
  'utf8',
);
const pulpitPage = readFileSync(join('app', '(app)', 'dashboard', 'page.tsx'), 'utf8');
const libDeklaracje = readFileSync(join('lib', 'deklaracje.ts'), 'utf8');
const libDeklaracjeTrener = readFileSync(join('lib', 'deklaracje-trener.ts'), 'utf8');

describe('pigułka frekwencji przy wydarzeniu', () => {
  it('ma trzy stany w kolorach — same liczby, bez ikon', () => {
    // Same liczby: w wierszu mobilnym fajka, krzyzyk i pytajnik plus trzy cyfry
    // nie miescily sie w jednej linii, a kolor niesie te informacje sam.
    // Zielony = obecny, czerwony = nieobecny, szary = jeszcze bez odpowiedzi —
    // te same kolory co na ekranie obecnosci, wylacznie z tokenow motywu.
    expect(pigulka).not.toMatch(/lucide-react/);
    expect(pigulka).not.toContain('✓');
    expect(pigulka).not.toContain('✗');
    expect(pigulka).not.toContain('✕');
    expect(pigulka).not.toContain('symbol=');
    expect(pigulka).toMatch(/bg-ok-pill-bg[^`"]*text-ok-strong/);
    expect(pigulka).toMatch(/bg-danger-pill-bg[^`"]*text-danger-strong/);
    expect(pigulka).toMatch(/bg-surface-2[^`"]*text-fg-muted/);
    expect(pigulka).toContain('border-ok-pill-line');
    expect(pigulka).toContain('border-danger-pill-line');
    expect(pigulka).toContain('rounded-full border font-extrabold');
    expect(pigulka).toContain("h-5 w-5 text-[11px]");
    expect(pigulka).toMatch(/font-extrabold tabular-nums/);
    // Kolor nie jest jedynym nosnikiem znaczenia: `title` kazdego segmentu
    // i `aria-label` calej pigulki mowia to samo slowami.
    expect(pigulka).toContain('title={`Obecni: ${obecni}`}');
    expect(pigulka).toContain('title={`Nieobecni: ${nieobecni}`}');
    expect(pigulka).toContain('title={`Brak odpowiedzi: ${bezOdpowiedzi}`}');
    expect(pigulka).toContain(
      'const opis = `Obecni: ${obecni}, nieobecni: ${nieobecni}, brak odpowiedzi: ${bezOdpowiedzi}`;',
    );
    // Cyfry bez kontekstu nic nie mowia czytnikowi ekranu.
    expect(pigulka).toMatch(/role="img"/);
    expect(pigulka).toContain('aria-label={opis}');
  });

  it('ma trzy rowne kolka o stalej srednicy i dwa rozmiary', () => {
    // 1- i 2-cyfrowe liczby nie moga zmieniac wymiaru kółka — inaczej
    // zielone, czerwone i szare kółko „skacza” miedzy wierszami, a strzalka
    // po prawej nie ma stalego odstepu.
    expect(pigulka).toContain('inline-flex shrink-0 items-center');
    expect(pigulka).toMatch(/const KOLO_BAZA =\s*'[^']*rounded-full[^']*'/);
    expect(pigulka).toContain(
      "sm: { kolo: 'h-[18px] w-[18px] text-[10px]', odstep: 'gap-0.5' }",
    );
    expect(pigulka).toContain("md: { kolo: 'h-5 w-5 text-[11px]', odstep: 'gap-1' }");
    expect(pigulka).toContain("size = 'md'");
    expect(pigulka).toContain('tabular-nums');
    expect(pigulka).toContain('whitespace-nowrap');
  });

  it('jest jednolinijkowa i znika, gdy nie ma żadnych danych', () => {
    // Trzy segmenty w kolumnie piętrzyłyby się jeden pod drugim i puchłaby od
    // nich cała karta. Brak danych to brak pigułki — „0 │ 0 │ 0” sugerowałoby,
    // że frekwencja jest zerowa.
    expect(pigulka).not.toMatch(/flex-col/);
    expect(pigulka).toMatch(/if \(!maFrekwencje\(podsumowanie\)\) return null/);
    expect(pigulka).not.toMatch(/obecni > 0 &&/);
    expect(pigulka).not.toMatch(/bezOdpowiedzi > 0 &&/);
  });

  it('wiersz listy ma JEDNĄ pigułkę — bez drugiej plakietki i bez podpisu', () => {
    expect(panelBoczny).toMatch(/<PigulkaFrekwencji podsumowanie=\{pigulki\[trening\.id\]\} \/>/);
    expect(panelBoczny).not.toMatch(/LicznikiWydarzenia/);
    expect(panelBoczny).not.toMatch(/LicznikDeklaracji/);
    expect(panelBoczny).not.toMatch(/>\s*deklaracje\s*<\/span>/);
    // Mobilny harmonogram używa tej samej pigułki trzech stanów (bez ikon)
    // i nadal dostaje te same scalone dane `pigulki[id]`.
    expect(tydzienMobile).toMatch(
      /<WydarzenieMobile[\s\S]*?podsumowanie=\{pigulki\[trening\.id\]\}/,
    );
    expect(tydzienMobile).not.toMatch(/LicznikDeklaracji/);
    // Karta powitania nie dubluje listy wydarzen ani licznikow.
    expect(podsumowanieDnia).not.toMatch(/LicznikDeklaracji/);
    expect(podsumowanieDnia).not.toMatch(/kalendarz\/\$\{wydarzenie\.id\}/);
  });

  it('kafelek wydarzenia w modalu dnia nie pokazuje liczników', () => {
    expect(eventCard).not.toMatch(/stats/);
    expect(modalDnia).not.toMatch(/stats/);
  });
});

describe('mobilna lista dni', () => {
  it('startuje od dzisiaj i leci kolejnymi dniami', () => {
    // Kolejnosc liczy `dniOdDzisiaj`, a strona przekazuje okno „dziś + 4 dni”
    // (5 dni) — bez wiersza nawigacji tygodnia nad karta „Dziś”.
    expect(tydzienMobile).toMatch(/dniOdDzisiaj\(dniISO, dzisISO\)/);
    expect(tydzienMobile).toMatch(/\{dniReszty\.map\(\(iso\) => \{/);
    expect(tydzienMobile).not.toMatch(/\{dniISO\.map\(/);
    expect(tydzienMobile).not.toMatch(/poniedzialekISO/);
    expect(pulpitPage).toContain('dniPulpituMobilnego(dzisStr)');
  });

  it('karta powitania nie dubluje dzisiejszych wydarzen ani licznikow', () => {
    // Nagłówek to teraz niski wiersz z herbem i powitaniem — bez karty,
    // licznika dnia, pigułki tygodnia i bez listy wydarzeń (te są w karcie
    // „Dziś” w `TydzienMobile`).
    expect(podsumowanieDnia).not.toMatch(/\{(?:dniReszty|dzisiejsze|wydarzenia)\.map/);
    expect(podsumowanieDnia).not.toMatch(/formatLiczbeWydarzen/);
    expect(podsumowanieDnia).not.toContain('dzisiajEvents');
    expect(podsumowanieDnia).not.toContain('liczbaWydarzenWTygodniu');
    expect(podsumowanieDnia).toContain('powitanieTrenera(imieTrenera, false)');
    expect(podsumowanieDnia).not.toContain('Dzisiaj ·');
  });

  it('stopka mobile ma tylko skróty Kadra/Plan i nie renderuje usuniętych sekcji', () => {
    expect(stopkaMobile).not.toContain('Frekwencja ·');
    expect(stopkaMobile).not.toContain('Nadchodzące');
    expect(stopkaMobile).not.toContain('PigulkaFrekwencji');
    expect(stopkaMobile).not.toContain('nadchodzace');
    expect(stopkaMobile).toContain('grid-cols-2');
    expect(stopkaMobile).toContain('Kadra');
    expect(stopkaMobile).toContain('Plan');
    expect(stopkaMobile).toContain('href="/kalendarz"');
    expect(stopkaMobile).not.toContain('Dane');
    expect(stopkaMobile).not.toContain('/statystyki');
    // Warianty mobilne nie liczą już „Nadchodzących” ani nie przekazują
    // usuniętych propsów do stopki.
    for (const zrodlo of dashboardMobile) {
      expect(zrodlo).not.toContain('niedzielaISO');
      expect(zrodlo).not.toContain('frekwencjaMiesiaca');
      expect(zrodlo).not.toContain('wybierzNadchodzace');
      expect(zrodlo).toContain('pb-[8rem]');
      expect(zrodlo).not.toContain('safe-area-inset-bottom');
      expect(zrodlo).toContain('<StopkaMobile />');
    }
  });
});

describe('pulpit scala deklaracje rodziców z wpisami trenera', () => {
  it('każde dziecko liczy się raz — stan z ostatniego zapisu', () => {
    // Oba źródła trzymamy OSOBNO (`trener` / `rodzic`), a dopiero `ostatniZapis`
    // rozstrzyga, który status jest widoczny. Wcześniej deklaracje i wpisy
    // lądowały na jednej mapie, więc kolejność zapisu nie miała znaczenia
    // i zawsze wygrywał trener.
    const startDeklaracji = libDeklaracje.indexOf('for (const wpis of deklaracje)');
    const startObecnosci = libDeklaracje.indexOf('for (const wpis of obecnosci)');
    expect(startDeklaracji).toBeGreaterThan(-1);
    expect(startObecnosci).toBeGreaterThan(startDeklaracji);
    expect(libDeklaracje).toMatch(/wpisyZawodnika\(wpis\.zawodnik_id\)\.rodzic = wpis/);
    expect(libDeklaracje).toMatch(/wpisyZawodnika\(wpis\.zawodnik_id\)\.trener = wpis/);
    expect(libDeklaracje).toMatch(
      /ostatniZapis\(\{ trenera: wpisy\.trener, rodzica: wpisy\.rodzic \}\)/,
    );
    expect(libDeklaracje).toMatch(/stan\.set\(zawodnikId, wynik\.status\)/);
    // Trzy stany liczone z jednej mapy — dlatego nikt nie trafi do dwóch
    // segmentów pigułki.
    expect(libDeklaracje).toMatch(/for \(const status of stan\.values\(\)\)/);
    expect(libDeklaracje).toMatch(/if \(!stan\.has\(id\)\) bezOdpowiedzi \+= 1/);
  });

  it('zapytanie o frekwencję bierze OBIE tabele naraz — z czasem zapisu', () => {
    // Wcześniej pulpit pobierał tylko `deklaracje_obecnosci`, a frekwencję brał
    // z RPC jako dwie osobne liczby — per zawodnik nie dało się ich scalić.
    // `updated_at` jest częścią zapytania, bo bez niego nie ustalimy, kto
    // zapisał ostatni (reguła „ostatni zapis wygrywa”).
    expect(libDeklaracjeTrener).toMatch(/from\('deklaracje_obecnosci'\)/);
    expect(libDeklaracjeTrener).toMatch(/from\('obecnosc'\)/);
    expect(libDeklaracjeTrener).toMatch(/select\('trening_id, zawodnik_id, status, updated_at'\)/);
    expect(libDeklaracjeTrener).toMatch(/Promise\.all/);
  });

  it('strona liczy pigułki z obu źródeł i przekazuje je do widoków', () => {
    expect(pulpitPage).toMatch(/getWpisyFrekwencji/);
    expect(pulpitPage).toMatch(/scalFrekwencje\(\{/);
    expect(pulpitPage).toMatch(/deklaracje: wpisyWydarzen\.deklaracje\[id\]/);
    expect(pulpitPage).toMatch(/obecnosci: wpisyWydarzen\.obecnosci\[id\]/);
    // Szary stan potrzebuje kadry wydarzenia — bez listy id nie da się policzyć,
    // kto nie ma żadnego wpisu.
    expect(pulpitPage).toMatch(/zawodnicyDruzyny\.get\(idDruzyny\)/);
    // Stara mapa liczników z RPC nie może wrócić: dawała drugi, niezależny
    // licznik nieobecnych obok pigułki.
    expect(pulpitPage).not.toMatch(/const stats: Record/);
  });

  it('po rozpoczęciu zajęć deklaracja nie liczy się jako obecność', () => {
    // Deklaracja sprzed treningu nie jest dowodem, że dziecko było.
    expect(pulpitPage).toMatch(/liczycDeklaracje/);
    expect(pulpitPage).toMatch(/isEventStartPassed\(termin\.data, termin\.godzina, teraz\)/);
  });

  it('pigułki docierają do widoków pulpitu (desktop, Android, iOS)', () => {
    expect(dashboardClient).toMatch(/<PanelBocznyDesktop[\s\S]*?pigulki=\{pigulki\}/);
    for (const [wariant, zrodlo] of [
      ['Android', dashboardMobile[0]],
      ['iOS', dashboardMobile[1]],
    ] as const) {
      expect(zrodlo, `wariant ${wariant}`).toMatch(
        /<TydzienMobile[\s\S]*?pigulki=\{pigulki\}/,
      );
    }
    expect(pulpitPage).toMatch(/<DashboardClient[\s\S]*?pigulki=\{pigulki\}/);
    expect(pulpitPage).toMatch(/<DashboardAndroid[\s\S]*?pigulki=\{pigulki\}/);
    expect(pulpitPage).toMatch(/<DashboardIos[\s\S]*?pigulki=\{pigulki\}/);
  });
});

describe('pigułki reagują na zapis — trener i rodzic', () => {
  const akcjeObecnosci = readFileSync(
    join('app', '(app)', 'kalendarz', '[id]', 'obecnosc', 'actions.ts'),
    'utf8',
  );
  const akcjeRodzica = readFileSync(join('app', '(rodzic)', 'rodzic', 'actions.ts'), 'utf8');

  /** Wycinek pliku: od nagłówka funkcji do następnej deklaracji funkcji. */
  function cialoFunkcji(zrodlo: string, nazwa: string): string {
    const start = zrodlo.indexOf(`function ${nazwa}(`);
    expect(start, `brak funkcji ${nazwa}`).toBeGreaterThan(-1);
    const dalej = zrodlo.slice(start + 1);
    const koniec = dalej.search(/\n(?:export )?(?:async )?function /);
    return koniec === -1 ? dalej : dalej.slice(0, koniec);
  }

  it('tap trenera odświeża pulpit, kalendarz, statystyki i panel rodzica', () => {
    // W UI trener odhacza obecność tapnięciem, czyli przez `zapiszJednaObecnosc`.
    // Ta akcja rewalidowała wyłącznie listę obecności, więc pulpit po powrocie
    // pokazywał stare pigułki, dopóki trener nie odświeżył strony ręcznie.
    const odswiezanie = cialoFunkcji(akcjeObecnosci, 'odswiezWidoki');

    for (const trasa of [
      '/kalendarz',
      '/dashboard',
      '/statystyki',
      '/rodzic',
      '/rodzic/kalendarz',
    ]) {
      expect(odswiezanie, `brak revalidatePath('${trasa}')`).toContain(
        `revalidatePath('${trasa}')`,
      );
    }
    // Ekran obecności to trasa dynamiczna — jej rewalidacja musi zostać.
    expect(odswiezanie).toMatch(/revalidatePath\(`\/kalendarz\/\$\{treningId\}\/obecnosc`\)/);
    // Obie akcje (tap i batch) muszą iść przez wspólny helper.
    expect(cialoFunkcji(akcjeObecnosci, 'zapiszJednaObecnosc')).toContain(
      'odswiezWidoki(treningId, zawodnikId)',
    );
    expect(cialoFunkcji(akcjeObecnosci, 'zapiszObecnosc')).toContain('odswiezWidoki(treningId)');
  });

  it('oba kierunki są symetryczne: deklaracja rodzica → pulpit, tap trenera → panel rodzica', () => {
    expect(cialoFunkcji(akcjeRodzica, 'odswiezWidoki')).toContain(
      "revalidatePath('/dashboard')",
    );
    expect(cialoFunkcji(akcjeObecnosci, 'odswiezWidoki')).toContain(
      '/rodzic/dziecko/${zawodnikId}',
    );
  });

  it('tap trenera nie nadpisuje deklaracji rodzica w bazie', () => {
    // Scalenie dzieje się wyłącznie w liczniku (`scalFrekwencje`), a źródła
    // zostają rozdzielone: `obecnosc` (trener) i `deklaracje_obecnosci`
    // (rodzic). Zapis obecności nie może ruszać tabeli deklaracji, bo rodzic
    // straciłby własną odpowiedź, gdyby trener odhaczył inaczej.
    expect(akcjeObecnosci).not.toContain('deklaracje_obecnosci');
    expect(akcjeObecnosci).not.toContain("from('deklaracje");
  });
});
