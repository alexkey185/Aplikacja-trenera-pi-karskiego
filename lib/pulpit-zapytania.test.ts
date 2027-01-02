import { describe, expect, it } from 'vitest';
import { podzielTreningi, scalonyZakres, type ZakresyPulpitu } from './pulpit-zapytania';

/**
 * Scalenie czterech wywołań RPC Pulpitu w jedno.
 *
 * Pomiar produkcji: `GET /dashboard` wywoływał `get_treningi_z_frekwencja`
 * cztery razy (4 × 210–370 ms). Sygnatura RPC przyjmuje JEDEN zakres dat, więc
 * bierzemy sumę okien i dzielimy wynik lokalnie. Ten test pilnuje, że podział
 * daje dokładnie te same wycinki co cztery poprzednie zapytania — łącznie
 * z granicami (dzień włącznie / wyłącznie) i filtrem aktywnej drużyny.
 */

/** Typowe okno bez `?w=`: widok 7 dni wokół dzisiaj. */
const ZAKRESY: ZakresyPulpitu = {
  odWidoku: '2027-01-04',
  doWidoku: '2027-01-10',
  odPrzypomnien: '2026-12-08',
  doPrzypomnien: '2027-01-31',
  odMiesiaca: '2027-01-01',
  doMiesiaca: '2027-01-31',
  doNadchodzacych: '2027-05-10',
};

/** Wiersz w kształcie wyniku RPC (pola spoza `id`/`data` nie mają znaczenia). */
function wiersz(id: number, data: string, odwolany = false) {
  return { id, data, godzina: '17:00', typ: 'trening', przeciwnik: null, odwolany };
}

describe('scalonyZakres', () => {
  it('bierze najwcześniejszy początek i najpóźniejszy koniec ze wszystkich okien', () => {
    expect(scalonyZakres(ZAKRESY)).toEqual({ od: '2026-12-08', do: '2027-05-10' });
  });

  it('miesiąc sprzed okna widoku wydłuża zakres w tył (?w= w przeszłości)', () => {
    const wstecz: ZakresyPulpitu = {
      ...ZAKRESY,
      odWidoku: '2026-06-01',
      doWidoku: '2026-06-07',
      doNadchodzacych: '2026-10-05',
    };
    // Przypomnienia (30 dni wstecz od dziś) i miesiąc są późniejsze niż okno widoku.
    expect(scalonyZakres(wstecz)).toEqual({ od: '2026-06-01', do: '2027-01-31' });
  });

  it('koniec miesiąca późniejszy niż okno „Nadchodzące” też wyznacza górną granicę', () => {
    // Przypadek z `?w=` przesuniętym w przeszłość: okno nadchodzących kończy
    // się wcześniej niż koniec bieżącego miesiąca, a statystyka miesiąca nadal
    // musi się zmieścić w jednym zapytaniu.
    const wstecz: ZakresyPulpitu = {
      ...ZAKRESY,
      odWidoku: '2026-05-28',
      doWidoku: '2026-06-03',
      odPrzypomnien: '2026-12-02',
      doPrzypomnien: '2026-12-31',
      doMiesiaca: '2027-01-31',
      doNadchodzacych: '2026-10-01',
    };
    expect(scalonyZakres(wstecz).do).toBe('2027-01-31');
  });
});

