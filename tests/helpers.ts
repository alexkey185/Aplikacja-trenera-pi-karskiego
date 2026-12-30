import { expect, Page } from '@playwright/test';

export const TEST_USER = {
  email: 'test@test.pl',
  password: 'Testowe123!',
};

export const TEST_ZAWODNIK = {
  imie: 'Jan',
  nazwisko: 'Testowy',
  rocznik: '2020',
  numer: '99',
};

/**
 * Loguje użytkownika testowego i czeka na dashboard.
 * Rzuca błąd jeśli logowanie się nie udało.
 */
export async function login(page: Page) {
  await page.goto('/auth/login');
  await page.fill('input[type="email"]', TEST_USER.email);
  await page.fill('input[type="password"]', TEST_USER.password);
  await page.click('button[type="submit"]');
  // `domcontentloaded`, a nie domyślne `load`: pulpit dociąga dane po hydratacji,
  // a w trybie dev pojedyncze żądanie potrafi trzymać zdarzenie `load` dłużej
  // niż limit testu, mimo że strona jest już widoczna i gotowa do klikania.
  await page.waitForURL(/dashboard/, { timeout: 15000, waitUntil: 'domcontentloaded' });
}

/**
 * Czeka aż strona się "ustabilizuje" (networkidle).
 */
export async function waitForPage(page: Page) {
  await page.waitForLoadState('networkidle');
}

/**
 * Symuluje dolną safe area (np. Home Indicator 34 px) w Chromium przez CDP.
 *
 * `env(safe-area-inset-bottom)` poza trybem PWA zwraca 0, a nadpisanie samej
 * zmiennej `--safe-bottom` nie zmienia `env()` użytego w klasach Tailwinda.
 * `Emulation.setSafeAreaInsetsOverride` ustawia prawdziwy inset, więc zarówno
 * `env()`, jak i `--safe-bottom: env(...)` w `globals.css` widzą tę wartość.
 */
export async function ustawSafeAreaDolna(page: Page, px: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: px } });
}

/**
 * Ustawia godzinę w formularzu wydarzenia.
 *
 * `TimePicker` to własny dropdown z ukrytym `input[name="godzina"]`, więc
 * `fill()` go nie obsłuży — klikamy pozycje listy godzin i minut. Lista godzin
 * jest pierwsza w DOM, minut druga, a te same wartości (`05`, `10`…) występują
 * w obu, dlatego godzina idzie przez `first()`, a minuty przez `last()`.
 */
export async function ustawGodzineWTreningu(page: Page, godzina: string): Promise<void> {
  const [godziny, minuty] = godzina.split(':');
  const picker = page.locator('input[name="godzina"]').locator('..');

  await picker.locator('button').first().click();
  await picker.locator(`button[data-value="${godziny}"]`).first().click();
  await picker.locator(`button[data-value="${minuty}"]`).last().click();

  // Zamknięcie listy: picker zamyka się na mousedown poza sobą.
  await page.locator('h1').first().click();
}

/**
 * Unikalna data w przyszłości (`RRRR-MM-DD`).
 *
 * Kalendarz blokuje drugie wydarzenie tej samej drużyny o tej samej godzinie
 * i tego samego dnia, więc testy nie mogą pracować na „dzisiaj” — wydarzenie
 * z poprzedniego uruchomienia zajęłoby slot i zapis zostałby odrzucony.
 * Formularz przyjmuje `?data=RRRR-MM-DD`, więc losujemy odległy dzień, którego
 * żadne wcześniejsze uruchomienie nie ruszyło.
 */
export function unikalnaDataPrzyszla(): string {
  const dzien = new Date(Date.UTC(2030, 0, 1));
  dzien.setUTCDate(dzien.getUTCDate() + Math.floor(Math.random() * 5000));
  return dzien.toISOString().slice(0, 10);
}

/** Dzisiejsza data w formacie `RRRR-MM-DD` (czas lokalny, jak w kalendarzu). */
export function dzisiejszaData(): string {
  return new Date().toLocaleDateString('sv-SE');
}

/** Godzina startowa testów — bieżąca, zaokrąglona w dół do 5 minut. */
export function slotTestowy(): string {
  const teraz = new Date();
  const godzina = String(teraz.getHours()).padStart(2, '0');
  const minuta = String(Math.floor(teraz.getMinutes() / 5) * 5).padStart(2, '0');
  return `${godzina}:${minuta}`;
}

/**
 * Wypełnia formularz wydarzenia, wysyła go i mówi, czy zapis się udał.
 *
 * `false` oznacza, że formularz pokazał komunikat (np. zajęta godzina) i nie
 * przekierował do kalendarza — dla wołającego to informacja, nie błąd.
 */
