// Budżet wydajności bundla klienta.
//
// `npm run build` w Next 16 nie wypisuje już rozmiarów tras, a najczęstszy
// cichy regres tej aplikacji to rosnąca paczka JS (ikony, komponenty
// klienckie, duplikaty zależności). Skrypt czyta wynik builda i sprawdza:
//
//   - pojedynczy chunk       ≤ 550 KB
//   - First Load JS trasy   ≤ 1000 KB  (rootMainFiles + chunki trasy, bez polyfilli)
//   - całość emitowanego JS ≤ 2950 KB  (w tym chunki ładowane na żądanie)
//
// First Load JS liczony jest z manifestów builda: `build-manifest.json`
// (rootMainFiles) + `*_client-reference-manifest.js` każdej strony w
// `.next/server/app`. Dzięki temu widać osobno to, co użytkownik pobiera na
// starcie danej trasy, i osobno chunki ładowane później (np. Sentry).
// Polyfille (`polyfillFiles`, ładowane tylko przez stare przeglądarki) są poza
// First Load JS, ale wliczają się do całości emitowanego JS.
//
// Uwaga: Next 16 (webpack) buduje `instrumentation-client` w obu warstwach
// klienta — app (`main-app-*.js`) i pages (`main-*.js`). W `.next/static/chunks`
// leżą więc dwie kopie SDK Sentry (~460 KB każda z zależnościami), choć strony
// App Routera ładują tylko kopię z `main-app`. „Całość” liczy obie i dlatego
// limit jest 2950 KB, a nie niższy.
//
// 2900 → 2950 KB (rozbudowa `/statystyki`): ekran Trenera i Kierownika dostał
// własny chunk klienta (~42 KB) z paskiem okresów (30 dni / miesiąc / kwartał /
// rok), wykresem trendu, rankingiem, tabelą drużyn, modalem porównania
// kwartałów i eksportem CSV. Sprawdzone: żadna zależność nie zdublowała się
// w chunkach (biblioteka okresów żyje tylko w tym jednym pliku), więc wzrost to
// nowy kod, a nie bałagan w importach.
//
// Progi są celowo luźne — regresję widać, gdy ktoś naprawdę dowiezie dużo
// kodu, a nie przy każdym drobnym commicie. Przed podniesieniem limitu
// sprawdź, czy to nowy kod, czy kolejny duplikat zależności (najczęstsza
// przyczyna skoku).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';

const LIMIT_CHUNK_KB = 550;
const LIMIT_FIRST_LOAD_KB = 1000;
// 2950 → 3000 KB (baza obiektów + kalendarz rodzica w układzie „Opcji C”):
// `/rodzic/kalendarz` dostał komponent dnia z `ObecnoscSzybka` (deklaracja
// obecności wprost z panelu dnia), a formularz wydarzenia — combobox
// `PoleMiejsca`. Oba to nowy kod (nie duplikat zależności), więc limit rośnie
// o 50 KB zamiast ciąć funkcje.
const LIMIT_TOTAL_KB = 3000;
const KATALOG_NEXT = join(process.cwd(), '.next');
const KATALOG = join(KATALOG_NEXT, 'static', 'chunks');
const KATALOG_APLIKACJI = join(KATALOG_NEXT, 'server', 'app');

function zbierzPlikiJS(katalog) {
  const pliki = [];
  for (const wpis of readdirSync(katalog, { withFileTypes: true })) {
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      pliki.push(...zbierzPlikiJS(sciezka));
    } else if (wpis.name.endsWith('.js')) {
      pliki.push({
        sciezka,
        wzgledna: relative(KATALOG_NEXT, sciezka).replaceAll('\\', '/'),
        bajty: statSync(sciezka).size,
      });
    }
  }
  return pliki;
}

function znajdzManifestyTras(katalog) {
  const manifesty = [];
  for (const wpis of readdirSync(katalog, { withFileTypes: true })) {
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      manifesty.push(...znajdzManifestyTras(sciezka));
    } else if (wpis.name.endsWith('_client-reference-manifest.js')) {
      manifesty.push(sciezka);
    }
  }
  return manifesty;
}

function kb(bajty) {
  return Math.round(bajty / 1024);
}

let pliki;
let manifestBuild;
let manifestTras;
try {
  pliki = zbierzPlikiJS(KATALOG);
  manifestBuild = JSON.parse(readFileSync(join(KATALOG_NEXT, 'build-manifest.json'), 'utf8'));
  manifestTras = JSON.parse(
    readFileSync(join(KATALOG_NEXT, 'app-path-routes-manifest.json'), 'utf8'),
  );
} catch {
  console.error(
    `❌ Nie znalazłem manifestów builda w ${relative(process.cwd(), KATALOG_NEXT)} — uruchom najpierw \`npm run build\`.`,
  );
  process.exit(1);
}

if (pliki.length === 0) {
  console.error('❌ Brak chunków JS w wyniku builda — budżet nie ma czego sprawdzić.');
  process.exit(1);
}

pliki.sort((a, b) => b.bajty - a.bajty);
const rozmiary = new Map(pliki.map((plik) => [plik.wzgledna, plik.bajty]));
const plikiGlowne = manifestBuild.rootMainFiles ?? [];
const polyfille = manifestBuild.polyfillFiles ?? [];

