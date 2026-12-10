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
