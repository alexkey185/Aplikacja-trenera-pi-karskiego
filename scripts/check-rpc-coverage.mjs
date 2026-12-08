#!/usr/bin/env node
/**
 * Strażnik pokrycia: kod aplikacji ↔ migracje Supabase.
 *
 * Po co: `lib/supabase/database.types.ts` powstaje z **bazy produkcyjnej**
 * (`npm run types:db`), więc TypeScript zna funkcje i tabele, których żadna
 * migracja w repo nie tworzy. Istniejące bramki tego nie łapią:
 *   • `check:migrations` patrzy tylko na wzorce w SQL (nazwy plików, ON CONFLICT),
 *   • `types:check` porównuje typy z produkcją — czyli z bazą, w której te
 *     obiekty są, więc rozjazd repo↔baza jest z definicji niewidoczny.
 * Efekt: po `supabase db reset` kod wołał `zapisz_obecnosc`,
 * `get_treningi_z_frekwencja` i `log_audit`, których w migracjach nie było
 * (patrz docs/dokumentacja/09-znane-rozbieznosci.md §1).
 *
 * Skrypt zbiera z `app/`, `components/`, `lib/`:
 *   • `supabase.rpc('nazwa')`,
 *   • `supabase.from('nazwa')`,
 * i wymaga, żeby nazwa była zadeklarowana w `supabase/migrations` jako
 * funkcja / tabela / widok. Świadome wyjątki trzymamy w `JAWNE_WYJATKI`
 * razem z uzasadnieniem — bez uzasadnienia nie ma wyjątku.
 *
 * Uruchamiany lokalnie (`npm run check:rpc`) i w CI.
 * Kod wyjścia 1 = błąd blokujący merge.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const KATALOG_MIGRACJI = 'supabase/migrations';
const KATALOGI_KODU = ['app', 'components', 'lib'];

/** Pliki, które nie są produkcyjnym kodem (testy mockują klienta Supabase). */
const POMIJANE_PLIKI = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const POMIJANE_KATALOGI = new Set(['node_modules', '__tests__', '__mocks__', '.next']);

/**
 * Obiekty, które istnieją w bazie produkcyjnej, ale świadomie **nie** mają
 * migracji w repo. Każdy wpis to decyzja, nie przeoczenie — dlatego z datą.
 */
const JAWNE_WYJATKI = new Map([
  // Puste na start: wszystko, czego kod używa, ma być w migracjach.
]);

function bezKomentarzy(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linia) => linia.replace(/--.*$/, ''))
    .join('\n');
}

function plikiRekurencyjnie(katalog, wynik = []) {
  let wpisy;
  try {
    wpisy = readdirSync(katalog, { withFileTypes: true });
  } catch {
    return wynik;
  }
  for (const wpis of wpisy) {
    if (POMIJANE_KATALOGI.has(wpis.name)) continue;
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      plikiRekurencyjnie(sciezka, wynik);
    } else if (/\.[cm]?[jt]sx?$/.test(wpis.name) && !POMIJANE_PLIKI.test(wpis.name)) {
      wynik.push(sciezka);
    }
  }
  return wynik;
}

// ── 1. Co deklarują migracje ────────────────────────────────────────────────
let plikiMigracji;
try {
  plikiMigracji = readdirSync(KATALOG_MIGRACJI).filter((nazwa) => nazwa.endsWith('.sql'));
} catch {
  console.error(`Nie znaleziono katalogu ${KATALOG_MIGRACJI} — uruchom skrypt z katalogu repo.`);
  process.exit(1);
}

const funkcje = new Set();
const relacje = new Set();