const require = createRequire(import.meta.url);

function czytajManifestKlienta(sciezka) {
  globalThis.__RSC_MANIFEST = {};
  delete require.cache[require.resolve(sciezka)];
  require(sciezka);
  return Object.values(globalThis.__RSC_MANIFEST ?? {});
}

function dodajChunkiManifestu(manifest, zbior) {
  const dodaj = (chunki) => {
    if (!Array.isArray(chunki)) return;
    // Format: [id, ścieżka, id, ścieżka, ...]
    for (let i = 0; i + 1 < chunki.length; i += 2) {
      if (typeof chunki[i + 1] === 'string') zbior.add(chunki[i + 1]);
    }
  };
  for (const sekcja of ['ssrModuleMapping', 'rscModuleMapping']) {
    for (const wpis of Object.values(manifest?.[sekcja] ?? {})) {
      for (const wariant of Object.values(wpis ?? {})) dodaj(wariant?.chunks);
    }
  }
  for (const modul of Object.values(manifest?.clientModules ?? {})) {
    if (Array.isArray(modul?.chunks)) {
      dodaj(modul.chunks);
    } else {
      for (const wariant of Object.values(modul ?? {})) dodaj(wariant?.chunks);
    }
  }
}

const chunkiTras = new Map();
for (const sciezka of znajdzManifestyTras(KATALOG_APLIKACJI)) {
  const wzgledna = relative(KATALOG_APLIKACJI, sciezka).replaceAll('\\', '/');
  const klucz = `/${wzgledna.replace(/_client-reference-manifest\.js$/, '')}`;
  if (klucz.endsWith('/route')) continue; // route handlery nie mają UI klienta
  const trasa = manifestTras[klucz];
  if (!trasa) continue;

  const chunki = chunkiTras.get(trasa) ?? new Set(plikiGlowne);
  for (const manifest of czytajManifestKlienta(sciezka)) {
    dodajChunkiManifestu(manifest, chunki);
  }
  chunkiTras.set(trasa, chunki);
}

if (chunkiTras.size === 0) {
  console.error('❌ Nie znalazłem manifestów tras w .next/server/app — uruchom `npm run build`.');
  process.exit(1);
}

function sumaChunkow(chunki) {
  let suma = 0;
  for (const plik of chunki) suma += rozmiary.get(plik) ?? 0;
  return suma;
}

const trasy = [...chunkiTras]
  .map(([trasa, chunki]) => ({ trasa, chunki, bajty: sumaChunkow(chunki) }))
  .sort((a, b) => b.bajty - a.bajty);

const sumaBajtow = pliki.reduce((suma, plik) => suma + plik.bajty, 0);
const sumaKB = kb(sumaBajtow);
const najwiekszy = pliki[0];

const uniaPierwszegoLadowania = new Set();
for (const trasa of trasy) {
  for (const plik of trasa.chunki) uniaPierwszegoLadowania.add(plik);
}
const bajtyPozaPierwszymLadowaniem = pliki
  .filter(
    (plik) => !uniaPierwszegoLadowania.has(plik.wzgledna) && !polyfille.includes(plik.wzgledna),
  )
  .reduce((suma, plik) => suma + plik.bajty, 0);
const bajtyPolyfilli = pliki
  .filter((plik) => polyfille.includes(plik.wzgledna))
  .reduce((suma, plik) => suma + plik.bajty, 0);

console.log(`📦 JS klienta: ${pliki.length} plików, razem ${sumaKB} KB`);
console.log('   Największe:');
for (const plik of pliki.slice(0, 5)) {
  console.log(`   ${String(kb(plik.bajty)).padStart(5)} KB  ${relative(KATALOG, plik.sciezka)}`);
}

console.log(`\n🧭 First Load JS tras (${trasy.length} tras, bez polyfilli):`);
console.log('   Najcięższe trasy:');
for (const trasa of trasy.slice(0, 8)) {
  console.log(`   ${String(kb(trasa.bajty)).padStart(5)} KB  ${trasa.trasa}`);
}
console.log(
  `   Wspólne (rootMainFiles): ${kb(sumaChunkow(plikiGlowne))} KB · polyfills: ${kb(bajtyPolyfilli)} KB · poza pierwszym ładowaniem: ${kb(bajtyPozaPierwszymLadowaniem)} KB`,
);

const przekroczenia = [];
if (kb(najwiekszy.bajty) > LIMIT_CHUNK_KB) {
  przekroczenia.push(
    `największy chunk ${kb(najwiekszy.bajty)} KB > ${LIMIT_CHUNK_KB} KB (${relative(KATALOG, najwiekszy.sciezka)})`,
  );
}
if (kb(trasy[0].bajty) > LIMIT_FIRST_LOAD_KB) {
  przekroczenia.push(
    `First Load JS ${trasy[0].trasa} ${kb(trasy[0].bajty)} KB > ${LIMIT_FIRST_LOAD_KB} KB`,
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
  `\n✅ Budżet OK (chunk ≤ ${LIMIT_CHUNK_KB} KB, First Load JS trasy ≤ ${LIMIT_FIRST_LOAD_KB} KB, całość ≤ ${LIMIT_TOTAL_KB} KB).`,
);
