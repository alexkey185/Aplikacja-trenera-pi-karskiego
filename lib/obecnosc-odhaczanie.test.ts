import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik odhaczania na liście obecności (`/kalendarz/[id]/obecnosc`).
 *
 * Ustalenie z trenerem: RAZ POSTAWIONY STATUS MUSI DAĆ SIĘ ZDJĄĆ. Wcześniej
 * tapnięcie w zaznaczony przycisk tylko wcześnie wychodziło z funkcji zapisu,
 * więc pomyłka (nie ten zawodnik, nie ten trening) zostawała w bazie na zawsze.
 * Teraz tap w aktywny przycisk kasuje wpis trenera i wiersz wraca do
 * „Nieodnotowano” (albo do zgłoszenia rodzica, jeśli jest nowsze).
 *
 * Test czyta źródła, bo vitest chodzi bez DOM — jak
 * `lib/obecnosc-naglowek.test.ts`.
 */

const katalog = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const form = readFileSync(join(katalog, 'ObecnoscForm.tsx'), 'utf8');
const akcje = readFileSync(join(katalog, 'actions.ts'), 'utf8');

describe('odhaczanie statusu na liście obecności', () => {
  it('akcja usuwania istnieje i kasuje tylko wpis trenera', () => {
    expect(akcje).toMatch(/export async function usunObecnosc\(/);
    // Kasujemy po kluczu trening + zawodnik, w tabeli `obecnosc` (wpis trenera).
    expect(akcje).toMatch(/\.from\('obecnosc'\)\s*\.delete\(\)/);
    expect(akcje).toContain(".eq('trening_id', treningId)");
    expect(akcje).toContain(".eq('zawodnik_id', zawodnikId)");
    // Deklaracja rodzica ma zostać nietknięta — trener nie odpowiada za rodzica.
    expect(akcje).not.toMatch(/\.from\('deklaracje_obecnosci'\)/);
  });

  it('formularz cofa wpis po tapnięciu w zaznaczony status', () => {
    expect(form).toContain('handleOdznacz');
    expect(form).toMatch(/await usunObecnosc\(treningId, id\)/);
    // Warunek: ten sam status ORAZ wpis trenera = odhaczenie, nie „nic nie rób”.
    expect(form).toMatch(/if \(prev === status && prevZrodlo === 'trener'\) \{\s*await handleOdznacz\(id\);/);
  });

  it('po cofnięciu wracają deklaracja rodzica albo stan neutralny', () => {
    // Fałszywe „Nieodnotowano” przy świeżym zgłoszeniu rodzica byłoby kłamstwem.
    expect(form).toMatch(/deklaracja \? deklaracja\.status : 'nieodnotowano'/);
    expect(form).toMatch(/deklaracja \? 'rodzic' : null/);
  });

  it('nieudane cofnięcie przywraca poprzedni stan i pokazuje błąd', () => {
    expect(form).toMatch(/setStatuses\(\(s\) => \(\{ \.\.\.s, \[id\]: prev \}\)\)/);
    expect(form).toContain("toast.error('Nie udało się cofnąć wpisu'");
  });
});
