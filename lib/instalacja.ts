/**
 * Instalacja aplikacji na ekranie głównym: rozpoznanie platformy, kroki
 * instrukcji i gotowa wiadomość dla rodzica.
 *
 * Dlaczego osobny moduł: tę samą instrukcję pokazują trzy miejsca — karta
 * `PWAInstallPrompt`, strona `/instalacja` i wiadomość kopiowana razem
 * z zaproszeniem. Napisy trzymamy w jednym miejscu (tak jak w
 * `lib/powiadomienia-tresci.ts`), żeby „Dodaj do ekranu początkowego”
 * nie rozjechało się między nimi przy pierwszej poprawce.
 *
 * Tu nie ma żadnego dostępu do `window` — funkcje przyjmują `userAgent`
 * i flagi, więc testują się w Node bez jsdom.
 */

import { wykryjPlatforme, type Platforma } from './platforma';

export type PlatformaInstalacji = Platforma;

/**
 * Detekcja platformy mieszka w `lib/platforma.ts` — ten sam moduł czyta
 * `proxy.ts` (cookie `device`) i `lib/device.ts`, więc SSR i UI nie mogą się
 * rozjechać. Re-eksport zostaje dla kodu pytającego o instalację PWA.
 */
export { wykryjPlatforme };

/**
 * Przeglądarki wbudowane w komunikatory nie potrafią dodać ikony do ekranu
 * głównego — a właśnie w nich rodzic najczęściej otwiera link wysłany
 * WhatsAppem. Rozpoznajemy je tylko po to, żeby powiedzieć „otwórz
 * w Safari/Chrome”; nazwa wraca do treści komunikatu, żeby wskazać, gdzie
 * szukać menu.
 */
const PRZEGLADARKI_WBUDOWANE: { nazwa: string; wzorzec: RegExp }[] = [
  { nazwa: 'WhatsApp', wzorzec: /WhatsApp/i },
  { nazwa: 'Messenger', wzorzec: /Messenger/i },
  { nazwa: 'Facebook', wzorzec: /FBAN|FBAV|FB_IAB|FBIOS/i },
  { nazwa: 'Instagram', wzorzec: /Instagram/i },
  { nazwa: 'TikTok', wzorzec: /TikTok|BytedanceWebview/i },
];

export function przegladarkaWbudowana(userAgent: string): string | null {
  for (const { nazwa, wzorzec } of PRZEGLADARKI_WBUDOWANE) {
    if (wzorzec.test(userAgent)) return nazwa;
  }
  return null;
}

/**
 * Czy aplikacja działa już jako ikona (`standalone`) — a nie w karcie
 * przeglądarki. Android/desktop raportuje to przez `display-mode`,
 * iPhone dodatkowo przez `navigator.standalone`.
 */
export function czyZainstalowana(
  displayStandalone: boolean,
  navigatorStandalone = false,
): boolean {
  return displayStandalone || navigatorStandalone;
}

/**
 * `udostepnij` = ikona „Udostępnij” w Safari, `menu` = ⋮ przeglądarki,
 * `dodaj` = pozycja „Dodaj/Zainstaluj”, `gotowe` = sam efekt.
 */
export type IkonaKroku = 'udostepnij' | 'menu' | 'dodaj' | 'gotowe';

export type KrokInstalacji = {
  tytul: string;
  opis: string;
  ikona: IkonaKroku;
};

const KROKI_IOS: readonly KrokInstalacji[] = [
  {
    tytul: 'Kliknij „Udostępnij”',
    opis: 'Na dole Safari kliknij ikonę kwadratu ze strzałką w górę.',
    ikona: 'udostepnij',
  },
  {
    tytul: 'Dodaj do ekranu początkowego',
    opis: 'Przewiń listę akcji i wybierz „Dodaj do ekranu początkowego”.',
    ikona: 'dodaj',
  },
  {
    tytul: 'Potwierdź „Dodaj”',
    opis: 'Ikona Talent pojawi się na ekranie głównym obok innych aplikacji — od tej chwili możesz włączyć powiadomienia.',
    ikona: 'gotowe',
  },
];

const KROKI_ANDROID: readonly KrokInstalacji[] = [
  {
    tytul: 'Otwórz menu Chrome',
    opis: 'Kliknij ⋮ w prawym górnym rogu przeglądarki.',
    ikona: 'menu',
  },
  {
    tytul: 'Wybierz „Zainstaluj aplikację”',
    opis: 'Na starszych telefonach pozycja nazywa się „Dodaj do ekranu głównego”.',
    ikona: 'dodaj',
  },
  {
    tytul: 'Gotowe',
    opis: 'Talent otwiera się z ikony, bez paska adresu — i może wysyłać powiadomienia.',
    ikona: 'gotowe',
  },
];

