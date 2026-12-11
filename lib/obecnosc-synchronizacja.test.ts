import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik SYNCHRONIZACJI obecności trener ↔ rodzic (zgłoszenie trenera,
 * grudzień 2026).
 *
 * Model jest jeden i prosty: rodzic zgłasza „obecny” albo „nieobecny”,
 * a trener zawsze może to skorygować na liście obecności. Nie ma osobnej
 * „deklaracji do rozpatrzenia”, nie ma plakietek „od rodzica”/„od trenera”
 * i nie ma kasowania zgłoszeń — wiersz pokazuje ostatni zapis i dwa
 * przyciski.
 *
 * Co zostało po zgłoszeniu:
 *  • lista jest naprawdę prosta (nazwisko, status z powodem zgłoszenia,
 *    ✓/✗, bez plakietek „od rodzica” i bez dodatkowych przycisków),
 *  • obie strony widzą zmiany bez przeładowania (`AutoOdswiez`: automat co
 *    20 s plus przycisk „Odśwież”), a formularz trenera przelicza wiersze,
 *    gdy z serwera przyjdą nowsze dane.
 *
 * Test czyta źródła — jak `lib/obecnosc-odhaczanie.test.ts` (vitest bez DOM).
 */

const katalogObecnosci = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const stronaObecnosci = readFileSync(join(katalogObecnosci, 'page.tsx'), 'utf8');
const form = readFileSync(join(katalogObecnosci, 'ObecnoscForm.tsx'), 'utf8');
const akcje = readFileSync(join(katalogObecnosci, 'actions.ts'), 'utf8');
const wiersz = readFileSync(join(katalogObecnosci, 'ZawodnikRow.tsx'), 'utf8');
const auto = readFileSync(join('components', 'AutoOdswiez.tsx'), 'utf8');

const rodzic = join('app', '(rodzic)', 'rodzic');
const pulpitRodzica = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const kartaDziecka = readFileSync(join(rodzic, 'dziecko', '[id]', 'page.tsx'), 'utf8');
const szybkaRodzica = readFileSync(join(rodzic, 'ObecnoscSzybka.tsx'), 'utf8');
const libRodzic = readFileSync(join('lib', 'rodzic.ts'), 'utf8');

