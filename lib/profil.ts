// ═══════════════════════════════════════════════════════════════
// Dane profilu z metadanych konta — jedno miejsce na całą aplikację.
//
// Formularz rejestracji (`app/auth/sign-up/page.tsx`) zbiera JEDNO pole
// „Imię i nazwisko” i zapisuje je jako `full_name`. Formularz profilu
// (`components/ProfilForm.tsx`) czyta natomiast osobne `imie` i `nazwisko`.
// Konto założone przez rejestrację nie ma więc czego pokazać i ekran
// ustawień rodzica wychodził z pustymi polami — mimo że imię i nazwisko
// były w metadanych przez cały czas.
//
// Dlatego każdy ekran czyta dane przez `daneProfilu()`: najpierw pola
// zapisane osobno, a gdy ich brak — dzielimy `full_name` (i `name`, które
// dokłada logowanie Google). Nowe konta zapisują już oba warianty, więc
// fallback dotyczy tylko kont starszych.
//
// Plik jest CZYSTY (bez `server-only`): korzysta z niego także formularz
// rejestracji w przeglądarce.
// ═══════════════════════════════════════════════════════════════

export type DaneProfilu = {
  imie: string;
  nazwisko: string;
};

/** Tekst z metadanych: tylko string, bez zalegających spacji. */
function tekst(wartosc: unknown): string {
  return typeof wartosc === 'string' ? wartosc.replace(/\s+/g, ' ').trim() : '';
}

/**
 * „Jan Kowalski Nowak” → `{ imie: 'Jan', nazwisko: 'Kowalski Nowak' }`.
 *
 * Nazwisko zostaje w całości, bo bywa dwuczłonowe („Kowalski Nowak”), a imion
 * w jednym polu nikt nie rozdzieli lepiej niż sam użytkownik — przy zapisie
 * z formularza profilu i tak trafią do osobnych pól.
 */
export function rozbijPelneImie(pelne: string): DaneProfilu {
  const czlony = tekst(pelne).split(' ').filter(Boolean);
  if (czlony.length === 0) return { imie: '', nazwisko: '' };
  return { imie: czlony[0], nazwisko: czlony.slice(1).join(' ') };
}

/**
 * Imię i nazwisko do pokazania w profilu.
 *
 * Kolejność: `imie`/`nazwisko` z formularza profilu → `full_name`
 * z rejestracji → `name` z Google. Brakujące pole uzupełniamy z pełnego
 * imienia, ale nigdy nie zgadujemy: gdy w metadanych jest samo nazwisko,
 * imię zostaje puste („Cześć, !” jest gorsze niż powitanie ogólne).
 */
export function daneProfilu(metadata: Record<string, unknown> | null | undefined): DaneProfilu {
  const pelne = tekst(metadata?.full_name) || tekst(metadata?.name);
  const zPelnego = rozbijPelneImie(pelne);

  return {
    imie: tekst(metadata?.imie) || zPelnego.imie,
    nazwisko: tekst(metadata?.nazwisko) || zPelnego.nazwisko,
  };
}