describe('podzielTreningi', () => {
  const druzyna = 'druzyna-a';
  const mapa = new Map<number, string | null>([
    [1, 'druzyna-a'], // 04.01 — w widoku, w miesiącu, w „do sprawdzenia”
    [2, 'druzyna-a'], // 10.01 — ostatni dzień widoku
    [3, 'druzyna-a'], // 11.01 — dzień po widoku = start „Nadchodzących”
    [4, 'druzyna-b'], // 12.01 — inna drużyna: nadchodzące tak, miesiąc nie
    [5, 'druzyna-a'], // 10.05 — ostatni dzień „Nadchodzących”
    [6, 'druzyna-a'], // 11.05 — po oknie nadchodzących
    [7, 'druzyna-a'], // 07.12.2026 — poza „do sprawdzenia” (za wcześnie)
    [8, null], // 15.01 — brak drużyny w mapie: nigdzie w miesiącu
  ]);
  const wiersze = [
    wiersz(1, '2027-01-04'),
    wiersz(2, '2027-01-10'),
    wiersz(3, '2027-01-11'),
    wiersz(4, '2027-01-12'),
    wiersz(5, '2027-05-10'),
    wiersz(6, '2027-05-11'),
    wiersz(7, '2026-12-07'),
    wiersz(8, '2027-01-15'),
  ];

  const podzial = podzielTreningi(wiersze, ZAKRESY, druzyna, mapa);
  const idy = (lista: { id: number }[]) => lista.map((w) => w.id);

  it('widok obejmuje dni od `odWidoku` do `doWidoku` włącznie', () => {
    expect(idy(podzial.naTydzien)).toEqual([1, 2]);
  });

  it('„Nadchodzące” startują dzień PO widoku i kończą na `doNadchodzacych`', () => {
    // 3 = dzień po widoku, 4 = inna drużyna (nadal w grafiku wszystkich drużyn),
    // 5 = ostatni dzień okna, 6 = już po nim, 8 = 15.01 (brak drużyny w mapie
    // nie ma tu znaczenia — „Nadchodzące” nie filtrują po drużynie).
    expect(idy(podzial.nadchodzace)).toEqual([3, 4, 5, 8]);
  });

  it('„do sprawdzenia” to okno 30 dni wstecz do końca miesiąca', () => {
    // 7 (07.12) jest przed `odPrzypomnien`, a 5/6 po `doPrzypomnien`.
    expect(idy(podzial.wOkresie)).toEqual([1, 2, 3, 4, 8]);
  });

  it('miesiąc liczy WYŁĄCZNIE wydarzenia aktywnej drużyny', () => {
    // 4 to druga drużyna, 8 nie ma drużyny w mapie, 5/6 są poza miesiącem.
    expect(idy(podzial.naMiesiac)).toEqual([1, 2, 3]);
  });

  it('odwołane zajęcia nie wchodzą do statystyki miesiąca (kafelek frekwencji)', () => {
    // RPC `get_treningi_z_frekwencja` zwraca `odwolany`, więc filtr nie
    // wymaga dodatkowego zapytania. Odwołany trening zostaje natomiast
    // w siatce tygodnia i w „do sprawdzenia” — tam niesie plakietkę ODWOŁANE.
    const odwołane = wiersz(30, '2027-01-05', true);
    const odbyty = wiersz(31, '2027-01-06', false);
    const mapa = new Map<number, string | null>([
      [30, druzyna],
      [31, druzyna],
    ]);

    const wynik = podzielTreningi([odwołane, odbyty], ZAKRESY, druzyna, mapa);

    expect(idy(wynik.naMiesiac)).toEqual([31]);
    expect(idy(wynik.naTydzien)).toEqual([30, 31]);
    expect(idy(wynik.wOkresie)).toEqual([30, 31]);
  });

  it('brak pola `odwolany` (starsze wiersze) traktujemy jak trening odbyty', () => {
    const bezPola = { id: 40, data: '2027-01-07', godzina: '17:00', typ: 'trening', przeciwnik: null };
    const wynik = podzielTreningi(
      [bezPola],
      ZAKRESY,
      druzyna,
      new Map([[40, druzyna]]),
    );

    expect(idy(wynik.naMiesiac)).toEqual([40]);
  });

  it('jedno wydarzenie może trafić do kilku wycinków naraz', () => {
    // Tak samo było przy czterech osobnych zapytaniach — dzisiejsze zajęcia
    // są i w siatce, i na liście „do sprawdzenia”, i w statystyce miesiąca.
    const dzisiejsze = wiersz(9, '2027-01-04');
    const wynik = podzielTreningi([dzisiejsze], ZAKRESY, druzyna, new Map([[9, druzyna]]));
    expect(idy(wynik.naTydzien)).toEqual([9]);
    expect(idy(wynik.wOkresie)).toEqual([9]);
    expect(idy(wynik.naMiesiac)).toEqual([9]);
    expect(wynik.nadchodzace).toEqual([]);
  });

  it('pusta lista nic nie wywala i zwraca cztery puste wycinki', () => {
    expect(podzielTreningi([], ZAKRESY, druzyna, new Map())).toEqual({
      naTydzien: [],
      nadchodzace: [],
      wOkresie: [],
      naMiesiac: [],
    });
  });

  it('zachowuje kolejność wierszy z RPC wewnątrz każdego wycinka', () => {
    const wynik = podzielTreningi(
      [wiersz(20, '2027-05-09'), wiersz(21, '2027-01-20'), wiersz(22, '2027-01-11')],
      ZAKRESY,
      druzyna,
      new Map([
        [20, druzyna],
        [21, druzyna],
        [22, druzyna],
      ]),
    );
    expect(idy(wynik.nadchodzace)).toEqual([20, 21, 22]);
  });
});