const KROKI_DESKTOP: readonly KrokInstalacji[] = [
  {
    tytul: 'Ikona instalacji w pasku adresu',
    opis: 'W Chrome lub Edge kliknij monitor ze strzałką po prawej stronie paska adresu.',
    ikona: 'menu',
  },
  {
    tytul: 'Potwierdź „Zainstaluj”',
    opis: 'Talent otworzy się w osobnym oknie, jak zwykła aplikacja.',
    ikona: 'gotowe',
  },
];

export function krokiInstalacji(platforma: PlatformaInstalacji): readonly KrokInstalacji[] {
  if (platforma === 'ios') return KROKI_IOS;
  if (platforma === 'android') return KROKI_ANDROID;
  return KROKI_DESKTOP;
}

export function tytulInstalacji(platforma: PlatformaInstalacji): string {
  if (platforma === 'ios') return 'Zainstaluj na iPhone';
  if (platforma === 'android') return 'Zainstaluj na Androidzie';
  return 'Zainstaluj na komputerze';
}

/** Adres strony z instrukcją — ten sam w każdym kanale (link, QR, wiadomość). */
export const SCIEZKA_INSTALACJI = '/instalacja';

export function adresInstalacji(origin = ''): string {
  return `${origin}${SCIEZKA_INSTALACJI}`;
}

export type WiadomoscDlaRodzica = {
  /** Absolutny adres `/instalacja` (z `window.location.origin`). */
  linkInstalacji: string;
  /** Link zaproszenia — gdy rodzic dopiero dołącza do drużyny. */
  linkZaproszenia?: string | null;
  /** Imię i nazwisko zawodnika; wstawiane bez odmiany przez przypadki. */
  zawodnik?: string | null;
  /**
   * Pierwsze zdanie wiadomości. Domyślnie `WSTEP_WIADOMOSCI`, czyli opis
   * „co to Talent”. Mail z zaproszenia (`lib/zaproszenia-mail.ts`) podaje
   * własny, bo zna nazwę drużyny — reszta bloku (link, kroki instalacji,
   * ostrzeżenie o okienku WhatsAppa) zostaje ta sama.
   */
  wstep?: string | null;
};

/** Domyślne pierwsze zdanie wiadomości dla rodzica. */
export const WSTEP_WIADOMOSCI =
  'Cześć! Talent to aplikacja drużyny — obecność na trening zgłaszasz w kilka sekund.';

/**
 * Wiadomość do wklejenia w WhatsAppa. Jedna treść dla dwóch sytuacji:
 * nowe zaproszenie (jest link do zaproszenia) i przypomnienie dla tych,
 * którzy konto już mają (zostaje sam link do instrukcji).
 *
 * Wymieniamy oba systemy, bo trener wysyła jedną wiadomość do całej grupy
 * i nie wie, kto ma iPhone'a, a kto Androida.
 */
export function trescWiadomosciDlaRodzica({
  linkInstalacji,
  linkZaproszenia,
  zawodnik,
  wstep,
}: WiadomoscDlaRodzica): string {
  const linie: string[] = [wstep?.trim() || WSTEP_WIADOMOSCI];

  if (zawodnik) {
    linie.push('', `Zawodnik: ${zawodnik}`);
  }

  linie.push(
    '',
    linkZaproszenia
      ? `1. Otwórz link zaproszenia: ${linkZaproszenia}`
      : `1. Otwórz link: ${linkInstalacji}`,
    '2. Dodaj ikonę na ekran główny:',
    '   • iPhone — Safari → Udostępnij → „Dodaj do ekranu początkowego”',
    '   • Android — Chrome → ⋮ → „Zainstaluj aplikację”',
    '3. Zaloguj się — od tej pory Talent otwiera się jednym kliknięciem z ekranu głównego, a w Ustawieniach → Powiadomienia włączysz powiadomienia o odwołanych zajęciach, zmianach planu i przypomnieniach.',
    '',
    'Jeśli link otworzył się w WhatsAppie, kliknij ⋯ → „Otwórz w przeglądarce” —',
    'w tym okienku nie da się dodać ikony.',
    `Instrukcja krok po kroku: ${linkInstalacji}`,
  );

  return linie.join('\n');
}
