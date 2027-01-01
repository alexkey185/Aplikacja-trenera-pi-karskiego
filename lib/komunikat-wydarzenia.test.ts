import { describe, expect, it } from 'vitest';

import { LINK_RODZICA_ABSOLUTNY, komunikatWydarzenia } from './komunikat-wydarzenia';
import { tagZmianyPlanu, trescInformacjiDlaRodzicow } from './powiadomienia-tresci';

describe('komunikatWydarzenia — „Kopiuj na WhatsApp”', () => {
  it('odwołane zajęcia: typ po polsku, data, godzina, powód i link', () => {
    const tekst = komunikatWydarzenia({
      typ: 'trening',
      data: '2026-12-12',
      godzina: '17:00:00',
      odwolany: true,
      powodOdwolania: 'Pogoda — zajęcia odwołane',
    });

    expect(tekst).toBe(
      `Trening 12.12.2026, 17:00 — zajęcia ODWOŁANE. Powód: Pogoda — zajęcia odwołane. Szczegóły: ${LINK_RODZICA_ABSOLUTNY}`,
    );
    expect(LINK_RODZICA_ABSOLUTNY).toBe('https://www.talentapp.pl/rodzic');
  });

  it('odwołane bez powodu nie zostawia „Powód: null”', () => {
    const tekst = komunikatWydarzenia({
      typ: 'mecz',
      data: '2026-12-12',
      godzina: '11:00',
      odwolany: true,
      powodOdwolania: null,
    });

    expect(tekst).toContain('Mecz 12.12.2026, 11:00 — zajęcia ODWOŁANE.');
    expect(tekst).not.toContain('null');
    expect(tekst).not.toContain('Powód:');
  });

  it('zwykłe zajęcia niosą informację dla rodziców (notatkę)', () => {
    const tekst = komunikatWydarzenia({
      typ: 'trening_motoryczny',
      data: '2026-12-12',
      godzina: '18:00:00',
      notatki: 'Zbiórka 15 minut wcześniej.',
    });

    expect(tekst).toBe(
      `Trening motoryczny 12.12.2026, 18:00 — Zbiórka 15 minut wcześniej. Szczegóły: ${LINK_RODZICA_ABSOLUTNY}`,
    );
    // Surowy typ z bazy nie może wyciec do wiadomości.
    expect(tekst).not.toContain('trening_motoryczny');
  });

  it('bez godziny i bez notatki zostaje samo „Typ data.”', () => {
    expect(
      komunikatWydarzenia({ typ: 'turniej', data: '2026-12-12', godzina: null, notatki: '  ' }),
    ).toBe(`Turniej 12.12.2026. Szczegóły: ${LINK_RODZICA_ABSOLUTNY}`);
  });
});

describe('trescInformacjiDlaRodzicow — preset „1-klik na boisku”', () => {
  it('ma polski typ wydarzenia, datę, godzinę i treść dopisku', () => {
    const tresc = trescInformacjiDlaRodzicow({
      typ: 'trening',
      data: '2026-12-12',
      godzina: '17:00:00',
      informacja: 'Zajęcia na hali (halówki) — proszę o buty halowe.',
    });

    expect(tresc.title).toBe('Informacja od trenera');
    expect(tresc.body).toContain('Trening 12.12.2026 o 17:00:');
    expect(tresc.body).toContain('Zajęcia na hali (halówki)');
    expect(tresc.body).not.toContain('trening');
  });

  it('dzieli tag zmiany planu z odwołaniem — jeden alert na wydarzenie', () => {
    expect(tagZmianyPlanu(42)).toBe('zmiana-42');
  });
});
