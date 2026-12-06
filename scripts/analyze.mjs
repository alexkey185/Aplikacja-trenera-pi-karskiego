// Build z włączonym analizatorem bundla (`npm run analyze`).
//
// `ANALYZE=true next build` nie działa na Windowsie (cmd nie zna składni
// `VAR=wartość polecenie`), dlatego ustawiamy zmienną tutaj i uruchamiamy
// ten sam build, co `npm run build`. Raport (HTML) ląduje w `.next/analyze/`.
import { spawnSync } from 'node:child_process';

const wynik = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['next', 'build', '--webpack'],
  {
    stdio: 'inherit',
    env: { ...process.env, ANALYZE: 'true' },
    shell: process.platform === 'win32',
  },
);

if (wynik.status !== 0) {
  console.error('\n❌ Build z analizatorem nie powiódł się.');
  process.exit(wynik.status ?? 1);
}

console.log('\n📊 Raport bundla: .next/analyze/client.html (oraz *-edge.html)');
