// Generowanie typów bazy → lib/supabase/database.types.ts
//
//   node scripts/db-types.mjs           # zapisz świeże typy z bazy
//   node scripts/db-types.mjs --check   # tylko sprawdź, czy plik w repo = baza
//
// Po co: ręcznie pisane typy wierszy (`as unknown as Wiersz[]`) nie wychwytują
// rozjazdu między `select(...)` a realnymi kolumnami. Tak właśnie trafił na
// produkcję błąd 42704 (constraint o innej nazwie niż w repo). Typy generowane
// z bazy zamieniają taką klasę błędów w błąd `tsc` jeszcze przed merge.
//
// Skąd bierze się schemat:
//   - lokalnie: `--linked` (projekt podłączony przez `supabase link`),
//   - w CI: zmienna SUPABASE_DB_URL (connection string do bazy).
// Gdy nie ma ani jednego, ani drugiego, `--check` kończy się kodem 0 i tylko
// ostrzega — inaczej każdy fork bez sekretów miałby czerwone CI.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PLIK = join(process.cwd(), 'lib', 'supabase', 'database.types.ts');

const NAGLOWEK = `// ⚠️  PLIK GENEROWANY — nie edytuj ręcznie.
// Źródło: \`npm run types:db\` (supabase gen types typescript).
// Ręczne zmiany zostaną nadpisane i wywala bramkę \`npm run types:check\` w CI.
`;

const trybCheck = process.argv.includes('--check');
const dbUrl = process.env.SUPABASE_DB_URL;
const maLink = existsSync(join(process.cwd(), 'supabase', '.temp', 'project-ref'));

if (trybCheck && !dbUrl && !maLink) {
  console.warn(
    '⚠️  Pomijam sprawdzanie typów bazy: brak SUPABASE_DB_URL i brak podłączonego projektu (supabase link).',
  );
  // Adnotacja w UI Actions — zielony krok przy braku sekretu nie znaczy
  // „typy się zgadzają”, tylko „nie było z czym porównać”.
  if (process.env.GITHUB_ACTIONS) {
    console.log(
      '::warning title=Bramka typów pominięta::Brak SUPABASE_DB_URL w sekretach repozytorium — typy bazy nie zostały porównane z żywym schematem.',
    );
  }
  process.exit(0);
}

const argumenty = ['supabase', 'gen', 'types', 'typescript', '--schema', 'public'];
if (dbUrl) {
  argumenty.push('--db-url', `"${dbUrl}"`);
} else {
  argumenty.push('--linked');
}

// Jedno polecenie w postaci tekstu (bez tablicy argumentów + `shell`): Node 22
// ostrzega wtedy DEP0190 („args with shell option true”), a to zaśmieca log CI.
let stdout;
try {
  stdout = execSync(`npx ${argumenty.join(' ')}`, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (blad) {
  console.error('❌ Nie udało się wygenerować typów z bazy.');
  console.error(String(blad.stderr || blad.stdout || blad.message).trim());
  process.exit(1);
}

if (!stdout?.trim()) {
  console.error('❌ Nie udało się wygenerować typów z bazy.');
  console.error('CLI nie zwróciło żadnego typu.');
  process.exit(1);
}

const nowe = NAGLOWEK + stdout.replace(/\r\n/g, '\n').trimEnd() + '\n';

if (!trybCheck) {
  writeFileSync(PLIK, nowe, 'utf8');
  console.log(`✅ Zapisano typy bazy (${nowe.split('\n').length} linii) do lib/supabase/database.types.ts`);
  process.exit(0);
}

const stare = existsSync(PLIK) ? readFileSync(PLIK, 'utf8').replace(/\r\n/g, '\n') : '';

if (stare === nowe) {
  console.log('✅ Typy bazy zgodne z repozytorium.');
  process.exit(0);
}

const linieStare = stare.split('\n');
const linieNowe = nowe.split('\n');
const roznice = [];
for (let i = 0; i < Math.max(linieStare.length, linieNowe.length); i += 1) {
  if (linieStare[i] !== linieNowe[i]) {
    roznice.push(`   linia ${i + 1}\n   - ${linieStare[i] ?? '(brak)'}\n   + ${linieNowe[i] ?? '(brak)'}`);
    if (roznice.length === 5) break;
  }
}

console.error('❌ Typy bazy rozjechały się z repozytorium (schemat zmieniony, typy nie).');
console.error(roznice.join('\n'));
console.error('\n   Napraw: npm run types:db  →  commit lib/supabase/database.types.ts');
process.exit(1);
