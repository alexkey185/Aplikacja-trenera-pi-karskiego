import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PlanTygodniaDokument } from '@/components/PlanTygodniaDokument';
import { LINK_PLANU_RODZICA, type PlanTygodnia, type PlanWydarzenie } from '@/lib/plan-tygodnia';

/**
 * Render test wspólnego arkusza A4 planu tygodnia (`PlanTygodniaDokument`).
 *
 * Sprawdzamy PRAWDZIWY HTML, a nie tylko źródło — bo tu rozstrzyga się
 * najważniejsze rozróżnienie ról: rodzic nie może zobaczyć kolumny
 * `Notatki trenera`, a trener tak. Przy okazji render potwierdza, że w stopce
 * stoi prawdziwy kod QR (plik z `public/`) z pełnym adresem panelu rodzica
 * i że niepełne dane meczu nie zostawiają placeholderów.
 */

const DNI = [
  '2025-12-08',
  '2025-12-09',
  '2025-12-10',
  '2025-12-11',
  '2025-12-12',
  '2025-12-13',
  '2025-12-14',
];

function wydarzenie(czesc: Partial<PlanWydarzenie> = {}): PlanWydarzenie {
  return {
    id: 1,
    data: '2025-12-08',
    godzina: '17:00:00',
    typ: 'trening',
    przeciwnik: null,
    miejsce: 'Hala Sportowa',
    notatki: 'Zbiórka 16:30',
    odwolany: false,
    powodOdwolania: null,
    czasTrwaniaMin: null,
    druzynaId: 'd1',
    druzynaNazwa: 'KS Wielopole 2014',
    ...czesc,
  };
}

function plan(czesc: Partial<PlanTygodnia> = {}): PlanTygodnia {
  return {
    tydzien: '2025-12-08',
    dni: DNI,
    etykieta: '8–14 grudnia 2025',
    poprzedni: '2025-12-01',
    nastepny: '2025-12-15',
    wydarzenia: [wydarzenie()],
    opisZakresu: 'KS Wielopole 2014',
    herbUrl: null,
    druzyny: [],
    wybranaDruzynaId: null,
    ...czesc,
  };
}

const renderuj = (tryb: 'trener' | 'rodzic', dane: PlanTygodnia = plan()) =>
  renderToStaticMarkup(createElement(PlanTygodniaDokument, { plan: dane, tryb }));

describe('arkusz A4 planu tygodnia — render', () => {
  it('trener ma kolumnę „Notatki trenera”, rodzic nie ma jej wcale', () => {
    const trener = renderuj('trener');
    const rodzic = renderuj('rodzic');

    expect(trener).toContain('Notatki trenera');
    expect(rodzic).not.toContain('Notatki trenera');
    // Obie role widzą notatkę wydarzenia (informację dla rodziców).
    expect(rodzic).toContain('Notatki');
    expect(rodzic).toContain('Zbiórka 16:30');
    // Nigdy „Notatki dodatkowe” — ustalenie z trenerem.
    expect(trener).not.toContain('Notatki dodatkowe');
  });

  it('stopka ma prawdziwy kod QR i pełny adres panelu rodzica', () => {
    const html = renderuj('rodzic');
    expect(html).toContain('/qr-rodzic-kalendarz.svg');
    expect(html).toContain(`alt="Kod QR do planu tygodnia: ${LINK_PLANU_RODZICA}"`);
    expect(html).toContain(LINK_PLANU_RODZICA);
    // Zero zewnętrznych generatorów QR.
    expect(html).not.toMatch(/src="https?:/);
  });

  it('niepełny mecz nie zostawia placeholderów', () => {
    const html = renderuj(
      'trener',
      plan({
        wydarzenia: [
          wydarzenie({ typ: 'mecz', przeciwnik: null, miejsce: null, notatki: null }),
        ],
      }),
    );

    expect(html).toContain('Mecz');
    expect(html).not.toMatch(/\[(GODZINA|RYWAL|ADRES|MIEJSCE)\]/);
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('nagłówek: herb tylko gdy klub go ma, po prawej sam napis `talent.`', () => {
    // Brak herbu → ani herbu, ani kwadratu `T.` / sygnetu `t.`.
    const bezHerbu = renderuj('trener');
    expect(bezHerbu).not.toContain('/icons/icon.svg');
    expect(bezHerbu).toContain('talent<span');
    expect(bezHerbu).toContain('Plan tygodnia');
    expect(bezHerbu).toContain('8–14 grudnia 2025');
  });

  it('karta dnia bez sekcji „Notatki” nad stopką, wydruk bez kolorowych plam', () => {
    const html = renderuj('trener');
    // Kolejność: karty dni → stopka z QR (bez bloku „Notatki” między nimi).
    // Po `alt` obrazka, bo React 19 dokłada na początku znacznika `<link
    // rel="preload" as="image">` dla tego samego pliku.
    const stopkaIdx = html.indexOf('Kod QR do planu tygodnia');
    const ostatniaKartaIdx = html.lastIndexOf('Wolne — brak zaplanowanych zajęć.');
    expect(ostatniaKartaIdx).toBeGreaterThan(-1);
    expect(stopkaIdx).toBeGreaterThan(ostatniaKartaIdx);
    // W druku plakietki i kropki tracą kolor.
    expect(html).toContain('print:bg-transparent');
    expect(html).toContain('print:bg-fg-muted');
    expect(html).toContain('druk-arkusz');
    // Pusty dzień mówi wprost, że jest wolny.
    expect(html).toContain('Wolne — brak zaplanowanych zajęć.');
  });
});
