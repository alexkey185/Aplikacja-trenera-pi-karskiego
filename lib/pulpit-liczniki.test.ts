import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik miejsca, w którym pulpit pokazuje frekwencję.
 *
 * Ustalenie z trenerem: przy wydarzeniu mają być DWIE małe plakietki —
 * zielona fajka + liczba obecnych i czerwony krzyżyk + liczba nieobecnych —
 * a nie słowny zapis „Ob.: 1 Nieob.: 2”, który rozpychał kafelek w modalu dnia.
 * Liczniki żyją więc wyłącznie na listach („Nadchodzące” na desktopie, tydzień
 * i „Nadchodzące” na telefonie), a kafelek wydarzenia ich nie dubluje.
 *
 * Test czyta źródła, bo komponentów nie da się tu wyrenderować (vitest chodzi
 * w środowisku `node`, bez DOM). Chodzi o to, żeby kolejny refaktor nie
 * przywrócił słownych liczników po cichu.
 */

const liczniki = readFileSync(join('components', 'dashboard', 'LicznikiObecnosci.tsx'), 'utf8');
const eventCard = readFileSync(join('components', 'EventCard.tsx'), 'utf8');
const modalDnia = readFileSync(join('components', 'ModalDnia.tsx'), 'utf8');
const panelBoczny = readFileSync(
  join('app', '(app)', 'dashboard', 'desktop', 'PanelBocznyDesktop.tsx'),
  'utf8',
);
const stopkaMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx'),
  'utf8',
);
const tydzienMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx'),
  'utf8',
);
const dashboardMobile = readFileSync(
  join('app', '(app)', 'dashboard', 'DashboardMobile.tsx'),
  'utf8',
);
const dashboardClient = readFileSync(
  join('app', '(app)', 'dashboard', 'dashboardClient.tsx'),
  'utf8',
);
const pulpitPage = readFileSync(join('app', '(app)', 'dashboard', 'page.tsx'), 'utf8');
const pigulaDeklaracji = readFileSync(
  join('components', 'dashboard', 'PigulkaDeklaracji.tsx'),
  'utf8',
);

