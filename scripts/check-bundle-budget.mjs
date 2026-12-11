// Budżet wydajności bundla klienta.
//
// `npm run build` nie mówi nic o tym, czy paczka JS nie urosła — a to
// najczęstszy cichy regres tej aplikacji (rośnie liczba ikon i komponentów
// klienckich). Skrypt czyta wynik builda i porównuje go z budżetem;
// przekroczenie kończy się kodem 1, więc CI (i Vercel) dowie się pierwsze.
//
// Budżet jest celowo luźny (2026-12-11: 2855 KB / max 367 KB):
//   - pojedynczy chunk  ≤ 550 KB  (dziś 367 KB — największy to klient Supabase)
//   - całość JS klienta ≤ 3,0 MB  (dziś ~2,8 MB)
// Liczby powyżej pochodzą z `npm run check:budget` po buildzie `ca1f9c6` —
// przed podniesieniem limitu sprawdź, czy to naprawdę nowy kod, czy kolejny
// duplikat zależności (najczęstsza przyczyna skoku).
// Regresję widać dopiero, gdy ktoś naprawdę dowiezie dużo kodu — nie przy
// każdym drobnym commicie.
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const LIMIT_CHUNK_KB = 550;
const LIMIT_TOTAL_KB = 3000;
const KATALOG = join(process.cwd(), '.next', 'static', 'chunks');

function zbierzPlikiJS(katalog) {
  const pliki = [];
  for (const wpis of readdirSync(katalog, { withFileTypes: true })) {
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      pliki.push(...zbierzPlikiJS(sciezka));
    } else if (wpis.name.endsWith('.js')) {
      pliki.push({ sciezka, bajty: statSync(sciezka).size });
    }
  }
  return pliki;
}

function kb(bajty) {
  return Math.round(bajty / 1024);
}

let pliki;
try {
  pliki = zbierzPlikiJS(KATALOG);
} catch {
  console.error(`❌ Nie znalazłem ${relative(process.cwd(), KATALOG)} — uruchom najpierw \`npm run build\`.`);
  process.exit(1);
}

if (pliki.length === 0) {
  console.error('❌ Brak chunków JS w wyniku builda — budżet nie ma czego sprawdzić.');
  process.exit(1);
}

pliki.sort((a, b) => b.bajty - a.bajty);
const sumaKB = kb(pliki.reduce((suma, plik) => suma + plik.bajty, 0));
const najwiekszy = pliki[0];

console.log(`📦 JS klienta: ${pliki.length} plików, razem ${sumaKB} KB`);
console.log('   Największe:');
for (const plik of pliki.slice(0, 5)) {
  console.log(`   ${String(kb(plik.bajty)).padStart(5)} KB  ${relative(KATALOG, plik.sciezka)}`);
}

const przekroczenia = [];
if (kb(najwiekszy.bajty) > LIMIT_CHUNK_KB) {
  przekroczenia.push(
    `największy chunk ${kb(najwiekszy.bajty)} KB > ${LIMIT_CHUNK_KB} KB (${relative(KATALOG, najwiekszy.sciezka)})`,
  );
}
if (sumaKB > LIMIT_TOTAL_KB) {
  przekroczenia.push(`całość ${sumaKB} KB > ${LIMIT_TOTAL_KB} KB`);
}

if (przekroczenia.length > 0) {
  console.error('\n❌ Budżet wydajności przekroczony:');
  for (const powod of przekroczenia) console.error(`   • ${powod}`);
  console.error('\n   Zmniejsz chunk albo świadomie podnieś limit w scripts/check-bundle-budget.mjs.');
  process.exit(1);
}

console.log(
  `\n✅ Budżet OK (chunk ≤ ${LIMIT_CHUNK_KB} KB, całość ≤ ${LIMIT_TOTAL_KB} KB).`,
);