describe('lista obecności — bez plakietek i bez kasowania zgłoszeń', () => {
  it('wiersz pokazuje status z powodem i dwa przyciski', () => {
    // Ustalenie z trenerem: lista ma być prosta. Plakietka „od rodzica”
    // z przyciskiem „usuń” zajmowała drugą linię wiersza i sugerowała
    // decyzję do podjęcia, której nie ma — trener tylko koryguje status.
    expect(wiersz).not.toContain('od rodzica');
    expect(wiersz).not.toContain('od trenera');
    expect(wiersz).not.toContain('Usuń zgłoszenie rodzica');
    expect(wiersz).not.toContain('Trash2');
    expect(wiersz).toContain('aria-pressed={aktywny}');
  });

  it('dopisuje powód zgłoszenia rodzica przy nieobecności', () => {
    // Zgłoszenie trenera (grudzień 2026): „w przypadku gdy rodzic zgłosi
    // nieobecność z wybranym powodem, u trenera ma się powód wyświetlić”.
    // Wcześniej wiersz mówił samo „Nieobecny”, więc nie było wiadomo, czy
    // dziecko jest chore, czy wyjechało.
    expect(wiersz).toContain('etykietaPowoduNieobecnosci');
    expect(wiersz).toMatch(/\{powodLabel && \(/);
    expect(form).toMatch(/powod=\{deklaracje\?\.\[z\.id\]\?\.powod \?\? null\}/);
    // Powód musi przyjść z zapytania razem ze zgłoszeniem, inaczej wiersz
    // zostałby bez niego mimo poprawnego renderu.
    expect(stronaObecnosci).toContain('powod: d.powod');
  });

  it('nie ma już akcji ani helpera do kasowania zgłoszenia rodzica', () => {
    // Kasowanie deklaracji kluczem serwisowym było obejściem modelu „rodzic
    // zgłasza, trener koryguje tapnięciem”. Nie może wrócić po cichu.
    expect(akcje).not.toContain('usunDeklaracjeRodzica');
    expect(akcje).not.toContain('deklaracje-kadra');
    expect(form).not.toContain('usunDeklaracjeRodzica');
    expect(existsSync(join('lib', 'deklaracje-kadra.ts'))).toBe(false);
  });
});

describe('formularz trenera — stan zgodny z serwerem', () => {
  it('przelicza wiersze, gdy z serwera przyjdą nowsze dane', () => {
    expect(form).toMatch(/const sygnatura = useMemo\(/);
    expect(form).toMatch(/ostatniaSygnatura\.current === sygnatura\) return;/);
    // Wpis w trakcie zapisu nie może zostać nadpisany starszą odpowiedzią.
    expect(form).toMatch(/if \(wToku\.current\.has\(z\.id\)\) return;/);
    expect(form).toMatch(/wToku\.current\.add\(id\);/);
  });

  it('bierze pod uwagę oba źródła — zgłoszenie rodzica i wpis trenera', () => {
    expect(form).toContain('ostatniZapis({');
    expect(form).toMatch(/trenera: wpisyTrenera\?\.\[z\.id\]/);
    expect(form).toMatch(/rodzica: deklaracje\?\.\[z\.id\]/);
  });

  it('ma własne odświeżanie — automat i przycisk', () => {
    expect(form).toContain('<AutoOdswiez wariant="kompaktowy"');
    expect(form).toContain('INTERWAL_ODSWIEZANIA_MS');
  });
});

describe('AutoOdswiez — wspólny mechanizm odświeżania', () => {
  it('odświeża dane serwerowe bez przeładowania i bez gubienia stanu', () => {
    expect(auto).toContain("'use client'");
    expect(auto).toContain('router.refresh()');
    expect(auto).toContain('useTransition');
  });

  it('nie tyka w ukrytej karcie, ale nadrabia po powrocie', () => {
    expect(auto).toMatch(/document\.visibilityState === 'visible'/);
    expect(auto).toContain("document.addEventListener('visibilitychange'");
    expect(auto).toContain("window.addEventListener('focus'");
    expect(auto).toContain("window.addEventListener('online'");
  });

  it('interwał jest jeden dla wszystkich ekranów', () => {
    expect(auto).toContain('export const INTERWAL_ODSWIEZANIA_MS');
  });

  it('przycisk ma etykietę dla czytnika ekranu', () => {
    expect(auto).toContain('aria-label="Odśwież dane"');
    expect(auto).toContain('RefreshCw');
  });
});

describe('ekrany rodzica odświeżają się same', () => {
  it('pulpit rodzica ma przycisk i automat', () => {
    expect(pulpitRodzica).toContain("from '@/components/AutoOdswiez'");
    expect(pulpitRodzica).toContain('<AutoOdswiez');
  });

  it('karta dziecka też — trener zmienia status w trakcie zajęć', () => {
    expect(kartaDziecka).toContain("from '@/components/AutoOdswiez'");
    expect(kartaDziecka).toContain('<AutoOdswiez wariant="kompaktowy"');
  });
});

/**
 * Zgłoszenie trenera (grudzień 2026): „jak trener zmieni, to u rodzica też ma
 * się zmienić — u niego zostawało »obecność«, a u mnie »nieobecność«”.
 *
 * Dane o wpisie trenera docierały do panelu rodzica od początku (`widoczny`),
 * ale był to tylko szary dopisek pod przyciskami. Sam status — podświetlony
 * przycisk i plakietka w „Twoich deklaracjach obecności” — liczył się
 * wyłącznie z deklaracji rodzica. Teraz obowiązuje ta sama reguła, co na
 * liście obecności: **widoczny jest ostatni zapis** (`ostatniZapis`).
 */
describe('status u rodzica = ostatni zapis, nie sama deklaracja', () => {
  it('przyciski podświetlają status widoczny, a nie własne zgłoszenie', () => {
    expect(szybkaRodzica).toContain('const biezacy = widoczny?.status ?? status;');
    expect(szybkaRodzica).toMatch(/const obecny = biezacy === 'obecny'/);
    expect(szybkaRodzica).toMatch(/const nieobecny = biezacy === 'nieobecny'/);
    expect(szybkaRodzica).toContain('aria-pressed={obecny}');
    expect(szybkaRodzica).toContain('aria-pressed={nieobecny}');
  });

  it('mówi wprost, że status zapisał trener i co zgłosił rodzic', () => {
    expect(szybkaRodzica).toContain('Trener zapisał: ');
    expect(szybkaRodzica).toContain('Twoje zgłoszenie: ');
    expect(szybkaRodzica).toContain('Twoje kliknięcie będzie nowsze.');
  });

  it('powody i „Wyczyść” tylko przy widocznej nieobecności rodzica', () => {
    // Powód wybiera rodzic, a „Wyczyść” kasuje jego deklarację — panel nie
    // może się pokazać tylko dlatego, że trener zapisał nieobecność, ale też
    // nie może zostać, gdy trener zapisał „obecny”.
    expect(szybkaRodzica).toContain("const zgloszonaNieobecnosc = status === 'nieobecny';");
    expect(szybkaRodzica).toContain(
      "const widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny';",
    );
    expect(szybkaRodzica).toMatch(/const cofniecie = status !== null && status === biezacy;/);
  });

  it('chowa powód, gdy trener poprawił zgłoszenie na „obecny”', () => {
    // Zgłoszenie trenera (grudzień 2026): „rodzic zgłosił nieobecność z powodem
    // (sprawy rodzinne), ale dziecko przyszło — trener zmienia u siebie na
    // obecny. Po synchronizacji u rodzica jest »Obecność«, ale nadal widać
    // powód (usunąć powód)”. Panel powodów, „Wyczyść” i czerwony dopisek
    // z powodem liczą się teraz z widocznego statusu, nie z wiersza w bazie.
    expect(szybkaRodzica).toMatch(/\{widocznaNieobecnosc && \(\s*<div/);
    expect(szybkaRodzica).toMatch(/\{widocznaNieobecnosc && !powod && \(/);
    // Jedna etykieta powodu dla listy trenera i panelu rodzica — bez „Inne”.
    expect(szybkaRodzica).toContain('etykietaPowoduNieobecnosci(biezacy, powod)');
    expect(szybkaRodzica).not.toContain("POWOD_LABEL[powod]");
    // Ten sam helper na karcie dziecka („Twoje deklaracje obecności”).
    expect(kartaDziecka).toContain('etykietaPowoduNieobecnosci(status, deklaracja.powod)');
    expect(kartaDziecka).not.toContain("POWOD_LABEL[deklaracja.powod]");
  });

  it('karta dziecka pokazuje status z ostatniego zapisu', () => {
    expect(kartaDziecka).toMatch(/const status = widoczny\?\.status \?\? deklaracja\.status;/);
    expect(kartaDziecka).toMatch(/const poTrenerze = widoczny\?\.zrodlo === 'trener';/);
    expect(kartaDziecka).toContain('STATUS_DEKLARACJI_KLASA[status]');
    expect(kartaDziecka).not.toContain('STATUS_DEKLARACJI_KLASA[deklaracja.status]');
  });

  it('sekcja deklaracji dostaje wpisy trenera także dla starszych zajęć', () => {
    // `getDzieckoSzczegoly` pytał o `obecnosc` tylko dla najbliższych zajęć,
    // więc deklaracja z wcześniejszego treningu nie miała z czym się porównać.
    expect(libRodzic).toMatch(/\.\.\.deklaracje\.map\(\(wpis\) => wpis\.treningId\)/);
    expect(libRodzic).toMatch(/const widocznyDla = \(/);
    expect(libRodzic).toContain('widoczny: widocznyDla(');
  });
});
