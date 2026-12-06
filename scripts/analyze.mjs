// Build z włączonym analizatorem bundla (`npm run analyze`).
//
// `ANALYZE=true next build` nie działa na Windowsie (cmd nie zna składni
// `VAR=wartość polecenie`), dlatego ustawiamy zmienną tutaj i uruchamiamy
// ten sam build, co `npm run build`. Raport (HTML) ląduje w `.next/analyze/`.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Wołamy wejście CLI Next.js przez `node` zamiast `npx` + shell: na Windowsie
// wymieszanie tablicy argumentów z `shell: true` daje DEP0190, a przy okazji
// uruchamia dodatkowy proces cmd.exe. Ścieżka jest lokalna, więc działa tak
// samo na Windowsie, Linuksie i w CI.
const nextCli = join(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');

if (!existsSync(nextCli)) {
  console.error('❌ Nie znaleziono Next.js w node_modules — uruchom `npm ci`.');
  process.exit(1);
}

const wynik = spawnSync(process.execPath, [nextCli, 'build', '--webpack'], {
  stdio: 'inherit',
  env: { ...process.env, ANALYZE: 'true' },
});

if (wynik.status !== 0) {
  console.error('\n❌ Build z analizatorem nie powiódł się.');
  process.exit(wynik.status ?? 1);
}

console.log('\n📊 Raport bundla: .next/analyze/client.html (oraz *-edge.html)');