export async function dodajWydarzenie(
  page: Page,
  opcje: {
    data: string;
    slot: string;
    miejsce: string;
    typ: 'Trening' | 'Trening motoryczny' | 'Mecz';
    /** Nazwa rywala — domyślnie stała, żeby testy bez meczu jej nie potrzebowały. */
    przeciwnik?: string;
    /** Mecz na wyjeździe (domyślnie u siebie). */
    wyjazd?: boolean;
  },
): Promise<boolean> {
  await page.goto(`/kalendarz/nowy?data=${opcje.data}`);
  await waitForPage(page);

  await page.getByRole('button', { name: /Typ wydarzenia/ }).click();
  await page.getByRole('button', { name: opcje.typ, exact: true }).click();

  await page.fill('input[name="miejsce"]', opcje.miejsce);
  if (opcje.typ === 'Mecz') {
    // Przełącznik „U Siebie / Na Wyjeździe” pojawia się dopiero po wybraniu
    // meczu lub sparingu, więc klikamy go po ustawieniu typu.
    if (opcje.wyjazd) {
      await page.getByRole('button', { name: /Na Wyjeździe/ }).first().click();
    }
    await page.fill('input[name="przeciwnik"]', opcje.przeciwnik ?? 'Testowy Przeciwnik');
  }

  await ustawGodzineWTreningu(page, opcje.slot);
  await page.click('button[type="submit"]');

  // Albo zapis (przekierowanie do kalendarza), albo komunikat nad formularzem
  // — czekamy na to, co przyjdzie pierwsze. Selektor zawężamy do formularza,
  // bo w trybie dev Next.js dokłada własny `[role="alert"]` (overlay dev
  // toolsów), który łapałby się jako pierwszy.
  //
  // Regex, a nie ścieżka: po zapisie adres niesie też `&typ=<typ>`, bo toast
  // mówi „Mecz dodany” / „Turniej dodany”, a nie zawsze „Trening dodany”.
  await Promise.race([
    page.waitForURL(/\/kalendarz\?toast=wydarzenie_dodane/, { timeout: 15000 }),
    page.locator('form [role="alert"]').first().waitFor({ state: 'visible', timeout: 15000 }),
  ]).catch(() => undefined);

  return page.url().includes('toast=wydarzenie_dodane');
}

/**
 * Gwarantuje, że w wybranym dniu (domyślnie dziś) jest przynajmniej jedno
 * wydarzenie, żeby panel dnia miał co pokazać w testach modala i obecności.
 *
 * Odrzucenie z powodu zajętej godziny jest tu wynikiem poprawnym: znaczy, że
 * wydarzenie na ten dzień już istnieje.
 */
export async function zapewnijWydarzenieDzis(page: Page, data = dzisiejszaData()): Promise<void> {
  await dodajWydarzenie(page, {
    data,
    slot: slotTestowy(),
    miejsce: `Boisko testowe ${Date.now()}`,
    typ: 'Mecz',
  });
}

/**
 * Otwiera modal dnia z panelu kalendarza.
 *
 * Kalendarz nie linkuje już wprost do listy obecności — wiersz wydarzenia
 * otwiera ten sam modal, co pulpit po kliknięciu dnia w siatce tygodnia, a link
 * „Obecność” jest dopiero na kafelku w środku. Zwraca `false`, gdy w wybranym
 * dniu nie ma żadnego wydarzenia (wtedy testy obecności nie mają czego kliknąć).
 */
export async function otworzModalDniaZKalendarza(page: Page): Promise<boolean> {
  const wiersz = page
    .locator('section[aria-label="Wydarzenia wybranego dnia"] button')
    .first();

  if ((await wiersz.count()) === 0) return false;

  await wiersz.click();
  // `role=dialog` ma nazwę dostępną z nagłówka daty („Niedziela, 13 grudnia”),
  // a „Zaplanowane wydarzenia” jest tylko opisem. Dlatego szukamy po treści,
  // nie po nazwie — inaczej test łamie się przy każdej zmianie nagłówka.
  await expect(
    page.getByRole('dialog').filter({ hasText: 'Zaplanowane wydarzenia' }),
  ).toBeVisible({ timeout: 10000 });

  return true;
}

/**
 * Dodaje unikalnego zawodnika przez UI i czeka na powrót do /kadra.
 * Dzięki unikalnym danym testy nie kolidują z UNIQUE (numer) przy kolejnych
 * uruchomieniach. Zwraca nazwisko, żeby test mógł znaleźć zawodnika na liście.
 *
 * Numer jest UNIQUE w bazie i mieści się w 1-99, a każde uruchomienie zostawia
 * po sobie zawodnika — po kilkudziesięciu przebiegach losowy numer potrafi się
 * zderzyć („Taki wpis już istnieje"). Dlatego przy kolizji próbujemy ponownie
 * z innym numerem, zamiast wywalać cały test.
 */
export async function dodajZawodnika(page: Page): Promise<string> {
  const timestamp = Date.now();
  const nazwisko = `Testowy${timestamp}`;

  for (let proba = 0; proba < 5; proba += 1) {
    const numer = String(Math.floor(Math.random() * 99) + 1);

    await page.goto('/zawodnicy/nowy');
    await page.fill('input[name="imie"]', TEST_ZAWODNIK.imie);
    await page.fill('input[name="nazwisko"]', nazwisko);
    await page.fill('input[name="rocznik"]', TEST_ZAWODNIK.rocznik);
    await page.fill('input[name="numer"]', numer);
    await page.click('button[type="submit"]');

    const komunikatKolizji = page.getByText('Taki wpis już istnieje').first();

    // Czekamy na to, co przyjdzie pierwsze: przekierowanie na /kadra albo
    // komunikat o zajętym numerze. Samo `waitForURL` czekało pełne 10 s nawet
    // wtedy, gdy formularz już pokazał błąd — przy większej bazie testowej
    // pięć prób nie mieściło się w limicie testu.
    await Promise.race([
      page.waitForURL('/kadra', { timeout: 10000 }).catch(() => undefined),
      komunikatKolizji.waitFor({ state: 'visible', timeout: 10000 }).catch(() => undefined),
    ]);

    if (new URL(page.url()).pathname === '/kadra') {
      return nazwisko;
    }

    const kolizja = await komunikatKolizji.isVisible().catch(() => false);
    if (!kolizja) {
      throw new Error(`Nie udało się dodać zawodnika (numer ${numer})`);
    }
  }

  throw new Error('Brak wolnego numeru w zakresie 1-99 po 5 próbach');
}