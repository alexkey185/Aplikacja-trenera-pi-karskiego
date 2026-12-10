import { describe, expect, it } from 'vitest';
import {
  czyPokazywacKafel,
  etykietaKontRodzicow,
  procentKontRodzicow,
} from './konta-rodzicow';

/**
 * Kafel „Konta rodziców” liczy zawodników z podpiętym rodzicem, nie
 * subskrypcje push (te dostaje wyłącznie kadra). Testy pilnują odmiany zdań
 * i tego, że kafel znika, gdy nie ma kogo dopraszać.
 */

describe('etykietaKontRodzicow', () => {
  it('odmienia przez liczby zamiast kleić „1 z 1 zawodników”', () => {
    expect(etykietaKontRodzicow({ zawodnikow: 12, zKontem: 0 })).toBe(
      'Brak podpiętych rodziców',
    );
    expect(etykietaKontRodzicow({ zawodnikow: 12, zKontem: 1 })).toBe(
      '1 z 12 zawodników ma konto rodzica',
    );
    expect(etykietaKontRodzicow({ zawodnikow: 12, zKontem: 5 })).toBe(
      '5 z 12 zawodników ma konto rodzica',
    );
  });

  it('przy komplecie mówi o każdym zawodniku, a przy pustej kadrze o braku zawodników', () => {
    expect(etykietaKontRodzicow({ zawodnikow: 1, zKontem: 1 })).toBe(
      'Każdy zawodnik ma konto rodzica',
    );
    expect(etykietaKontRodzicow({ zawodnikow: 0, zKontem: 0 })).toBe(
      'Brak zawodników w kadrze',
    );
  });

  it('nie obiecuje więcej kont, niż jest zawodników', () => {
    // Jeden rodzic może być podpięty do rodzeństwa — licznik nie może przebić mianownika.
    expect(etykietaKontRodzicow({ zawodnikow: 2, zKontem: 2 })).toBe(
      'Każdy zawodnik ma konto rodzica',
    );
  });
});

describe('procentKontRodzicow', () => {
  it('zaokrągla do całości, a przy pustej kadrze daje 0', () => {
    expect(procentKontRodzicow({ zawodnikow: 0, zKontem: 0 })).toBe(0);
    expect(procentKontRodzicow({ zawodnikow: 12, zKontem: 0 })).toBe(0);
    expect(procentKontRodzicow({ zawodnikow: 12, zKontem: 3 })).toBe(25);
    expect(procentKontRodzicow({ zawodnikow: 15, zKontem: 8 })).toBe(53);
    expect(procentKontRodzicow({ zawodnikow: 4, zKontem: 4 })).toBe(100);
  });
});

describe('czyPokazywacKafel', () => {
  it('pokazuje kafel tylko wtedy, gdy jest kogo dopraszać', () => {
    expect(czyPokazywacKafel({ zawodnikow: 12, zKontem: 0 })).toBe(true);
    expect(czyPokazywacKafel({ zawodnikow: 12, zKontem: 11 })).toBe(true);
    expect(czyPokazywacKafel({ zawodnikow: 12, zKontem: 12 })).toBe(false);
    expect(czyPokazywacKafel({ zawodnikow: 0, zKontem: 0 })).toBe(false);
  });
});
