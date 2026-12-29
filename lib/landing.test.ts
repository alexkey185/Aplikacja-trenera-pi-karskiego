import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik publicznego landingu `/` (rewrite → `public/talent-landing-v10-intro.html`).
 *
 * Landing nie jest stroną Next.js, więc zmiany treści, CTA i makiet telefonów
 * nie przechodzą przez typy ani komponenty. Ten test pilnuje najważniejszych
 * obietnic strony: aktualnych tekstów, jedynego głównego CTA do `/demo`,
 * braku zapisów na testy i zewnętrznych trackerów oraz jasnych makiet
 * z interaktywną frekwencją i pływającą nawigacją.
 */

const KORZEN = process.cwd();
const html = readFileSync(join(KORZEN, 'public', 'talent-landing-v10-intro.html'), 'utf8');

const bezTagow = (fragment: string) =>
  fragment
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe('publiczny landing', () => {
  it('hero ma nowy nagłówek, opis i jedyne główne CTA do demo', () => {
    const h1 = html.match(/<h1 id="h1">([\s\S]*?)<\/h1>/)?.[1] ?? '';

    expect(bezTagow(h1)).toBe('Twoja drużyna, Twoje zasady.');
    expect(html).toContain(
      'talent. to aplikacja dla trenerów — nie tylko piłki nożnej. Kadra, kalendarz i frekwencja w jednym miejscu, a statystyki liczą się same. Rodzic dostaje link zaproszenia, widzi plan i deklaruje obecność dziecka jednym kliknięciem.'
    );
    expect(html).not.toMatch(/Dołącz do testów|Zapisz się na testy|na czas testów|auth\/sign-up/i);
    expect(html).not.toContain('Za darmo na czas testów');
    expect(html).toContain('class="btn main" href="/demo">Zobacz demo bez logowania →</a>');
    expect(html).toContain('class="btn main" href="/demo">Zobacz demo →</a>');

    // Główne CTA: pełne zielone tło, ciemny pogrubiony napis, rozmiar px-7 py-3.5 text-base i glow.
    expect(html).toMatch(
      /\.btn\.main\{[^}]*padding:14px 28px[^}]*font-size:16px[^}]*font-weight:700[^}]*box-shadow:[^}]*rgba\(74,222,128,\.22\)/
    );
    expect(html).toMatch(/\.btn\.main:hover\{[^}]*box-shadow:[^}]*rgba\(74,222,128,\.45\)/);
  });

  it('ekran statystyk ma ciemny wariant makiety telefonu z paletą aplikacji', () => {
    expect(html).toContain('<div class="ph" id="ph">');
    expect(html).toMatch(/\.ph\.dark\{[^}]*background:#020617/);
    expect(html).toMatch(/\.ph\.dark \.scr\{[^}]*background:#020617/);
    expect(html).toMatch(/\.ph\.dark \.rw\{[^}]*background:#0f172a/);
    expect(html).toMatch(/\.ph\.dark \.seg\{[^}]*background:#0f172a/);
    expect(html).toMatch(/\.ph\.dark \.av b\{[^}]*color:#4ade80/);
    expect(html).toContain('$("ph").classList.toggle("dark",k===2);');
  });

  it('kadra i kalendarz mają aktualne opisy oraz jasne, interaktywne makiety', () => {
    expect(html).toContain('<h2 id="h2a">Każdy zawodnik w jednym miejscu.</h2>');
    expect(html).toContain(
      'Rocznik, pozycja i kropki frekwencji z ostatnich treningów — zielona to obecność, czerwona nieobecność. Od razu widzisz, kto regularnie trenuje, a kto ostatnio wypada z rytmu. Całą kadrę wczytasz z pliku, a jasny motyw sprawia, że listę wygodnie czytasz nawet w pełnym słońcu na boisku.'
    );
    expect(html).toContain(
      'Frekwencja drużyny: <b id="rp">0%</b>. Kliknij kropkę w telefonie, żeby zmienić obecność.'
    );

    expect(html).toContain('Cały miesiąc na jednym ekranie.');
    expect(html).not.toContain('Cały tydzień na jednym ekranie.');
    expect(html).toContain(
      'Treningi, mecze i turnieje w jednym kalendarzu — każde wydarzenie ma swój kolor, a całą serię dodasz i zmienisz za jednym razem. Łatwo zaznaczysz też przerwy świąteczne, ferie i wakacje, żeby nie zaburzały statystyk. Każda zmiana jest od razu widoczna w kalendarzu rodzica.'
    );
    expect(html).not.toContain('wyeksportujesz do PDF');

    // Telefon w jasnym motywie, białe kafelki, inicjały, niebieska ikonka rodzica i pełne kropki.
    expect(html).toMatch(/\.ph\{[^}]*background:#f8fafc/);
    expect(html).toMatch(/\.scr\{[^}]*background:#f8fafc/);
    expect(html).toMatch(/\.rw\{[^}]*background:#fff/);
    expect(html).toContain('.ini{');
    expect(html).toMatch(/\.par\{[^}]*color:#2563eb/);
    expect(html).toContain('.d[aria-pressed=true]{background:var(--g)}');

    // Pływająca nawigacja jak w aplikacji: cztery zakładki i „Więcej” (arkusz z resztą).
    const nawigacja = html.match(/<div class="tb"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(bezTagow(nawigacja)).toBe('Pulpit Kadra Kalendarz Statystyki Więcej');
    expect(html).toMatch(/\.tb\{[^}]*border-radius:999px/);

    // Makieta kalendarza idzie za prawdziwą datą: bieżący miesiąc w nagłówku,
    // „dziś” z dzisiejszym dniem tygodnia i dzisiejsza komórka w zielonym kółku.
    // Wcześniej stały tu na sztywno „Grudzień 2026” i „dziś: czwartek 3”.
    expect(html).toContain('<b id="mth"></b><span id="dzn"></span>');
    expect(html).toContain('const DZ=new Date(),RR=DZ.getFullYear(),MM=DZ.getMonth(),DN=DZ.getDate();');
    expect(html).toContain('toLocaleDateString("pl-PL",{month:"long",year:"numeric"})');
    expect(html).toContain('toLocaleDateString("pl-PL",{weekday:"long"})');
    expect(html).toContain('(n===DN&&!o?" t":"")');
    expect(html).not.toContain('Grudzień 2026');
    expect(html).not.toContain('dziś: czwartek 3');

    // Przerwa świąteczna 24–31 grudnia wyróżniona na pomarańczowo — tylko w grudniu.
    expect(html).toContain('<div class="brkl"><i></i>Przerwa świąteczna</div>');
    expect(html).toContain('.c.brk{');
    expect(html).toContain('const brk=!o&&MM===11&&n>=24&&n!==DN;let e="";');
    expect(html).toContain('document.querySelector(".brkl").style.display=MM===11?"":"none";');
    expect(html).toContain('<i style="background:var(--g)"></i>Trening');
    expect(html).toContain('<i style="background:var(--y)"></i>Mecz');
    expect(html).toContain('<i style="background:var(--b)"></i>Turniej');

    // Interaktywność kropek pozostaje podpięta pod procent frekwencji.
    expect(html).toContain('$("rl").addEventListener("click"');
    expect(html).toContain('a[b.dataset.j]^=1');
    expect(html).toContain('rpu()');
  });

  it('sekcja danych i FAQ nie odwołują się już do testów, numeru ani WhatsAppa', () => {
    expect(html).not.toContain('Szukam trenerów do testów');
    expect(html).not.toContain('class="who"');
    expect(html).not.toContain('W zamian za darmowy dostęp');
    expect(html).toContain(
      '<div><b>Tylko potrzebne dane</b><p>Imię i nazwisko, rocznik, pozycja i obecność. Bez zbędnych informacji.</p></div>'
    );

    const odpowiedzi = [
      'Korzystanie z aplikacji jest bezpłatne — zarówno dla trenera, jak i dla rodziców. Bez podpinania karty i ukrytych opłat.',
      'Na telefonie i komputerze, w przeglądarce — w motywie jasnym lub ciemnym. Możesz dodać ją do ekranu głównego telefonu, bez sklepu z aplikacjami.',
      'Tak. Trener zaprasza rodzica z karty zawodnika — linkiem wysłanym przez komunikator albo e-mailem (ważnym 7 dni). Po zalogowaniu rodzic widzi wyłącznie swoje dziecko: plan zajęć i meczów, jego frekwencję oraz szybkie potwierdzanie obecności. Aplikacji nie trzeba instalować ze sklepu — wystarczy dodać ją do ekranu głównego telefonu.',
      'Jednym kliknięciem: „Obecny” albo „Nieobecny” z powodem (choroba, wyjazd, sprawy rodzinne, inne). Decyzję można zmienić w dowolnym momencie przed rozpoczęciem zajęć — trener zawsze widzi aktualny stan bez przekopywania się przez wiadomości w komunikatorze i dostaje powiadomienie na telefon.',
      'Imię i nazwisko, rocznik, pozycja i obecność na zajęciach. Szczegóły opisuje polityka prywatności.',
    ];
    for (const odpowiedz of odpowiedzi) expect(html).toContain(odpowiedz);

    expect(html).not.toMatch(/WhatsApp/i);
    expect(html).not.toMatch(/\bnumer\b/i);
    expect(html).not.toMatch(/\bPDF\b/i);

    // Informacja o przerwie świątecznej i ferie są w opisie, a nie tylko w grafice.
    expect(html).toContain('przerwy świąteczne, ferie i wakacje');
    expect(html).toContain('Twoja drużyna, Twoje zasady.');
    expect(html).toContain(
      'Sprawdź demo w minutę i zobacz, jak łatwo prowadzić drużynę bez kartki i wiadomości rozsypanych po grupach.'
    );
  });

  it('landing nie ładuje zewnętrznych trackerów, a linki prawne i demo są lokalne', () => {
    expect(html).not.toMatch(/<script[^>]*\bsrc=/i);
    expect(html).not.toMatch(/<link[^>]*href="https?:/i);
    expect(html).not.toMatch(
      /googletagmanager|google-analytics|gtag\(|facebook\.net|hotjar|plausible|umami|matomo|sentry/i
    );
    expect(html).toContain('href="/demo"');
    expect(html).toContain('href="/prywatnosc"');
    expect(html).toContain('href="/regulamin"');
    expect(html).toContain('href="#faq"');
  });
});
