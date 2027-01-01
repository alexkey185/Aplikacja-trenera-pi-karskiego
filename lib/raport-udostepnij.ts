/**
 * Tekstowe podsumowanie raportu — gotowe do wklejenia w WhatsAppa albo SMS.
 *
 * Czysta funkcja (bez Reacta, bez Supabase), więc testowalna w Vitest i użyta
 * po stronie serwera w widokach wydruku. Dzięki temu ten sam tekst trafia do
 * systemowego udostępniania (`navigator.share`) i do schowka — bez dublowania
 * logiki w komponencie klienckim.
 *
 * Zasady treści:
 *  • nagłówek = nazwa drużyny/klubu + tytuł raportu,
 *  • jedna linia okresu i typu zajęć (`Okres: IV kwartał 2026 (…) · Treningi`),
 *  • cztery krótkie linie wskaźników, z poprawną polską odmianą liczebników,
 *  • TOP 3 tylko wtedy, gdy raport kogoś wyróżnia (nigdy pusta sekcja),
 *  • brak `NaN%` przy zerze zajęć (`—`), brak surowych kluczy i identyfikatorów,
 *  • dyskretna stopka z adresem aplikacji.
 */

import { formaLiczby, odmien } from './odmiana';

/** Stopka każdego podsumowania — adres aplikacji zamiast podpisu „wysłane z”. */
export const STOPKA_PODSUMOWANIA = 'Wygenerowano w talentapp.pl';

/**
 * Minimalny kształt wyróżnionego zawodnika. `WpisTop3` z `statystyki-obliczenia`
 * pasuje do niego bez konwersji, a testy nie muszą budować pełnych wierszy.
 */
export type WpisPodsumowania = {
  miejsce: number;
  imie: string;
  nazwisko: string;
  obecnosci: number;
  wpisy: number;
  procent: number;
};

type CzescWspolna = {
  /** Nazwa drużyny (trener) albo klubu (kierownik) — pierwszy człon nagłówka. */
  nazwa: string;
  /** Okres w formie z raportu, np. „IV kwartał 2026 (01.10.2026–31.12.2026)”. */
  okres: string;
  /** Typ zajęć z filtra, np. „Treningi”. */
  typZajec: string;
  odbytych: number;
  /** `null`, gdy w okresie nie ma ani jednego wpisu obecności. */
  procent: number | null;
  wyroznieni: readonly WpisPodsumowania[];
};

export type DanePodsumowania =
  | (CzescWspolna & {
      rodzaj: 'druzyna';
      /** Nieuzupełnione listy obecności w okresie. */
      brakiWpisow: number;
      /** Ile osób ma frekwencję poniżej 70%. */
      ponizej70: number;
    })
  | (CzescWspolna & {
      rodzaj: 'klub';
      /** Np. „Cały klub (3 drużyny)” — z odmianą policzoną przez wołającego. */
      opisZakresu?: string;
      zalegleListy: number;
      kontaRodzicow: { zawodnikow: number; zKontem: number; procent: number };
    });

function procentTekst(wartosc: number | null): string {
  return wartosc === null ? '—' : `${wartosc}%`;
}

function nazwaZawodnika(wpis: { imie: string; nazwisko: string }): string {
  return `${wpis.imie} ${wpis.nazwisko}`.trim();
}

/**
 * Zwięzłe podsumowanie raportu obecności — dla widoku Trenera (jedna drużyna)
 * i Kierownika (cały klub). Zwraca gotowy tekst z łamaniami linii.
 */
export function zbudujPodsumowanieRaportu(dane: DanePodsumowania): string {
  const klub = dane.rodzaj === 'klub';
  const linie: string[] = [
    `${dane.nazwa} — ${klub ? 'Raport obecności klubu' : 'Raport obecności'}`,
    `Okres: ${dane.okres} · ${dane.typZajec}`,
  ];

  if (klub && dane.opisZakresu) {
    linie.push(`Zakres: ${dane.opisZakresu}`);
  }

  linie.push(`Odbyte zajęcia: ${dane.odbytych}`);
  linie.push(
    `${klub ? 'Frekwencja klubu' : 'Średnia frekwencja'}: ${procentTekst(dane.procent)}`,
  );

  if (klub) {
    linie.push(`Zaległe listy: ${dane.zalegleListy}`);
    linie.push(
      `Konta rodziców: ${dane.kontaRodzicow.zKontem} z ${dane.kontaRodzicow.zawodnikow} ${formaLiczby(
        dane.kontaRodzicow.zawodnikow,
        'zawodnika',
        'zawodników',
        'zawodników',
      )} (${procentTekst(dane.kontaRodzicow.procent)})`,
    );
  } else {
    linie.push(`Braki wpisów: ${dane.brakiWpisow}`);
    linie.push(`Poniżej 70%: ${odmien(dane.ponizej70, 'osoba', 'osoby', 'osób')}`);
  }

  const top = [...dane.wyroznieni].sort((a, b) => a.miejsce - b.miejsce).slice(0, 3);
  if (top.length > 0) {
    linie.push('', 'TOP 3:');
    for (const wpis of top) {
      linie.push(
        `${wpis.miejsce}. ${nazwaZawodnika(wpis)} — ${wpis.obecnosci}/${wpis.wpisy} (${
          wpis.procent
        }%)`,
      );
    }
  }

  linie.push('', STOPKA_PODSUMOWANIA);
  return linie.join('\n');
}

export type DanePodsumowaniaTabeli = {
  /** Nazwa drużyny albo klubu — pierwszy człon nagłówka. */
  nazwa: string;
  /** Tytuł raportu, np. „Frekwencja zawodników”. */
  tytul: string;
  okres: string;
  /** Jak nazywają się wiersze tabeli — od tego zależy odmiana liczebnika. */
  pozycje: 'zawodnicy' | 'zajecia';
  liczbaPozycji: number;
};

/**
 * Podsumowanie raportu tabelarycznego z `/klub/raport-druk` (frekwencja
 * zawodników albo podsumowanie zajęć). Ten raport nie ma TOP 3 ani wskaźników
 * procentowych, więc zamiast nich mówi, ile pozycji obejmuje tabela.
 */
export function zbudujPodsumowanieTabeli(dane: DanePodsumowaniaTabeli): string {
  // „Zawodnicy: 24” zostaje bez odmiany (po liczbie 22–24 „zawodnicy” brzmi
  // jak błąd), a „Zajęcia” odmieniamy, bo tam forma rzuca się w oczy.
  const pozycje =
    dane.pozycje === 'zawodnicy'
      ? `Zawodnicy: ${dane.liczbaPozycji}`
      : `Zajęcia: ${odmien(dane.liczbaPozycji, 'zajęcie', 'zajęcia', 'zajęć')}`;

  return [
    `${dane.nazwa} — ${dane.tytul}`,
    `Okres: ${dane.okres}`,
    pozycje,
    '',
    STOPKA_PODSUMOWANIA,
  ].join('\n');
}
