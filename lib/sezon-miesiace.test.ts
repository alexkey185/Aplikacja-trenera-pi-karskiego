import { describe, expect, it } from 'vitest';
import {
  biezacyMiesiac,
  domyslnyMiesiac,
  dostepneMiesiace,
  nazwaMiesiaca,
  odmianaMeczow,
  odmianaZaplanowanych,
  opisMeczow,
  opisZaplanowanych,
  pogrupujMeczeWMiesiace,
  sasiedniMiesiac,
  sortujMeczeWMiesiacu,
  type MeczMiesiaca,
} from './sezon-miesiace';

/** Mecz w danym dniu (godzina domyślnie 11:00) — `id` rośnie z datą, żeby był stabilny. */
const mecz = (id: number, data: string, godzina = '11:00:00'): MeczMiesiaca => ({
  id,
  data,
  godzina,
});

/** „Teraz” w południe czasu polskiego (grudzień = UTC+1). */
const TERAZ_GRUDZIEN = new Date('2026-12-28T11:00:00Z');

const numery = (lista: MeczMiesiaca[]) => lista.map((m) => m.id);

describe('biezacyMiesiac', () => {
  it('liczy miesiąc w czasie warszawskim, a nie serwerowym (UTC)', () => {
    // 31 grudnia 23:30 UTC to już 1 stycznia 00:30 w Warszawie.
    expect(biezacyMiesiac(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01');
    expect(biezacyMiesiac(new Date('2026-12-31T22:30:00Z'))).toBe('2026-12');
  });
});

describe('domyslnyMiesiac', () => {
  it('wybiera bieżący miesiąc, gdy ma mecze', () => {
    expect(domyslnyMiesiac(['2026-11', '2026-12', '2027-01'], TERAZ_GRUDZIEN)).toBe('2026-12');
  });

  it('przy pustym bieżącym miesiącu wybiera najbliższy nadchodzący', () => {
    expect(domyslnyMiesiac(['2026-10', '2027-02', '2027-01'], TERAZ_GRUDZIEN)).toBe('2027-01');
  });

  it('gdy nie ma już przyszłości, wybiera ostatni (najnowszy) miesiąc z meczami', () => {
    expect(domyslnyMiesiac(['2026-09', '2026-11', '2026-10'], TERAZ_GRUDZIEN)).toBe('2026-11');
  });

  it('dla pustej listy zwraca null', () => {
    expect(domyslnyMiesiac([], TERAZ_GRUDZIEN)).toBeNull();
  });
});

describe('sortujMeczeWMiesiacu', () => {
  it('miesiąc przyszły sortuje rosnąco — 10 sty przed 31 sty', () => {
    const styczen = [
      mecz(4, '2027-01-31'),
      mecz(2, '2027-01-17'),
      mecz(1, '2027-01-10'),
      mecz(3, '2027-01-24'),
    ];

    expect(numery(sortujMeczeWMiesiacu(styczen, TERAZ_GRUDZIEN))).toEqual([1, 2, 3, 4]);
  });

  it('miesiąc przeszły sortuje malejąco — najnowszy wynik u góry', () => {
    const listopad = [mecz(1, '2026-11-08'), mecz(3, '2026-11-22'), mecz(2, '2026-11-15')];

    expect(numery(sortujMeczeWMiesiacu(listopad, TERAZ_GRUDZIEN))).toEqual([3, 2, 1]);
  });

  it('miesiąc bieżący mieszany: najpierw zaplanowane rosnąco, potem rozegrane malejąco', () => {
    const grudzien = [
      mecz(1, '2026-12-05'),
      mecz(2, '2026-12-20'),
      mecz(4, '2026-12-31'),
      mecz(3, '2026-12-30'),
    ];

    expect(numery(sortujMeczeWMiesiacu(grudzien, TERAZ_GRUDZIEN))).toEqual([3, 4, 2, 1]);
  });

  it('mecz z przeszłości trafia do grupy minionych, nawet gdy nie ma jeszcze wyniku', () => {
    // 10 i 20 grudnia już minęły (bez wyników = zaległe), 30 grudnia jest jeszcze przed nami.
    const grudzien = [mecz(1, '2026-12-10'), mecz(2, '2026-12-20'), mecz(3, '2026-12-30')];

    expect(numery(sortujMeczeWMiesiacu(grudzien, TERAZ_GRUDZIEN))).toEqual([3, 2, 1]);
  });

  it('mecze z tego samego terminu układa po `id` (stabilnie)', () => {
    const styczen = [mecz(3, '2027-01-10'), mecz(1, '2027-01-10'), mecz(2, '2027-01-10')];

    expect(numery(sortujMeczeWMiesiacu(styczen, TERAZ_GRUDZIEN))).toEqual([1, 2, 3]);
  });
});

describe('nazwaMiesiaca', () => {
  it('składa polską nazwę miesiąca z rokiem, z wielkiej litery', () => {
    expect(nazwaMiesiaca('2026-12')).toBe('Grudzień 2026');
    expect(nazwaMiesiaca('2027-01')).toBe('Styczeń 2027');
    expect(nazwaMiesiaca('2026-02')).toBe('Luty 2026');
  });
});

describe('odmianaMeczow', () => {
  it('odmienia liczbę meczów po polsku', () => {
    expect(odmianaMeczow(0)).toBe('meczów');
    expect(odmianaMeczow(1)).toBe('mecz');
    expect(odmianaMeczow(2)).toBe('mecze');
    expect(odmianaMeczow(4)).toBe('mecze');
    expect(odmianaMeczow(5)).toBe('meczów');
    expect(odmianaMeczow(12)).toBe('meczów');
    expect(odmianaMeczow(14)).toBe('meczów');
    expect(odmianaMeczow(22)).toBe('mecze');
    expect(odmianaMeczow(112)).toBe('meczów');
  });

  it('składa etykietę z liczbą', () => {
    expect(opisMeczow(1)).toBe('1 mecz');
    expect(opisMeczow(4)).toBe('4 mecze');
    expect(opisMeczow(5)).toBe('5 meczów');
  });
});

describe('odmianaZaplanowanych', () => {
  it('odmienia plan meczów po polsku', () => {
    expect(odmianaZaplanowanych(1)).toBe('zaplanowany');
    expect(odmianaZaplanowanych(4)).toBe('zaplanowane');
    expect(odmianaZaplanowanych(5)).toBe('zaplanowanych');
    expect(odmianaZaplanowanych(12)).toBe('zaplanowanych');
    expect(odmianaZaplanowanych(22)).toBe('zaplanowane');
  });

  it('składa etykietę z liczbą', () => {
    expect(opisZaplanowanych(1)).toBe('1 zaplanowany');
    expect(opisZaplanowanych(4)).toBe('4 zaplanowane');
    expect(opisZaplanowanych(5)).toBe('5 zaplanowanych');
  });
});

describe('dostepneMiesiace', () => {
  it('zwraca tylko miesiące z meczami, rosnąco i bez powtórzeń', () => {
    const mecze = [
      mecz(1, '2027-01-10'),
      mecz(2, '2026-11-22'),
      mecz(3, '2027-01-24'),
      mecz(4, '2026-12-20'),
    ];

    expect(dostepneMiesiace(mecze)).toEqual(['2026-11', '2026-12', '2027-01']);
  });

  it('dla pustej listy zwraca pustą tablicę', () => {
    expect(dostepneMiesiace([])).toEqual([]);
  });
});

describe('sasiedniMiesiac', () => {
  const klucze = ['2026-11', '2026-12', '2027-01'];

  it('zwraca sąsiada w podanym kierunku', () => {
    expect(sasiedniMiesiac(klucze, '2026-12', -1)).toBe('2026-11');
    expect(sasiedniMiesiac(klucze, '2026-12', 1)).toBe('2027-01');
  });

  it('na brzegu listy zwraca null', () => {
    expect(sasiedniMiesiac(klucze, '2026-11', -1)).toBeNull();
    expect(sasiedniMiesiac(klucze, '2027-01', 1)).toBeNull();
  });

  it('nieznany miesiąc nie ma sąsiada', () => {
    expect(sasiedniMiesiac(klucze, '2025-08', 1)).toBeNull();
  });
});

describe('pogrupujMeczeWMiesiace', () => {
  it('stawia miesiące od najbliższego: bieżący, przyszłe rosnąco, przeszłe malejąco', () => {
    const mecze = [
      mecz(1, '2026-09-12'),
      mecz(2, '2027-02-07'),
      mecz(3, '2026-11-22'),
      mecz(4, '2026-12-05'),
      mecz(5, '2026-12-30'),
      mecz(6, '2027-01-31'),
      mecz(7, '2027-01-10'),
    ];

    const grupy = pogrupujMeczeWMiesiace(mecze, TERAZ_GRUDZIEN);

    expect(grupy.map((grupa) => grupa.klucz)).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
      '2026-11',
      '2026-09',
    ]);
    expect(grupy.map((grupa) => grupa.nazwa)).toEqual([
      'Grudzień 2026',
      'Styczeń 2027',
      'Luty 2027',
      'Listopad 2026',
      'Wrzesień 2026',
    ]);
    // Grudzień mieszany: 30 grudnia (plan) nad 5 grudnia (rozegrany).
    expect(numery(grupy[0].mecze)).toEqual([5, 4]);
    // Styczeń: najbliższy termin u góry (10 sty, nie 31 sty).
    expect(numery(grupy[1].mecze)).toEqual([7, 6]);
  });

  it('bez meczów zwraca pustą listę', () => {
    expect(pogrupujMeczeWMiesiace([], TERAZ_GRUDZIEN)).toEqual([]);
  });
});