describe('liczniki frekwencji na pulpicie', () => {
  it('plakietki to fajka i krzyżyk, a nie słowne „Ob.: / Nieob.:”', () => {
    expect(liczniki).toMatch(/import \{ Check, X \} from 'lucide-react'/);
    // W komentarzu wolno przytoczyć stary zapis, ale w JSX ma go nie być.
    expect(liczniki).not.toMatch(/>Ob\.:/);
    expect(liczniki).not.toMatch(/>Nieob\.:/);
    // Same cyfry nic nie mówią czytnikowi ekranu — pełne zdanie idzie w aria-label.
    expect(liczniki).toMatch(/role="img"/);
    expect(liczniki).toMatch(/aria-label=\{tekst\}/);
    expect(liczniki).toMatch(/etykietaLicznika\('obecny'/);
  });

  it('plakietka jest jednolinijkowa i pomija połowę z zerem', () => {
    // Dwie plakietki w kolumnie piętrzyły się jedna pod drugą i puchła od nich
    // cała karta „Nadchodzące”. Kompaktowa forma to JEDEN poziomy wiersz.
    expect(liczniki).not.toMatch(/flex-col/);
    expect(liczniki).toMatch(/whitespace-nowrap/);
    expect(liczniki).toMatch(/if \(obecni <= 0 && nieobecni <= 0\) return null/);
    expect(liczniki).toMatch(/obecni > 0 &&/);
  });

  it('liczniki wydarzenia znikają, gdy nie ma danych o obecności', () => {
    // `obecnoscWydarzenia` zwraca null dla braku wpisu, samych zer i śmieci —
    // wtedy nie renderujemy „0/0”, bo to sugerowałoby zerową frekwencję.
    expect(liczniki).toMatch(/obecnoscWydarzenia/);
    expect(liczniki).toMatch(/if \(!obecnosc\) return null/);
  });

  it('kafelek wydarzenia w modalu dnia nie pokazuje liczników', () => {
    expect(eventCard).not.toMatch(/stats/);
    expect(modalDnia).not.toMatch(/stats/);
  });

  it('„Nadchodzące” na desktopie i na telefonie mają plakietki', () => {
    expect(panelBoczny).toMatch(/<LicznikiWydarzenia stats=\{stats\} id=\{trening\.id\} \/>/);
    expect(stopkaMobile).toMatch(/<LicznikiWydarzenia stats=\{stats\} id=\{trening\.id\} \/>/);
    expect(tydzienMobile).toMatch(/<LicznikiWydarzenia stats=\{stats\} id=\{trening\.id\} \/>/);
  });

  it('statystyki docierają do list z danymi pulpitu', () => {
    expect(dashboardClient).toMatch(/<PanelBocznyDesktop[\s\S]*?stats=\{stats\}/);
    expect(dashboardMobile).toMatch(/<StopkaMobile[\s\S]*?stats=\{stats\}/);
  });

  it('mapa liczników obejmuje też wydarzenia spoza bieżącego tygodnia', () => {
    // „Nadchodzące” to wydarzenia PO niedzieli bieżącego tygodnia. Gdy mapa
    // powstawała tylko z `tydzien`, karty z tej listy nie miały czym się
    // podpisać i plakietki po prostu nie było — a RPC nie zwracało wtedy
    // jeszcze kolumn `obecni` / `nieobecni`.
    expect(pulpitPage).toMatch(/\[\.\.\.tydzien, \.\.\.nadchodzace\]\.forEach/);
    expect(pulpitPage).toMatch(/druzyna_kolor, obecni, nieobecni/);
  });
});

describe('deklaracje rodziców w „Nadchodzące”', () => {
  it('pigułka ma trzy stany w kolorach: zielony, czerwony, szary', () => {
    // Ustalenie z trenerem: rodzic oznacza obecność albo nieobecność dziecka,
    // a trener widzi to w „Nadchodzące” jako pigułkę jak na ekranie obecności —
    // zielona fajka (obecny), czerwony krzyżyk (nieobecny), szary zegar
    // (jeszcze bez odpowiedzi).
    expect(pigulaDeklaracji).toMatch(/import \{ Check, Clock, X \} from 'lucide-react'/);
    expect(pigulaDeklaracji).toMatch(/bg-green-500\/10[^"]*text-ok-strong/);
    expect(pigulaDeklaracji).toMatch(/bg-red-500\/10[^"]*text-danger-soft/);
    expect(pigulaDeklaracji).toMatch(/bg-overlay-2[^"]*text-fg-muted/);
    expect(pigulaDeklaracji).toMatch(/<Clock aria-hidden="true"/);
    // Cyfry bez kontekstu nic nie mówią czytnikowi ekranu.
    expect(pigulaDeklaracji).toMatch(/role="img"/);
    expect(pigulaDeklaracji).toMatch(/aria-label=\{`Deklaracje rodziców: \$\{opis\}`\}/);
    expect(pigulaDeklaracji).toMatch(/etykietaLicznika\('obecny'/);
    expect(pigulaDeklaracji).toMatch(/etykietaLicznika\('nieobecny'/);
  });

  it('„Nadchodzące” na desktopie i na telefonie mają pigułkę z podpisem', () => {
    for (const plik of [panelBoczny, stopkaMobile]) {
      expect(plik).toMatch(/<PigulkaDeklaracji podsumowanie=\{deklaracje\[trening\.id\]\} \/>/);
      expect(plik).toMatch(/maDeklaracje\(deklaracje\[trening\.id\]\)/);
      expect(plik).toMatch(/>\s*deklaracje\s*<\/span>/);
    }
    // Tekstowy wariant zostaje tylko w kartach „Dzisiaj” — w wierszu listy
    // z pigułką frekwencji dwa różne liczniki nieobecnych myliły się.
    expect(panelBoczny).not.toMatch(/LicznikDeklaracji/);
    expect(stopkaMobile).not.toMatch(/LicznikDeklaracji/);
  });

  it('pulpit dokleja trzeci stan („bez odpowiedzi”) z kadry drużyny', () => {
    // Bez tego pigułka miałaby tylko dwa kolory — a szary stan mówi trenerowi,
    // ilu rodziców jeszcze nie odpowiedziało przed zajęciami.
    expect(pulpitPage).toMatch(/policzBezOdpowiedzi/);
    expect(pulpitPage).toMatch(/bezOdpowiedzi: policzBezOdpowiedzi\(/);
    expect(pulpitPage).toMatch(/deklaracje=\{deklaracjeZKadra\}/);
    // Kadra liczona per drużyna: „Nadchodzące” pokazują wydarzenia kilku drużyn.
    expect(pulpitPage).toMatch(/kadraDruzyny/);
    expect(pulpitPage).toMatch(/druzynaWydarzenia/);
  });

  it('deklaracje docierają do obu widoków mobilnych', () => {
    expect(dashboardMobile).toMatch(/<StopkaMobile[\s\S]*?deklaracje=\{deklaracje\}/);
  });
});

describe('pigułki reagują na zapis — trener i rodzic', () => {
  const akcjeObecnosci = readFileSync(
    join('app', '(app)', 'kalendarz', '[id]', 'obecnosc', 'actions.ts'),
    'utf8',
  );
  const akcjeRodzica = readFileSync(join('app', '(rodzic)', 'rodzic', 'actions.ts'), 'utf8');

  /** Wycinek pliku: od nagłówka funkcji do następnej deklaracji funkcji. */
  function cialoFunkcji(zrodlo: string, nazwa: string): string {
    const start = zrodlo.indexOf(`function ${nazwa}(`);
    expect(start, `brak funkcji ${nazwa}`).toBeGreaterThan(-1);
    const dalej = zrodlo.slice(start + 1);
    const koniec = dalej.search(/\n(?:export )?(?:async )?function /);
    return koniec === -1 ? dalej : dalej.slice(0, koniec);
  }

  it('tap trenera odświeża pulpit, kalendarz, statystyki i panel rodzica', () => {
    // W UI trener odhacza obecność tapnięciem, czyli przez `zapiszJednaObecnosc`.
    // Ta akcja rewalidowała wyłącznie listę obecności, więc pulpit po powrocie
    // pokazywał stare plakietki, dopóki trener nie odświeżył strony ręcznie.
    const odswiezanie = cialoFunkcji(akcjeObecnosci, 'odswiezWidoki');

    for (const trasa of [
      '/kalendarz',
      '/dashboard',
      '/statystyki',
      '/rodzic',
      '/rodzic/kalendarz',
    ]) {
      expect(odswiezanie, `brak revalidatePath('${trasa}')`).toContain(
        `revalidatePath('${trasa}')`,
      );
    }
    // Ekran obecności to trasa dynamiczna — jej rewalidacja musi zostać.
    expect(odswiezanie).toMatch(/revalidatePath\(`\/kalendarz\/\$\{treningId\}\/obecnosc`\)/);
    // Obie akcje (tap i batch) muszą iść przez wspólny helper.
    expect(cialoFunkcji(akcjeObecnosci, 'zapiszJednaObecnosc')).toContain(
      'odswiezWidoki(treningId, zawodnikId)',
    );
    expect(cialoFunkcji(akcjeObecnosci, 'zapiszObecnosc')).toContain('odswiezWidoki(treningId)');
  });

  it('oba kierunki są symetryczne: deklaracja rodzica → pulpit, tap trenera → panel rodzica', () => {
    expect(cialoFunkcji(akcjeRodzica, 'odswiezWidoki')).toContain(
      "revalidatePath('/dashboard')",
    );
    expect(cialoFunkcji(akcjeObecnosci, 'odswiezWidoki')).toContain(
      '/rodzic/dziecko/${zawodnikId}',
    );
  });

  it('pigułka deklaracji nie zmienia się od listy obecności', () => {
    // Dwie różne tabele: `deklaracje_obecnosci` (odpowiedź rodzica) i `obecnosc`
    // (odhaczenie trenera). Zapis obecności nie może ruszać deklaracji, bo
    // pigułka „deklaracje” pokazywałaby wtedy stan listy obecności.
    expect(akcjeObecnosci).not.toContain('deklaracje_obecnosci');
    expect(akcjeObecnosci).not.toContain('from(\'deklaracje');
  });
});
