import { describe, expect, it } from 'vitest';

import {
  DNI_NA_NIEUZYWANE_ZAPROSZENIA,
  MIESIACE_NA_AKCEPTOWANE_ZAPROSZENIA,
  granicaAkceptowanych,
  granicaNieaktywnych,
} from './retencja-zaproszen';

/**
 * Retencja zaproszeń jest obietnicą złożoną w Polityce prywatności (pkt 5),
 * więc testy pilnują dwóch rzeczy: że okresy nie rozjeżdżają się z dokumentem
 * i że granice liczą się deterministycznie (cron nie może „przesuwać się”
 * o kilka dni zależnie od miesiąca).
 */

describe('retencja-zaproszen', () => {
  it('nieużywane zaproszenia: granica to 30 dni przed „teraz”', () => {
    const granica = granicaNieaktywnych(new Date('2026-12-10T12:00:00.000Z'));
    expect(granica).toBe('2026-11-10T12:00:00.000Z');
  });

  it('przyjęte zaproszenia: granica to 12 miesięcy kalendarzowych wstecz', () => {
    const granica = granicaAkceptowanych(new Date('2026-12-10T12:00:00.000Z'));
    expect(granica).toBe('2025-12-10T12:00:00.000Z');
  });

  it('przyjęte zaproszenia: przejście przez granicę roku działa w obie strony', () => {
    expect(granicaAkceptowanych(new Date('2026-01-15T08:30:00.000Z'))).toBe(
      '2025-01-15T08:30:00.000Z',
    );
    expect(granicaAkceptowanych(new Date('2027-02-01T00:00:00.000Z'))).toBe(
      '2026-02-01T00:00:00.000Z',
    );
  });

  it('okresy zgadzają się z deklaracją w /prywatnosc pkt 5', () => {
    expect(DNI_NA_NIEUZYWANE_ZAPROSZENIA).toBe(30);
    expect(MIESIACE_NA_AKCEPTOWANE_ZAPROSZENIA).toBe(12);
  });
});
