/**
 * Deterministyczny harmonogram konta demo na bieżący miesiąc.
 *
 * To lustrzana specyfikacja funkcji SQL `public.reset_demo_data()` z migracji
 * `20261214120000_demo_biezacy_miesiac.sql` — dzięki temu granice miesiąca,
 * liczba niedziel (4 vs 5), wyniki i frekwencja mają testy jednostkowe, a nie
 * tylko ręczne sprawdzanie w kalendarzu. `graniceMiesiacaDemo` używa też
 * `lib/demo.ts`, żeby `/demo` odświeżyło seed, gdy w bieżącym miesiącu nie ma
 * jeszcze żadnych wydarzeń (np. przełom miesiąca przed porannym cronem).
 */
import { buildISO, daysInMonth, isValidISO, parseISO } from './dates';

export const GODZINA_TRENINGU_DEMO = '17:00';
export const GODZINA_MECZU_DEMO = '11:00';
export const LICZBA_ZAWODNIKOW_DEMO = 10;

export const PRZECIWNICY_DEMO = [
  'Sokoły Gliwice',
  'Orliki Zabrze',
  'Pogoń Ruda Śląska',
  'Gwarek Tarnowskie Góry',
  'Ruch Chorzów',
] as const;

/** Nasze gole i gole rywala dla kolejnych meczów (cykl 5 spotkań). */
export const WZOR_WYNIKOW_DEMO = [
  { nasze: 2, rywala: 1 },
  { nasze: 1, rywala: 1 },
  { nasze: 3, rywala: 2 },
  { nasze: 0, rywala: 2 },
  { nasze: 2, rywala: 0 },
] as const;

export type StatusObecnosciDemo = 'obecny' | 'nieobecny';

export type WydarzenieDemo = {
  data: string;
  godzina: string;
  miejsce: string;
  typ: 'trening' | 'mecz';
  przeciwnik: string | null;
  isHome: boolean | null;
  wynikGospodarzy: number | null;
  wynikGosci: number | null;
  /** Statusy dla zawodników o slotach 1..10; `null` dla wydarzeń od dziś w przód. */
  obecnosci: StatusObecnosciDemo[] | null;
};

export function graniceMiesiacaDemo(dzisISO: string): {
  rok: number;
  miesiacIdx: number;
  pierwszyDzien: string;
  ostatniDzien: string;
} {
  if (!isValidISO(dzisISO)) {
    throw new Error('Nieprawidłowa data demo.');
  }
  const dzis = parseISO(dzisISO);
  const rok = dzis.getFullYear();
  const miesiacIdx = dzis.getMonth();
  const ostatni = daysInMonth(rok, miesiacIdx);
  return {
    rok,
    miesiacIdx,
    pierwszyDzien: buildISO(rok, miesiacIdx, 1),
    ostatniDzien: buildISO(rok, miesiacIdx, ostatni),
  };
}

/**
 * Co piąte wydarzenie każdy zawodnik ma wolne — przy 10 zawodnikach zawsze
 * 8 obecnych i 2 nieobecnych (80%, w oknie 75–85%). Kolejność identyczna jak
 * `mod(players.slot + v_event_seq * 3, 5) = 0` w SQL.
 */
export function statusObecnosciDemo(
  numerWydarzenia: number,
  slot: number,
): StatusObecnosciDemo {
  return (slot + numerWydarzenia * 3) % 5 === 0 ? 'nieobecny' : 'obecny';
}

function obecnosciDlaWydarzenia(numerWydarzenia: number): StatusObecnosciDemo[] {
  return Array.from({ length: LICZBA_ZAWODNIKOW_DEMO }, (_, indeks) =>
    statusObecnosciDemo(numerWydarzenia, indeks + 1),
  );
}

export function zbudujHarmonogramDemo(dzisISO: string): WydarzenieDemo[] {
  const { rok, miesiacIdx } = graniceMiesiacaDemo(dzisISO);
  const dniWMiesiacu = daysInMonth(rok, miesiacIdx);
  const wydarzenia: WydarzenieDemo[] = [];
  let numerWydarzenia = 0;
  let numerMeczu = 0;

  for (let dzien = 1; dzien <= dniWMiesiacu; dzien += 1) {
    const data = buildISO(rok, miesiacIdx, dzien);
    const dzienTygodnia = new Date(rok, miesiacIdx, dzien).getDay();
    const przeszle = data < dzisISO;

    if (dzienTygodnia === 1 || dzienTygodnia === 3 || dzienTygodnia === 5) {
      numerWydarzenia += 1;
      wydarzenia.push({
        data,
        godzina: GODZINA_TRENINGU_DEMO,
        miejsce: 'Boisko treningowe',
        typ: 'trening',
        przeciwnik: null,
        isHome: null,
        wynikGospodarzy: null,
        wynikGosci: null,
        obecnosci: przeszle ? obecnosciDlaWydarzenia(numerWydarzenia) : null,
      });
    } else if (dzienTygodnia === 0) {
      numerWydarzenia += 1;
      numerMeczu += 1;
      const przeciwnik = PRZECIWNICY_DEMO[(numerMeczu - 1) % PRZECIWNICY_DEMO.length];
      const isHome = numerMeczu % 2 === 1;
      const wzor = WZOR_WYNIKOW_DEMO[(numerMeczu - 1) % WZOR_WYNIKOW_DEMO.length];

      let wynikGospodarzy: number | null = null;
      let wynikGosci: number | null = null;
      if (przeszle) {
        wynikGospodarzy = isHome ? wzor.nasze : wzor.rywala;
        wynikGosci = isHome ? wzor.rywala : wzor.nasze;
      }

      wydarzenia.push({
        data,
        godzina: GODZINA_MECZU_DEMO,
        miejsce: isHome ? 'Boisko Akademii' : 'Boisko przeciwnika',
        typ: 'mecz',
        przeciwnik,
        isHome,
        wynikGospodarzy,
        wynikGosci,
        obecnosci: przeszle ? obecnosciDlaWydarzenia(numerWydarzenia) : null,
      });
    }
  }

  return wydarzenia;
}
