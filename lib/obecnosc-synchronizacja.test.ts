import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik SYNCHRONIZACJI obecności trener ↔ rodzic (zgłoszenie trenera,
 * grudzień 2026).
 *
 * Co było nie tak:
 *  1. rodzic zgłaszał nieobecność „na zapas” albo się mylił, a trener nie miał
 *     czym tego zdjąć — tapnięcie w zaznaczony status usuwało tylko JEGO wpis,
 *     więc deklaracja rodzica wracała na wierzch (ostatni zapis wygrywa),
 *  2. zmiana po jednej stronie była widoczna po drugiej dopiero po
 *     przeładowaniu strony; kto odłożył telefon, patrzył na stan sprzed decyzji
 *     drugiej osoby.
 *
 * Co ma być:
 *  • kadra może USUNĄĆ zgłoszenie rodzica (osobny przycisk „usuń”), a kasowanie
 *    idzie przez `lib/deklaracje-kadra.ts`, bo RLS pozwala DELETE tylko
 *    rodzicowi — helper sprawdza uprawnienia tymi samymi funkcjami co polityki
 *    i dopiero wtedy sięga po klucz serwisowy,
 *  • oba ekrany odświeżają się same (`AutoOdswiez`), a formularz trenera
 *    przelicza wiersze, gdy z serwera przyjdą nowsze dane.
 *
 * Test czyta źródła — jak `lib/obecnosc-odhaczanie.test.ts` (vitest bez DOM).
 */

const katalogObecnosci = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const form = readFileSync(join(katalogObecnosci, 'ObecnoscForm.tsx'), 'utf8');
const akcje = readFileSync(join(katalogObecnosci, 'actions.ts'), 'utf8');
const wiersz = readFileSync(join(katalogObecnosci, 'ZawodnikRow.tsx'), 'utf8');
const helper = readFileSync(join('lib', 'deklaracje-kadra.ts'), 'utf8');
const auto = readFileSync(join('components', 'AutoOdswiez.tsx'), 'utf8');

const rodzic = join('app', '(rodzic)', 'rodzic');
const pulpitRodzica = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const kartaDziecka = readFileSync(join(rodzic, 'dziecko', '[id]', 'page.tsx'), 'utf8');

describe('czyszczenie zgłoszenia rodzica przez kadrę', () => {
  it('sprawdza uprawnienia tymi samymi funkcjami co polityki RLS', () => {
    expect(helper).toContain("import 'server-only'");
    // `is_player_team_coach` stoi w polityce SELECT tabeli deklaracji,
    // `player_in_event_team` pilnuje pary (zawodnik, wydarzenie) — bez tego
    // kadra drużyny A mogłaby czyścić wpisy przy wydarzeniu drużyny B.
    expect(helper).toMatch(/rpc\('is_player_team_coach'/);
    expect(helper).toMatch(/rpc\(\s*'player_in_event_team'/);
    expect(helper).toMatch(/if \(czyKadra !== true\) return false;/);
    expect(helper).toMatch(/if \(wDruzynieWydarzenia !== true\) return false;/);
  });

  it('kasuje JEDEN wiersz kluczem serwisowym, po (trening, zawodnik)', () => {
    expect(helper).toMatch(/createAdminClient\(\)/);
    expect(helper).toMatch(/\.from\('deklaracje_obecnosci'\)\s*\.delete\(\)/);
    expect(helper).toContain(".eq('trening_id', treningId)");
    expect(helper).toContain(".eq('zawodnik_id', zawodnikId)");
  });

  it('brak klucza serwisowego albo błąd bazy nie udaje sukcesu', () => {
    // Cichy „sukces” przy braku klucza to najgorsze, co może się zdarzyć:
    // trener zobaczy toast, a zgłoszenie zostanie w bazie.
    expect(helper).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(helper).toMatch(/if \(!process\.env\.NEXT_PUBLIC_SUPABASE_URL/);
    expect(helper).toMatch(/if \(error\) \{/);
    expect(helper).toContain('return false;');
  });
});


describe('akcja „usuń zgłoszenie rodzica” na liście obecności', () => {
  it('istnieje i oddaje kasowanie helperowi — nie pisze do tabeli deklaracji', () => {
    expect(akcje).toMatch(
      /import \{ wyczyscDeklaracjeRodzica \} from '@\/lib\/deklaracje-kadra';/,
    );
    expect(akcje).toMatch(
      /export async function usunDeklaracjeRodzica\(treningId: number, zawodnikId: number\)/,
    );
    expect(akcje).toContain('await wyczyscDeklaracjeRodzica(treningId, zawodnikId)');
    // Pisanie do tabeli deklaracji z akcji byłoby obejściem RLS po cichu.
    expect(akcje).not.toMatch(/\.from\('deklaracje_obecnosci'\)/);
  });

  it('ma własny rate limit i odświeża widoki obu stron', () => {
    expect(akcje).toMatch(/enforceRateLimit\(`user:\$\{user\.id\}`, 'usunDeklaracje'/);
    expect(akcje).toContain('odswiezWidoki(treningId, zawodnikId);');
  });

  it('nieudane kasowanie rzuca błąd, więc UI pokazuje toast', () => {
    expect(akcje).toMatch(
      /if \(!usunieto\) \{\s*throw new Error\('Nie udało się usunąć zgłoszenia rodzica\.'\)/,
    );
  });
});

describe('wiersz zawodnika — zdjęcie zgłoszenia rodzica', () => {
  it('ma osobny przycisk z etykietą dla czytnika ekranu', () => {
    expect(wiersz).toMatch(/onUsunDeklaracje\?: \(id: number\) => void;/);
    expect(wiersz).toMatch(/Usuń zgłoszenie rodzica \(\$\{zawodnik\.imie\}/);
    expect(wiersz).toContain('<Trash2');
  });

  it('pokazuje plakietkę tylko przy istniejącym zgłoszeniu', () => {
    // Po skasowaniu deklaracji plakietka nie może wisieć nad pustym wierszem.
    expect(wiersz).toMatch(/\{deklaracja && \(\s*<div className="mt-1 flex flex-wrap/);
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

  it('po usunięciu zgłoszenia chowa je od razu i cofa zmianę przy błędzie', () => {
    expect(form).toContain('handleUsunDeklaracje');
    expect(form).toMatch(/await usunDeklaracjeRodzica\(treningId, id\)/);
    // Chowamy DOKŁADNIE tę deklarację, którą skasowaliśmy — kluczem jest czas
    // jej zapisu. Po ponownym zgłoszeniu rodzica (`zapisano` się zmienia)
    // wiersz musi pokazać nowy wpis, a nie zostać na „Nieodnotowano”.
    expect(form).toMatch(/\[id\]: deklaracja\.zapisano \?\? ''/);
    expect(form).toMatch(
      /if \(usunieta !== undefined && usunieta === \(deklaracja\.zapisano \?\? ''\)\) return undefined;/,
    );
    expect(form).toContain("toast.error('Nie udało się usunąć zgłoszenia rodzica'");
    expect(form).toContain("toast.success('Zgłoszenie rodzica usunięte'");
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
