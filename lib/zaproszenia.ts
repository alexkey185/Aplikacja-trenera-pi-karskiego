/**
 * Kontakt, na który wystawiamy zaproszenie dla rodzica.
 *
 * Trener zna numer telefonu rodzica (`zawodnicy.kontakt_rodzica`), a adres
 * e-mail — nie zawsze. Dlatego zaproszenie może być oparte na jednym, drugim
 * albo obu: gdy jest e-mail, `accept_team_invite` wymaga zalogowania na ten
 * adres; gdy go nie ma, uprawnieniem jest sam token z linku (magic link).
 *
 * Funkcje są czyste (żadnego `window`), więc testują się w Node — tak samo jak
 * `lib/whatsapp.ts`, na którym się opierają.
 */

import { normalizujNumer } from './whatsapp';

export type KontaktZaproszenia = {
  /** Adres znormalizowany (`trim` + małe litery) albo `null`. */
  email: string | null;
  /** Numer w E.164 bez „+” (jak `normalizujNumer`) albo `null`. */
  telefon: string | null;
};

/**
 * Prosty test kształtu adresu. Nie chcemy pełnej implementacji RFC 5322 —
 * chodzi o literówki typu „rodzic@” albo „rodzic.pl”, bo błędny adres
 * oznacza zaproszenie, którego rodzic nigdy nie odbierze.
 */
const WZOR_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MAX_EMAIL = 254;

/**
 * Dane z formularza → kontakt do zapisania w `druzyna_zaproszenia`.
 *
 * Puste pole traktujemy jak brak wartości (formularz wysyła `''`), a nie jak
 * błąd — trener może zostawić e-mail pusty i zaprosić samym numerem.
 */
export function zbudujKontaktZaproszenia(dane: {
  email?: string | null;
  telefon?: string | null;
}): { kontakt?: KontaktZaproszenia; error?: string } {
  const emailSurowy = (dane.email ?? '').trim();
  const telefonSurowy = (dane.telefon ?? '').trim();

  if (!emailSurowy && !telefonSurowy) {
    return { error: 'Podaj adres e-mail albo numer telefonu rodzica.' };
  }

  let email: string | null = null;
  if (emailSurowy) {
    const znormalizowany = emailSurowy.toLowerCase();
    if (znormalizowany.length > MAX_EMAIL || !WZOR_EMAIL.test(znormalizowany)) {
      return { error: 'Podaj prawidłowy adres e-mail.' };
    }
    email = znormalizowany;
  }

  let telefon: string | null = null;
  if (telefonSurowy) {
    telefon = normalizujNumer(telefonSurowy);
    if (!telefon) {
      return { error: 'Numer telefonu nie wygląda na prawidłowy.' };
    }
  }

  return { kontakt: { email, telefon } };
}

/**
 * Numer do pokazania na **publicznej** stronie zaproszenia: „+48 600 ••• •20”.
 *
 * Link trafia w obce ręce (WhatsApp, przekazywanie dalej), więc pełny numer
 * byłby wyciekiem danych kontaktowych. Zamaskowany wystarcza, żeby rodzic
 * rozpoznał własny numer i wiedział, że link nie jest pomyłką.
 */
export function maskujNumer(telefon: string | null | undefined): string | null {
  const cyfry = (telefon ?? '').replace(/\D/g, '');
  if (cyfry.length < 6) return null;

  const poczatek = cyfry.length === 11 && cyfry.startsWith('48')
    ? `+48 ${cyfry.slice(2, 5)}`
    : `+${cyfry.slice(0, 2)} ${cyfry.slice(2, 5)}`;
  const koniec = cyfry.slice(-2);

  return `${poczatek} ••• •${koniec}`;
}

/**
 * Token zaproszenia wyciągnięty z parametru `next` (`/zaproszenia/<64 hex>`).
 *
 * Dwa zastosowania po stronie klienta:
 *   1. formularz rejestracji zapisuje token w metadanych konta
 *      (`pending_team_invite_token`) — po potwierdzeniu e-maila albo logowaniu
 *      Google trasy `/auth/confirm` i `/auth/callback` odbudują z niego powrót
 *      na zaproszenie, nawet gdy `next` zginie po drodze;
 *   2. strony logowania i rejestracji rozpoznają, że prowadzą rodzica, a nie
 *      trenera — i mówią „konto rodzica” zamiast „konto trenera”.
 *
 * Funkcja jest czysta i celowo tolerancyjna tylko w jednym wymiarze: przyjmuje
 * też pełny URL (po `safeNext` zostaje z niego sama ścieżka, ale `next` bywa
 * budowany ręcznie). Wszystko inne zwraca `null`, więc nie da się nią podmienić
 * trasy docelowej.
 */
