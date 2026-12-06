#!/usr/bin/env node
/**
 * Strażnik migracji Supabase.
 *
 * Powstał po realnym błędzie na produkcji: funkcja `accept_team_invite`
 * używała `ON CONFLICT ON CONSTRAINT <nazwa>`, a takiego ograniczenia w bazie
 * nie było (nazwy w produkcji różniły się od tych z lokalnych migracji).
 * Postgres zgłasza to dopiero przy pierwszym wywołaniu funkcji, więc błąd
 * przeszedł przez CI, build i deploy.
 *
 * Ten skrypt sprawdza statycznie:
 *  1. nazwy plików (`YYYYMMDDHHMMSS_nazwa.sql`) i brak duplikatów znaczników,
 *  2. czy każde `ON CONFLICT ON CONSTRAINT <nazwa>` wskazuje ograniczenie,
 *     które faktycznie jest zadeklarowane w `supabase/migrations`.
 *
 * Uruchamiany w CI (`npm run check:migrations`) i lokalnie przed pushem.
 * Kod wyjścia 1 = błąd blokujący merge.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const KATALOG = 'supabase/migrations';
const WZOR_NAZWY = /^(\d{14})_([a-z0-9_]+)\.sql$/;

/**
 * Migracje sprzed poprawki `20261206140000_accept_invite_bez_nazw_constraintow`.
 * Zawierają odwołania do nazw ograniczeń, których w produkcji nie było;
 * funkcja z nich została już nadpisana. Historii nie przepisujemy, ale nowe
 * migracje nie mają prawa powtórzyć tego wzorca.
 */
const MIGRACJE_HISTORYCZNE = new Set(['20261206120000_parent_module.sql']);

function bezKomentarzy(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((linia) => linia.replace(/--.*$/, ''))
    .join('\n');
}

function zbierzPliki() {
  try {
    return readdirSync(KATALOG)
      .filter((nazwa) => nazwa.endsWith('.sql'))
      .sort();
  } catch {
    console.error(`Nie znaleziono katalogu ${KATALOG} — uruchom skrypt z katalogu repo.`);
    process.exit(1);
  }
}

const bledy = [];
const pliki = zbierzPliki();
const znaczniki = new Map();
const tresci = new Map();

for (const plik of pliki) {
  const dopasowanie = WZOR_NAZWY.exec(plik);
  if (!dopasowanie) {
    bledy.push(`${plik}: nazwa musi mieć format YYYYMMDDHHMMSS_nazwa.sql`);
    continue;
  }

  const [, znacznik] = dopasowanie;
  if (znaczniki.has(znacznik)) {
    bledy.push(
      `Duplikat znacznika czasu ${znacznik}: ${znaczniki.get(znacznik)} i ${plik} — kolejność migracji byłaby losowa.`,
    );
  }
  znaczniki.set(znacznik, plik);
  tresci.set(plik, bezKomentarzy(readFileSync(join(KATALOG, plik), 'utf8')));
}

// Wszystkie nazwy ograniczeń zadeklarowane w migracjach.
// Świadomie wymagamy typu po nazwie (UNIQUE / PRIMARY KEY / CHECK / …), żeby
// nie łapać samego `ON CONFLICT ON CONSTRAINT <nazwa>` jako deklaracji.
const zadeklarowane = new Set();
for (const tresc of tresci.values()) {
  for (const trafienie of tresc.matchAll(
    /\b(?:ADD\s+)?CONSTRAINT\s+"?([A-Za-z0-9_]+)"?\s+(?:UNIQUE|PRIMARY\s+KEY|CHECK|FOREIGN\s+KEY|EXCLUDE)/gi,
  )) {
    zadeklarowane.add(trafienie[1].toLowerCase());
  }
}

for (const [plik, tresc] of tresci) {
  if (MIGRACJE_HISTORYCZNE.has(plik)) continue;

  tresc.split('\n').forEach((linia, indeks) => {
    for (const trafienie of linia.matchAll(
      /ON\s+CONFLICT\s+ON\s+CONSTRAINT\s+"?([A-Za-z0-9_]+)"?/gi,
    )) {
      const nazwa = trafienie[1].toLowerCase();
      if (!zadeklarowane.has(nazwa)) {
        bledy.push(
          `${plik}:${indeks + 1} → ON CONFLICT ON CONSTRAINT ${trafienie[1]}: brak takiego ograniczenia w ${KATALOG}. ` +
            'Użyj celu kolumnowego: ON CONFLICT (kolumna1, kolumna2).',
        );
      }
    }
  });
}

if (bledy.length > 0) {
  console.error('❌ Migracje: znaleziono problemy:\n');
  for (const blad of bledy) console.error(`  • ${blad}`);
  console.error(`\nSprawdzono ${pliki.length} plików w ${KATALOG}.`);
  process.exit(1);
}

console.log(`✅ Migracje OK (${pliki.length} plików, ${zadeklarowane.size} nazwanych ograniczeń).`);
