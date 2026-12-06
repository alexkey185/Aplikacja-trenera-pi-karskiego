#!/usr/bin/env node
/**
 * Normalizuje surowy `pg_dump` do postaci, którą Supabase CLI na pewno zaapilkuje
 * jako migrację. Uruchamiaj na pliku wynikowym dumpa, zanim trafi do repo:
 *
 *   npx supabase db dump --schema public -f supabase/migrations/<ts>_baseline.sql
 *   node scripts/normalize-pg-dump.mjs supabase/migrations/<ts>_baseline.sql
 *
 * Co poprawia i dlaczego:
 *  1. `\restrict` / `\unrestrict` (pg_dump >= 17.11) — meta-komendy psql.
 *     Supabase CLI wykonuje migracje przez pgx, nie psql, więc kończą się
 *     błędem składni i blokują `supabase db push`.
 *  2. `SELECT pg_catalog.set_config('search_path', '', false);` — dump czyści
 *     search_path, co psuje kolejne pliki migracji wykonane w tej samej sesji.
 *  3. `CREATE SCHEMA public;` — w każdym projekcie Supabase schemat `public`
 *     już istnieje, a `ON_ERROR_STOP` przerywa cały plik.
 *
 * Skrypt jest idempotentny — można go puścić wielokrotnie.
 */
import { readFile, writeFile } from 'node:fs/promises';

const path = process.argv[2];
if (!path) {
  console.error('Użycie: node scripts/normalize-pg-dump.mjs <plik.sql>');
  process.exit(1);
}

const raw = await readFile(path, 'utf8');
const stats = { meta: 0, searchPath: 0, schema: 0 };

const out = raw
  .split(/\r?\n/)
  .filter((line) => {
    if (/^\\(un)?restrict\b/.test(line.trim())) {
      stats.meta++;
      return false;
    }
    return true;
  })
  .map((line) => {
    if (line.includes("set_config('search_path', '', false)")) {
      stats.searchPath++;
      return 'SET search_path = public;';
    }
    if (/^CREATE SCHEMA public;/.test(line.trim())) {
      stats.schema++;
      return 'CREATE SCHEMA IF NOT EXISTS public;';
    }
    return line;
  })
  .join('\n')
  .replace(/\n{3,}/g, '\n\n');

await writeFile(path, out, 'utf8');

console.log(`✓ ${path}`);
console.log(`  meta-komendy \\restrict usunięte : ${stats.meta}`);
console.log(`  search_path naprawiony          : ${stats.searchPath}`);
console.log(`  CREATE SCHEMA public → IF NOT   : ${stats.schema}`);
