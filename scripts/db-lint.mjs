// Strażnik jakości kodu w bazie: `supabase db lint`.
//
//   npm run db:lint
//
// Po co: `check:migrations` patrzy na wzorce w SQL, `check:migrations:drift` —
// na to, czy plik jest wykonany, a `types:check` — na typy. Żadna z nich nie
// czyta **ciał funkcji** w bazie. `supabase db lint` (rozszerzenie
// `plpgsql_check`) kompiluje plpgsql i zgłasza martwe zmienne, złe typy,
// nieistniejące kolumny — czyli klasę błędów, która przy RPC wychodzi dopiero
// w runtime i to po stronie użytkownika („function … does not exist” albo cisza
// w `try/catch`).
//
// Uwaga na zakres: lint sprawdza **bazę, do której się łączy**, a nie pliki
// z `supabase/migrations`. Świeżo dodanej migracji nie sprawdzi, dopóki nie
// zostanie wgrana (`db push`). To dopełnienie, nie zamiennik `db reset`.
//
// Czego ten lint NIE robi: to `plpgsql_check`, czyli typowanie i składnia ciał
// funkcji. Reguły bezpieczeństwa Supabase (`function_search_path_mutable`,
// `rls_disabled_in_public`, …) należą do Database Lintera i widać je tylko
// w Dashboard → Advisors → Security. Zielony `db:lint` nie znaczy więc
// „brak ostrzeżeń bezpieczeństwa”.
//
// Zachowanie bez dostępu do bazy jest takie samo jak w `check-migration-drift`:
// brak `SUPABASE_DB_URL` i brak `supabase link` → kod 0 plus adnotacja w Actions,
// żeby zielony krok nie wyglądał na „sprawdzone”.
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const dbUrl = process.env.SUPABASE_DB_URL;
const maLink = existsSync(join(process.cwd(), 'supabase', '.temp', 'project-ref'));

if (!dbUrl && !maLink) {
  console.warn(
    '⚠️  Pomijam lint bazy: brak SUPABASE_DB_URL i brak podłączonego projektu (supabase link).',
  );
  if (process.env.GITHUB_ACTIONS) {
    console.log(
      '::warning title=Lint bazy pominięty::Brak SUPABASE_DB_URL w sekretach repozytorium — nie ma do czego się połączyć, więc ten krok nic nie sprawdził.',
    );
  }
  process.exit(0);
}

const czyste = (tekst) => (tekst || '').replace(/\u001b\[[0-9;]*m/g, '');

// `--level warning` = pokaż ostrzeżenia i błędy; `--fail-on error` = kod 1 tylko
// przy błędach. Bez tego drobne ostrzeżenie plpgsql (np. nieużywana zmienna)
// blokowałoby main, a to nie jest sygnał, że coś jest zepsute.
//
// `2>&1` w treści polecenia jest konieczne: CLI pisze wynik linta **na stderr**
// (razem z „Initialising login role...”), a `execSync` domyślnie zwraca tylko
// stdout. Bez scalenia strumieni sukces wyglądałby jak puste wyjście.
const lacze = dbUrl ? ['--db-url', `"${dbUrl}"`] : ['--linked'];
const polecenie = `npx supabase db lint ${lacze.join(' ')} --level warning --fail-on error 2>&1`;

// Błąd połączenia to nie wynik linta. Bez tego rozróżnienia rotacja hasła do
// bazy wygląda jak „lint znalazł problem” i wysyła w złe miejsce: `migration
// list --linked` dalej działa (idzie przez Management API), więc link wygląda
// na zdrowy, a `db push` i `db lint` padają na 28P01.
const WZORCE_POLACZENIA = [
  /password authentication failed/i,
  /SQLSTATE 28P01/i,
  /failed to connect/i,
  /tenant or user not found/i,
  /SUPABASE_DB_PASSWORD/i,
];

let wynik;
try {
  wynik = execSync(polecenie, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (blad) {
  const tresc = czyste(blad.stdout || '') + czyste(blad.stderr || '');

  if (WZORCE_POLACZENIA.some((wzorzec) => wzorzec.test(tresc))) {
    console.error('❌ Lint bazy: nie udało się połączyć z bazą — to problem z dostępem, nie z SQL.');
    console.error(tresc.trim() || String(blad.message));
    console.error('\n   Sprawdź, czym łączy się to środowisko:');
    console.error('   • CI / sekrety: `SUPABASE_DB_URL` (direct `:5432`, nie pooler `:6543`),');
    console.error('   • lokalnie: `npx supabase link --project-ref <ref>` (pyta o hasło bazy)');
    console.error('     albo `SUPABASE_DB_PASSWORD` w środowisku.');
    process.exit(1);
  }

  console.error('❌ Lint bazy zgłosił problem.');
  console.error(tresc.trim() || String(blad.message));
  console.error('\n   Popraw funkcję w nowej migracji (`CREATE OR REPLACE FUNCTION`), nie w tej,');
  console.error('   która jest już w historii — inaczej `db push` jej nie powtórzy.');
  process.exit(1);
}

// Szum własny CLI nie jest wynikiem linta.
const SZUM = [
  /^Initialising/i,
  /^Connecting to remote database/i,
  /^Linting schema:/i,
  /^No schema errors found/i,
  /^A new version of Supabase CLI/i,
  /^We recommend updating/i,
];

const tresc = czyste(wynik);
const pozycje = tresc
  .split('\n')
  .map((linia) => linia.trim())
  .filter((linia) => linia && !SZUM.some((wzorzec) => wzorzec.test(linia)));

if (pozycje.length === 0) {
  console.log('✅ Lint bazy: brak błędów i ostrzeżeń w funkcjach.');
  process.exit(0);
}

console.log(`⚠️  Lint bazy: ${pozycje.length} ostrzeżeń plpgsql (bez błędów krytycznych):`);
for (const linia of pozycje) console.log(`   • ${linia}`);

if (process.env.GITHUB_ACTIONS) {
  console.log(
    `::warning title=Lint bazy::${pozycje.length} ostrzeżeń plpgsql w funkcjach na bazie — nie blokuje, ale warto przejrzeć.`,
  );
}
process.exit(0);
