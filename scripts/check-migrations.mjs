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
 *     które faktycznie jest zadeklarowane w `supabase/migrations`,
 *  3. czy każda funkcja `SECURITY DEFINER` ma przypięty `SET search_path`.
 *
 * Punkt 3 wynika z realnego stanu produkcji: `20261208120000` wniósł utwardzone
 * ciała funkcji, ale produkcja dostała tylko wpis w historii migracji, więc
 * `log_audit`, `zapisz_obecnosc`, `get_treningi_z_frekwencja` i `set_user_id`
 * działały bez `search_path` (finding `function_search_path_mutable`) i z
 * grantem `EXECUTE` dla `anon`. Wyrównał to `20261208180000_utwardzenie_rpc.sql`,
 * a ta reguła pilnuje, żeby nowa funkcja `SECURITY DEFINER` nie weszła bez
 * `search_path` — to jedyne miejsce, gdzie taki błąd jest tani do wychwycenia.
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

/**
 * Migracje, które są zrzutem schematu produkcji (`pg_dump`), a nie autorskimi
 * zmianami. Historia nie jest przepisywana, więc `set_user_id` (trigger
 * `SECURITY DEFINER` bez `search_path`) i `check_rate_limit`
 * (`search_path = 'public'`) zostają jak są — utwardza je dopiero
 * `20261208180000_utwardzenie_rpc.sql`. Nowe pliki nie mają tego przywileju.
 */
const ZRZUTY_PRODUKCJI = new Set(['20261026110026_init_schema.sql']);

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

// ── Reguła 3: `SECURITY DEFINER` bez `search_path` ────────────────────────────
//
// Postgres pozwala ustawić atrybuty w dowolnej kolejności, więc nie wystarczy
// patrzeć na następną linię: bierzemy nagłówek instrukcji, od `CREATE FUNCTION`
// do znacznika ciała (`AS $$`) i szukamy `SET search_path` w całym nagłówku.

function poczatekFunkcji(tresc, pozycja) {
  const przed = tresc.slice(0, pozycja);
  const trafienia = [...przed.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION/gi)];
  return trafienia.length > 0 ? trafienia[trafienia.length - 1].index : -1;
}

for (const [plik, tresc] of tresci) {
  if (ZRZUTY_PRODUKCJI.has(plik)) continue;

  for (const trafienie of tresc.matchAll(/SECURITY\s+DEFINER/gi)) {
    const start = poczatekFunkcji(tresc, trafienie.index);
    if (start === -1) continue;

    const instrukcja = tresc.slice(start);
    const koniecNaglowka = instrukcja.search(/AS\s+\$/i);
    const naglowek =
      koniecNaglowka === -1 ? instrukcja.slice(0, 600) : instrukcja.slice(0, koniecNaglowka);

    if (/SET\s+search_path/i.test(naglowek)) continue;

    const linia = tresc.slice(0, trafienie.index).split('\n').length;
    bledy.push(
      `${plik}:${linia} → funkcja SECURITY DEFINER bez SET search_path. ` +
        'Dodaj `SET search_path = \'\'` i kwalifikuj wszystkie nazwy (`public.tabela`, `auth.uid()`).',
    );
  }
}

if (bledy.length > 0) {
  console.error('❌ Migracje: znaleziono problemy:\n');
  for (const blad of bledy) console.error(`  • ${blad}`);
  console.error(`\nSprawdzono ${pliki.length} plików w ${KATALOG}.`);
  process.exit(1);
}

console.log(`✅ Migracje OK (${pliki.length} plików, ${zadeklarowane.size} nazwanych ograniczeń).`);
