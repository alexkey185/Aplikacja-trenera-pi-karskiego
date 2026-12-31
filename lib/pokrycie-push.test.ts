import { describe, expect, it } from 'vitest';
import {
  czyPokazywacPokryciePush,
  etykietaPokryciaPush,
  procentPokryciaPush,
} from './pokrycie-push';

/**
 * Kafel „Pokrycie push” na `/kadra` liczy rodziców z włączonymi
 * powiadomieniami. Testy pilnują odmiany zdania i progu pokazania — kafel
 * Przy zerze lub komplecie nie ma czego pokazywać, a „1 z 1 rodziców”
 * raziłoby w interfejsie.
 */
describe('etykietaPokryciaPush', () => {
  it('brak rodziców w drużynie', () => {
    expect(etykietaPokryciaPush({ rodzicow: 0, zPowiadomieniami: 0 })).toBe(
      'Brak rodziców w tej drużynie',
    );
  });

  it('nikt nie włączył powiadomień', () => {
    expect(etykietaPokryciaPush({ rodzicow: 4, zPowiadomieniami: 0 })).toBe(
      'Żaden rodzic nie włączył powiadomień',
    );
  });

  it('część rodziców ma push', () => {
    expect(etykietaPokryciaPush({ rodzicow: 5, zPowiadomieniami: 2 })).toBe(
      '2 z 5 rodziców ma włączone powiadomienia',
    );
  });

  it('komplet rodziców nie buduje zdania „5 z 5”', () => {
    expect(etykietaPokryciaPush({ rodzicow: 5, zPowiadomieniami: 5 })).toBe(
      'Każdy rodzic ma włączone powiadomienia',
    );
  });
});

describe('procentPokryciaPush', () => {
  it('liczy udział w procentach', () => {
    expect(procentPokryciaPush({ rodzicow: 3, zPowiadomieniami: 1 })).toBe(33);
    expect(procentPokryciaPush({ rodzicow: 4, zPowiadomieniami: 3 })).toBe(75);
  });

  it('nie dzieli przez zero przy pustej drużynie', () => {
    expect(procentPokryciaPush({ rodzicow: 0, zPowiadomieniami: 0 })).toBe(0);
  });

  it('nigdy nie przekracza 100% (podwójne liczenie nie zawyża)', () => {
    expect(procentPokryciaPush({ rodzicow: 2, zPowiadomieniami: 2 })).toBe(100);
  });
});

describe('czyPokazywacPokryciePush', () => {
  it('pokazuje kafel, gdy jest kogo prosić o włączenie pusha', () => {
    expect(czyPokazywacPokryciePush({ rodzicow: 4, zPowiadomieniami: 1 })).toBe(true);
    expect(czyPokazywacPokryciePush({ rodzicow: 4, zPowiadomieniami: 0 })).toBe(true);
  });

  it('chowa kafel przy komplecie i bez rodziców', () => {
    expect(czyPokazywacPokryciePush({ rodzicow: 4, zPowiadomieniami: 4 })).toBe(false);
    expect(czyPokazywacPokryciePush({ rodzicow: 0, zPowiadomieniami: 0 })).toBe(false);
  });
});
