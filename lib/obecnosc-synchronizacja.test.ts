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
 *  • lista jest naprawdę prosta (nazwisko, status, ✓/✗, bez dodatkowych
 *    przycisków i etykiet),
 *  • obie strony widzą zmiany bez przeładowania (`AutoOdswiez`: automat co
 *    20 s plus przycisk „Odśwież”), a formularz trenera przelicza wiersze,
 *    gdy z serwera przyjdą nowsze dane.
 *
 * Test czyta źródła — jak `lib/obecnosc-odhaczanie.test.ts` (vitest bez DOM).
 */

const katalogObecnosci = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const form = readFileSync(join(katalogObecnosci, 'ObecnoscForm.tsx'), 'utf8');
const akcje = readFileSync(join(katalogObecnosci, 'actions.ts'), 'utf8');
const wiersz = readFileSync(join(katalogObecnosci, 'ZawodnikRow.tsx'), 'utf8');
const auto = readFileSync(join('components', 'AutoOdswiez.tsx'), 'utf8');

const rodzic = join('app', '(rodzic)', 'rodzic');
const pulpitRodzica = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const kartaDziecka = readFileSync(join(rodzic, 'dziecko', '[id]', 'page.tsx'), 'utf8');

describe('lista obecności — bez plakietek i bez kasowania zgłoszeń', () => {
  it('wiersz pokazuje sam status i dwa przyciski', () => {
    // Ustalenie z trenerem: lista ma być prosta. Plakietka „od rodzica”
    // z przyciskiem „usuń” zajmowała drugą linię wiersza i sugerowała
    // decyzję do podjęcia, której nie ma — trener tylko koryguje status.
    expect(wiersz).not.toContain('od rodzica');
    expect(wiersz).not.toContain('od trenera');
    expect(wiersz).not.toContain('Usuń zgłoszenie rodzica');
    expect(wiersz).not.toContain('Trash2');
    expect(wiersz).toContain('aria-pressed={aktywny}');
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
