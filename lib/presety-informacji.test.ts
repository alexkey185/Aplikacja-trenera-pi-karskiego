import { describe, expect, it } from 'vitest';

import { PRESETY_INFORMACJI, type PresetInformacji } from './presety-informacji';

/**
 * Presety „1-klik na boisku” są dopisywane do `treningi.notatki` i wysyłane
 * push-em do rodziców, więc tekst musi być kompletny i krótki — inaczej
 * `ustawPresetWydarzenia` utnie go na `NOTATKI_MAX` (500 znaków).
 */
describe('PRESETY_INFORMACJI', () => {
  it('ma oba presety z niepustym dopiskiem', () => {
    const klucze: PresetInformacji[] = Object.keys(PRESETY_INFORMACJI) as PresetInformacji[];

    expect(klucze.sort()).toEqual(['hala', 'zbior']);
    for (const klucz of klucze) {
      expect(PRESETY_INFORMACJI[klucz].trim().length).toBeGreaterThan(0);
    }
  });

  it('każdy dopisek mieści się w limicie długości notatki (500 znaków)', () => {
    for (const dopisek of Object.values(PRESETY_INFORMACJI)) {
      expect(dopisek.length).toBeLessThanOrEqual(500);
    }
  });
});