for (const plik of plikiMigracji) {
  const sql = bezKomentarzy(readFileSync(join(KATALOG_MIGRACJI, plik), 'utf8'));

  // CREATE [OR REPLACE] FUNCTION [IF NOT EXISTS] [public.]nazwa
  for (const trafienie of sql.matchAll(
    /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([A-Za-z0-9_]+)"?\s*\(/gi,
  )) {
    funkcje.add(trafienie[1].toLowerCase());
  }

  // CREATE [OR REPLACE] TABLE / VIEW / MATERIALIZED VIEW [IF NOT EXISTS] [public.]nazwa
  for (const trafienie of sql.matchAll(
    /CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW|MATERIALIZED\s+VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([A-Za-z0-9_]+)"?/gi,
  )) {
    relacje.add(trafienie[1].toLowerCase());
  }
}

// ── 2. Czego używa kod ─────────────────────────────────────────────────────
/** @type {Map<string, {rodzaj: string, miejsce: string}>} */
const uzycia = new Map();
const WZOR_RPC = /\.rpc\(\s*['"`]([A-Za-z0-9_]+)['"`]/g;
const WZOR_RELACJI = /\.from\(\s*['"`]([A-Za-z0-9_]+)['"`]/g;

for (const katalog of KATALOGI_KODU) {
  for (const plik of plikiRekurencyjnie(katalog)) {
    const sciezka = relative(process.cwd(), plik).split(sep).join('/');
    readFileSync(plik, 'utf8')
      .split('\n')
      .forEach((linia, indeks) => {
        for (const trafienie of linia.matchAll(WZOR_RPC)) {
          const klucz = `rpc:${trafienie[1].toLowerCase()}`;
          if (!uzycia.has(klucz)) {
            uzycia.set(klucz, { rodzaj: 'funkcja', miejsce: `${sciezka}:${indeks + 1}` });
          }
        }
        for (const trafienie of linia.matchAll(WZOR_RELACJI)) {
          const klucz = `relacja:${trafienie[1].toLowerCase()}`;
          if (!uzycia.has(klucz)) {
            uzycia.set(klucz, { rodzaj: 'relacja', miejsce: `${sciezka}:${indeks + 1}` });
          }
        }
      });
  }
}

// ── 3. Porównanie ──────────────────────────────────────────────────────────
const braki = [];
for (const [klucz, { rodzaj, miejsce }] of uzycia) {
  const nazwa = klucz.slice(klucz.indexOf(':') + 1);
  if (JAWNE_WYJATKI.has(nazwa)) continue;
  const jest = rodzaj === 'funkcja' ? funkcje.has(nazwa) : relacje.has(nazwa);
  if (!jest) braki.push({ nazwa, rodzaj, miejsce });
}

const zbedneWyjatki = [...JAWNE_WYJATKI.keys()].filter(
  (nazwa) => !uzycia.has(`rpc:${nazwa}`) && !uzycia.has(`relacja:${nazwa}`),
);

console.log(
  `📁 Migracje: ${plikiMigracji.length} plików, ${funkcje.size} funkcji, ${relacje.size} tabel/widoków`,
);
console.log(`🔍 Kod aplikacji: ${uzycia.size} różnych wywołań (rpc + from)`);

if (zbedneWyjatki.length > 0) {
  console.warn('\n⚠️  Wyjątki, których kod już nie używa (posprzątaj listę):');
  for (const nazwa of zbedneWyjatki) console.warn(`   • ${nazwa}`);
}

if (braki.length > 0) {
  console.error('\n❌ Kod woła obiekty, których nie tworzy żadna migracja w repo:\n');
  for (const { nazwa, rodzaj, miejsce } of braki.sort((a, b) => a.nazwa.localeCompare(b.nazwa))) {
    console.error(`  • ${rodzaj} „${nazwa}” — ${miejsce}`);
  }
  console.error(
    '\n   Po `supabase db reset` skończy się to błędem 42883 (funkcja) lub 42P01 (tabela).\n' +
      '   Dodaj obiekt do migracji albo — jeśli świadomie zostaje tylko w produkcji —\n' +
      '   dopisz go do JAWNE_WYJATKI z uzasadnieniem.',
  );
  process.exit(1);
}

console.log('\n✅ Każde wywołanie z kodu ma odpowiednik w migracjach.');

