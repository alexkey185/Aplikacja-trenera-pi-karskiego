import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

// ═══════════════════════════════════════════════════════════════
// Dodaje fikcyjnych zawodników do wskazanej drużyny.
//
// Po co osobny skrypt: dane demo w aplikacji tworzy `ensureDemoSeeded()`,
// ale ona dotyczy wyłącznie konta demo. Trener chciał zobaczyć listę
// obecności na prawdziwej drużynie („KS Wielopole 2014”), więc dopisujemy
// zawodników kluczem service-role — bez dotykania polityk RLS.
//
// Skrypt jest IDEMPOTENTNY: pomija zawodników, którzy już są w drużynie
// (imię + nazwisko, bez względu na wielkość liter i spacje), a numer
// z koszulki bierze tylko wtedy, gdy jest wolny (baza ma unikalny numer
// w obrębie drużyny). Można go więc uruchomić drugi raz bez skutków.
//
// Użycie:
//   node scripts/dodaj-fikcyjnych-zawodnikow.mjs "KS Wielopole 2014"
//   node scripts/dodaj-fikcyjnych-zawodnikow.mjs "KS Wielopole 2014" --dry-run
// ═══════════════════════════════════════════════════════════════

const envPath = path.join(process.cwd(), '.env.local');
const env = {};
fs.readFileSync(envPath, 'utf-8')
  .split('\n')
  .forEach((line) => {
    const [key, ...values] = line.split('=');
    if (key && values.length > 0) env[key.trim()] = values.join('=').trim();
  });

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('❌ Brak NEXT_PUBLIC_SUPABASE_URL lub SUPABASE_SERVICE_ROLE_KEY w .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const argumenty = process.argv.slice(2);
const dryRun = argumenty.includes('--dry-run');
const nazwaDruzyny = argumenty.find((a) => !a.startsWith('--')) ?? 'KS Wielopole 2014';

/** Rocznik z nazwy drużyny („KS Wielopole 2014” → 2014); brak = null. */
function rocznikZNazwy(nazwa) {
  const trafienie = nazwa.match(/(19|20)\d{2}/);
  return trafienie ? Number(trafienie[0]) : null;
}

const ROCZNIK = rocznikZNazwy(nazwaDruzyny);

/**
 * Fikcyjni zawodnicy — imiona i nazwiska celowo nie powtarzają nikogo
 * z istniejącej kadry, żeby po dodaniu od razu było widać, kto jest nowy.
 */
const ZAWODNICY = [
  { imie: 'Adam', nazwisko: 'Wiśniewski', pozycja: 'Bramkarz', numer: 1 },
  { imie: 'Bartek', nazwisko: 'Lewandowski', pozycja: 'Obrońca', numer: 4 },
  { imie: 'Cezary', nazwisko: 'Mazur', pozycja: 'Obrońca', numer: 5 },
  { imie: 'Dawid', nazwisko: 'Krawczyk', pozycja: 'Obrońca', numer: 6 },
  { imie: 'Emil', nazwisko: 'Sikora', pozycja: 'Pomocnik', numer: 7 },
  { imie: 'Filip', nazwisko: 'Dąbrowski', pozycja: 'Pomocnik', numer: 8 },
  { imie: 'Hubert', nazwisko: 'Zieliński', pozycja: 'Napastnik', numer: 9 },
  { imie: 'Gracjan', nazwisko: 'Piotrowski', pozycja: 'Pomocnik', numer: 10 },
  { imie: 'Igor', nazwisko: 'Kamiński', pozycja: 'Napastnik', numer: 11 },
  { imie: 'Kacper', nazwisko: 'Szymański', pozycja: 'Pomocnik', numer: 14 },
];

const klucz = (imie, nazwisko) =>
  `${String(imie).trim().toLowerCase()} ${String(nazwisko).trim().toLowerCase()}`.replace(/\s+/g, ' ');

async function znajdzDruzyne() {
  const dokladnie = await supabase
    .from('druzyny')
    .select('id, nazwa, rocznik')
    .eq('nazwa', nazwaDruzyny)
    .maybeSingle();

  if (dokladnie.error) throw dokladnie.error;
  if (dokladnie.data) return dokladnie.data;

  // Fallback: nazwa wpisana inną wielkością liter / z dodatkową spacją.
  const poPodobienstwie = await supabase
    .from('druzyny')
    .select('id, nazwa, rocznik')
    .ilike('nazwa', nazwaDruzyny.replace(/\s+/g, ' ').trim())
    .limit(2);

  if (poPodobienstwie.error) throw poPodobienstwie.error;
  if (!poPodobienstwie.data || poPodobienstwie.data.length === 0) return null;
  if (poPodobienstwie.data.length > 1) {
    throw new Error(`Nazwa „${nazwaDruzyny}” pasuje do kilku drużyn — podaj dokładną nazwę.`);
  }
  return poPodobienstwie.data[0];
}


async function main() {
  console.log(`🔍 Szukam drużyny: ${nazwaDruzyny}`);
  const druzyna = await znajdzDruzyne();

  if (!druzyna) {
    console.error(`❌ Nie znalazłem drużyny „${nazwaDruzyny}”.`);
    process.exit(1);
  }

  console.log(`✅ Drużyna: ${druzyna.nazwa} (ID: ${druzyna.id})`);

  const { data: istniejacy, error: errListy } = await supabase
    .from('zawodnicy')
    .select('id, imie, nazwisko, numer')
    .eq('druzyna_id', druzyna.id);

  if (errListy) throw errListy;

  const zajeteKlucze = new Set(istniejacy.map((z) => klucz(z.imie, z.nazwisko)));
  const zajeteNumery = new Set(istniejacy.map((z) => z.numer).filter((n) => n != null));

  const doDodania = [];
  const pominiete = [];

  for (const zawodnik of ZAWODNICY) {
    if (zajeteKlucze.has(klucz(zawodnik.imie, zawodnik.nazwisko))) {
      pominiete.push(`${zawodnik.imie} ${zawodnik.nazwisko} — już jest w drużynie`);
      continue;
    }

    const numer = zajeteNumery.has(zawodnik.numer) ? null : zawodnik.numer;
    if (numer === null) {
      pominiete.push(
        `${zawodnik.imie} ${zawodnik.nazwisko} — numer ${zawodnik.numer} zajęty, dodam bez numeru`,
      );
    } else {
      zajeteNumery.add(numer);
    }

    doDodania.push({
      imie: zawodnik.imie,
      nazwisko: zawodnik.nazwisko,
      rocznik: druzyna.rocznik ?? ROCZNIK,
      pozycja: zawodnik.pozycja,
      numer,
      kontakt_rodzica: null,
      notatki: 'Zawodnik fikcyjny — dodany do testów',
      druzyna_id: druzyna.id,
    });
  }

  if (pominiete.length > 0) {
    console.log('\n⏭️  Uwagi:');
    pominiete.forEach((p) => console.log(`   • ${p}`));
  }

  if (doDodania.length === 0) {
    console.log('\n🎉 Nic do dodania — wszyscy fikcyjni zawodnicy już są w drużynie.');
    return;
  }

  if (dryRun) {
    console.log(`\n🧪 --dry-run: dodałbym ${doDodania.length} zawodników:`);
    doDodania.forEach((z) =>
      console.log(`   • ${z.imie} ${z.nazwisko} · ${z.pozycja} · nr ${z.numer ?? '—'}`),
    );
    return;
  }

  const { data: dodani, error } = await supabase
    .from('zawodnicy')
    .insert(doDodania)
    .select('id, imie, nazwisko, numer');

  if (error) throw error;

  console.log(`\n✅ Dodano ${dodani.length} zawodników:`);
  dodani.forEach((z) =>
    console.log(`   • ${z.imie} ${z.nazwisko} · nr ${z.numer ?? '—'} (ID: ${z.id})`),
  );
  console.log(`\n👥 Kadra „${druzyna.nazwa}” liczy teraz ${istniejacy.length + dodani.length} osób.`);
}

main().catch((err) => {
  console.error('❌ Nieoczekiwany błąd:', err.message ?? err);
  process.exit(1);
});
