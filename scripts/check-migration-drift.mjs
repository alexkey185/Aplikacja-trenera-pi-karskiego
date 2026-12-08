// Strażnik rozjazdu: pliki migracji w repo ↔ historia migracji w bazie.
//
//   npm run check:migrations:drift
//
// Po co: `check:migrations` (istniejący) łapie tylko wzorce w SQL. Nie wie,
// czy migracja z repo została w ogóle wykonana na bazie. Tak powstał realny
// incydent: kod wołał tabelę/constraint, którego w bazie nie było (42704).
//
// Skrypt czyta `supabase migration list` i porównuje z katalogiem
// supabase/migrations:
//   • wersja jest w repo, ale nie w bazie  → BŁĄD (kod już na main, baza nie)
//   • wersja jest w bazie, ale nie w repo  → OSTRZEŻENIE (zmiana „z SQL Editora”)
//
// Gdy nie ma dostępu do bazy (brak SUPABASE_DB_URL i brak `supabase link`),
// skrypt kończy się kodem 0 — CI bez sekretów nie może blokować forków.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const KATALOG = join(process.cwd(), 'supabase', 'migrations');
const dbUrl = process.env.SUPABASE_DB_URL;
const maLink = existsSync(join(process.cwd(), 'supabase', '.temp', 'project-ref'));

if (!dbUrl && !maLink) {
  console.warn(
    '⚠️  Pomijam sprawdzanie rozjazdu migracji: brak SUPABASE_DB_URL i brak podłączonego projektu (supabase link).',
  );
  // Adnotacja w UI Actions. Bez niej zielony krok wygląda jak „sprawdzone”,
  // a bramka nawet nie miała z czym porównać historii migracji — dokładnie ta
  // klasa cichego pominięcia, przez którą rozjazd repo↔baza trafił na produkcję.
  if (process.env.GITHUB_ACTIONS) {
    console.log(
      '::warning title=Bramka migracji pominięta::Brak SUPABASE_DB_URL w sekretach repozytorium — nie ma z czym porównać historii migracji, więc ten krok nic nie sprawdził.',
    );
  }
  process.exit(0);
}

const argumenty = ['supabase', 'migration', 'list'];
argumenty.push(...(dbUrl ? ['--db-url', `"${dbUrl}"`] : ['--linked']));

// Jedno polecenie w postaci tekstu (bez tablicy argumentów + `shell`): Node 22
// ostrzega wtedy DEP0190 („args with shell option true”), a to zaśmieca log CI.
let wynik;
try {
  wynik = execSync(`npx ${argumenty.join(' ')}`, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (blad) {
  console.error('❌ Nie udało się odczytać historii migracji z bazy.');
  console.error(String(blad.stderr || blad.stdout || blad.message).trim());
  process.exit(1);
}

const czyste = (wynik || '').replace(/\u001b\[[0-9;]*m/g, '');

// Wiersze tabeli: `local` | `remote` | `czas`
const wiersze = [];
for (const linia of czyste.split('\n')) {
  const dopasowanie = linia.match(/`([^`]*)`\s*\|\s*`([^`]*)`/);
  if (!dopasowanie) continue;
  const lokalna = dopasowanie[1].trim();
  const zdalna = dopasowanie[2].trim();
  if (!/^\d{14}$/.test(lokalna) && !/^\d{14}$/.test(zdalna)) continue;
  wiersze.push({ lokalna, zdalna });
}

if (wiersze.length === 0) {
  console.error('❌ Nie rozpoznałem tabeli migracji w odpowiedzi CLI — zmienił się format?');
  process.exit(1);
}

const zdalne = new Set(wiersze.map((w) => w.zdalna).filter(Boolean));
const lokalneZPlikow = readdirSync(KATALOG)
  .filter((plik) => plik.endsWith('.sql'))
  .map((plik) => plik.split('_')[0])
  .filter((wersja) => /^\d{14}$/.test(wersja));

const brakujeWBazie = lokalneZPlikow.filter((wersja) => !zdalne.has(wersja));
const brakujeWRepo = [...zdalne].filter((wersja) => !lokalneZPlikow.includes(wersja));

console.log(`📁 Migracje w repo: ${lokalneZPlikow.length}`);
console.log(`🗄️  Migracje w bazie: ${zdalne.size}`);

if (brakujeWRepo.length > 0) {
  console.warn('\n⚠️  W bazie są wersje, których nie ma w repo (zmiany z SQL Editora):');
  for (const wersja of brakujeWRepo) console.warn(`   • ${wersja}`);
  console.warn('   Uzgodnij historię: `supabase migration repair --status reverted <wersja>`');
}

if (brakujeWBazie.length > 0) {
  console.error('\n❌ Migracje z repo NIE zostały wykonane na bazie:');
  for (const wersja of brakujeWBazie) console.error(`   • ${wersja}`);
  console.error('\n   Wgraj je: `supabase db push` (albo workflow „Migracje DB”).');
  console.error('   Kod na main zakłada już ten schemat — bez tego będzie błąd 42704/42P01.');
  process.exit(1);
}

console.log('\n✅ Historia migracji zgodna z repozytorium.');
