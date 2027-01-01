import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Strażnik reguły z `lib/errors.ts`: surowy tekst z bazy (nazwy tabel,
 * kolumn, ograniczeń) nie ma prawa trafić do interfejsu.
 *
 * Test skanuje `app/**\/actions.ts` i szuka interpolacji `${coś.message}` —
 * dokładnie tego kształtu, który wrócił do UI w deklaracjach rodzica,
 * przenoszeniu treningu i demo. Jedyną dozwoloną drogą z błędem serwera do
 * komunikatu jest `getErrorMessage()`, które nieznany błąd zamienia na tekst
 * ogólny, a surowy zostawia w konsoli (Sentry bierze go jako breadcrumb).
 *
 * Czego test nie łapie: `return { error: x.message }` bez szablonu. Ten
 * wariant wymaga świadomej decyzji — jedyny wyjątek w repo to
 * `acceptTeamInvite`, gdzie RPC celowo rzuca polskie komunikaty dla
 * użytkownika (komentarz przy `inviteError`).
 */
const KATALOG_APP = fileURLToPath(new URL('../app/', import.meta.url));

const INTERPOLACJA_MESSAGE = /\$\{[^}]*\.message\b/;

function plikiAkcji(): string[] {
  return readdirSync(KATALOG_APP, { recursive: true, encoding: 'utf8' })
    .filter((sciezka) => basename(sciezka) === 'actions.ts')
    .map((sciezka) => join(KATALOG_APP, sciezka));
}

const AKCJE_EDYCJI_TRENINGU = join(KATALOG_APP, '(app)/kalendarz/[id]/edytuj/actions.ts');

/** Wycinek pliku od `export async function <nazwa>` do następnego `export `. */
function cialoAkcji(zrodlo: string, nazwa: string): string {
  const start = zrodlo.indexOf(`export async function ${nazwa}(`);
  if (start === -1) return '';
  const koniec = zrodlo.indexOf('\nexport ', start + 1);
  return zrodlo.slice(start, koniec === -1 ? zrodlo.length : koniec);
}

describe('akcje serwerowe a surowe błędy bazy', () => {
  it('skanuje wszystkie pliki akcji w app/', () => {
    // Gdyby refaktor przeniósł akcje poza `app/`, pusty wynik zamaskowałby
    // właściwy test — dlatego pilnujemy też samego zbioru plików.
    expect(plikiAkcji().length).toBeGreaterThanOrEqual(10);
  });

  it('nie wstawiają komunikatu błędu do tekstu dla użytkownika', () => {
    const naruszenia = plikiAkcji().flatMap((plik) =>
      readFileSync(plik, 'utf8')
        .split(/\r?\n/)
        .map((linia, indeks) => ({ numer: indeks + 1, linia }))
        .filter(({ linia }) => INTERPOLACJA_MESSAGE.test(linia))
        .map(({ numer, linia }) => `${plik}:${numer}: ${linia.trim()}`),
    );

    expect(naruszenia).toEqual([]);
  });
});

/**
 * Wyjątek rzucony z Server Action nie jest bezpieczną drogą komunikatu:
 * w buildzie produkcyjnym Next.js podmienia jego treść na angielski komunikat
 * o „Server Components render”, więc polski tekst z akcji nigdy nie dociera do
 * trenera. Akcje mają zwracać `{ error }` — tak jak `usunTreningZakres`.
 */
describe('akcje serwerowe nie rzucają błędów do klienta', () => {
  it('aktualizujTrening zwraca `{ error }` zamiast rzucać wyjątkiem', () => {
    const cialo = cialoAkcji(
      readFileSync(AKCJE_EDYCJI_TRENINGU, 'utf8'),
      'aktualizujTrening',
    );

    expect(cialo).not.toBe('');
    expect(cialo).toMatch(/return \{ error:/);
    expect(cialo).not.toMatch(/throw new Error/);
  });
});