export function tokenZaproszeniaZPath(next: string | null | undefined): string | null {
  if (!next) return null;
  const dopasowanie = /(?:^|\/)zaproszenia\/([a-f0-9]{64})(?:[?#]|$)/.exec(next.trim());
  return dopasowanie ? dopasowanie[1] : null;
}

/** Rola, do której zapraszamy członka kadry (ta sama wartość co w bazie). */
export type RolaKadry = 'trener' | 'admin';

export type DaneMailtoZaproszeniaKadry = {
  /** Adres osoby zapraszanej — trafia też do treści, bo dostęp jest do niego przypisany. */
  email: string;
  /** Nazwa drużyny widoczna w temacie i w pierwszym zdaniu. */
  druzyna: string;
  /** Rola zapraszanej osoby: `trener` albo `admin` (kierownik). */
  rola: RolaKadry;
  /** Pełny adres zaproszenia (`https://…/zaproszenia/<token>`). */
  linkZaproszenia: string;
  /** Imię i nazwisko osoby zapraszającej — opcjonalne, ale buduje zaufanie. */
  zapraszajacy?: string | null;
  /** Ile dni link pozostaje ważny; domyślnie 7, jak `INVITE_TTL_MS`. */
  dniWaznosci?: number;
};

export type MailtoZaproszeniaKadry = {
  /** Temat wiadomości — nigdy jednowyrazowy, bo taki wpada do spamu. */
  temat: string;
  /** Gotowa treść w czystym tekście (bez HTML-a). */
  tekst: string;
  /** Gotowy `href` dla `mailto:` — z zakodowanym tematem i treścią. */
  href: string;
};

const ROLA_W_BIERNIKU: Record<RolaKadry, string> = {
  admin: 'kierownika',
  trener: 'trenera',
};

/**
 * Temat maila do kadry. Konkretna nazwa drużyny i podpis marki (`talent.`)
 * odróżniają wiadomość od masowych „Zaproszenie” — takie jednowyrazowe tematy
 * filtry Onetu i WP najczęściej kierują do spamu.
 */
export function tematZaproszeniaKadry(druzyna: string): string {
  const nazwa = druzyna.trim();
  return nazwa
    ? `Zaproszenie do drużyny ${nazwa} – talent.`
    : 'Zaproszenie do drużyny – talent.';
}

/**
 * Gotowa wiadomość e-mail z zaproszeniem do kadry (trener/kierownik).
 *
 * To odpowiednik `mailZaproszenia()` dla rodzica, ale w wariancie `mailto:` —
 * trener wysyła ją z własnej skrzynki, więc treść musi być krótka, w czystym
 * tekście i bez słów, które filtry antyspamowe lubią najbardziej („DARMOWE”,
 * „kliknij teraz”, ciągi wykrzykników). Dlatego:
 *  - temat zawsze zawiera nazwę drużyny,
 *  - w treści jest dokładnie jeden link, wydzielony własną linią,
 *  - instrukcja ogranicza się do dwóch punktów (przeglądarka + właściwy adres).
 *
 * Funkcja jest czysta — korzysta z niej komponent edycji drużyny i testy.
 */
export function zbudujMailtoZaproszeniaKadry(
  dane: DaneMailtoZaproszeniaKadry,
): MailtoZaproszeniaKadry {
  const email = dane.email.trim().replace(/[\r\n]/g, '');
  const druzyna = dane.druzyna.trim();
  const zapraszajacy = (dane.zapraszajacy ?? '').trim();
  const rola = ROLA_W_BIERNIKU[dane.rola] ?? ROLA_W_BIERNIKU.trener;
  const dni = dane.dniWaznosci ?? 7;

  const temat = tematZaproszeniaKadry(druzyna);
  const gdzie = druzyna ? `drużyny ${druzyna}` : 'naszej drużyny';

  const powitanie = zapraszajacy
    ? `Cześć! Tu ${zapraszajacy}. Zapraszam Cię do ${gdzie} jako ${rola}.`
    : `Cześć! Zapraszam Cię do ${gdzie} jako ${rola}.`;

  const waznosc = dni > 0 ? ` (ważny ${dni === 1 ? '1 dzień' : `${dni} dni`})` : '';
  const wygasa = dni > 0 ? ` Link wygasa po ${dni === 1 ? '1 dniu' : `${dni} dniach`}.` : '';

  const tekst = [
    powitanie,
    '',
    `Link zaproszenia${waznosc}:`,
    dane.linkZaproszenia.trim(),
    '',
    `1. Otwórz link w Chrome (Android) albo Safari (iPhone).`,
    `2. Załóż konto lub zaloguj się dokładnie na adres ${email} — zaproszenie jest przypisane do tego adresu.${wygasa}`,
    '',
    'Do zobaczenia,',
    'talent.',
  ].join('\n');

  const href = `mailto:${email}?subject=${encodeURIComponent(temat)}&body=${encodeURIComponent(tekst)}`;

  return { temat, tekst, href };
}
