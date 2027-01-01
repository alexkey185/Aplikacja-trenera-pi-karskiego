import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  KOD_QR_PLANU,
  LINK_PLANU_RODZICA,
  dniTygodnia,
  etykietaTygodnia,
  legendaPlanu,
  linkPlanuTygodnia,
  normalizujTydzien,
  tekstPlanuWhatsApp,
  tytulWydarzeniaPlanu,
  type PlanTygodnia,
  type PlanWydarzenie,
} from './plan-tygodnia';

/**
 * Plan tygodnia do wydruku (trener + rodzic) i publikacji na WhatsAppie.
 *
 * Pilnuje trzech obietnic z ustaleń:
 *  1. kod QR w stopce jest PRAWDZIWY (statyczny plik w `public/`) i zawsze
 *     wskazuje na `https://www.talentapp.pl/rodzic/kalendarz`,
 *  2. rodzic dostaje plan wyłącznie drużyn swoich dzieci i nie widzi kolumny
 *     `Notatki trenera`,
 *  3. na `/rodzic` jest widoczny przycisk „Plan tygodnia (PDF / Druk)”.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');

const TERAZ_PLAN: PlanTygodnia = {
  tydzien: '2025-12-08',
  dni: dniTygodnia('2025-12-08'),
  etykieta: etykietaTygodnia('2025-12-08'),
  poprzedni: '2025-12-01',
  nastepny: '2025-12-15',
  wydarzenia: [],
  opisZakresu: 'KS Wielopole 2014',
  herbUrl: null,
  druzyny: [],
  wybranaDruzynaId: null,
};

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

describe('plan tygodnia — tydzień i etykiety', () => {
  it('tydzień to poniedziałek–niedziela, a zła data wraca do bieżącego tygodnia', () => {
    expect(dniTygodnia('2025-12-08')).toEqual([
      '2025-12-08',
      '2025-12-09',
      '2025-12-10',
      '2025-12-11',
      '2025-12-12',
      '2025-12-13',
      '2025-12-14',
    ]);
    // Czwartek trafia do poniedziałku swojego tygodnia.
    expect(normalizujTydzien('2025-12-11')).toBe('2025-12-08');
    // Śmieć w `?tydzien=` nie może wywalić ekranu.
    const biezacy = normalizujTydzien('bzdura');
    expect(biezacy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(`${biezacy}T00:00:00`).getDay()).toBe(1);
  });

  it('etykieta tygodnia po polsku, także przez granicę miesiąca i roku', () => {
    expect(etykietaTygodnia('2025-12-08')).toBe('8–14 grudnia 2025');
    expect(etykietaTygodnia('2025-09-29')).toBe('29 września – 5 października 2025');
    expect(etykietaTygodnia('2025-12-29')).toBe('29 grudnia 2025 – 4 stycznia 2026');
  });

  it('link do eksportu niesie tydzień i filtr drużyny', () => {
    expect(linkPlanuTygodnia({ baza: '/kalendarz/eksport', tydzien: '2025-12-08' })).toBe(
      '/kalendarz/eksport?tydzien=2025-12-08',
    );
    expect(
      linkPlanuTygodnia({
        baza: '/rodzic/kalendarz/eksport',
        tydzien: '2025-12-08',
        druzyna: 'd1',
      }),
    ).toBe('/rodzic/kalendarz/eksport?tydzien=2025-12-08&druzyna=d1');
  });
});

describe('plan tygodnia — legenda, tytuły i wiadomość na WhatsApp', () => {
  it('legenda pokazuje tylko typy obecne w tygodniu', () => {
    expect(legendaPlanu([])).toEqual([]);
    const legenda = legendaPlanu([
      wydarzenie(),
      wydarzenie({ id: 2, typ: 'mecz' }),
      wydarzenie({ id: 3, typ: 'trening' }),
    ]);
    expect(legenda.map((pozycja) => pozycja.typ)).toEqual(['trening', 'mecz']);
    expect(legenda[0].kropka).toBe('bg-ok');
    expect(legenda[1].kropka).toBe('bg-warn');
  });

  it('brak danych meczu nie zostawia placeholderów w stylu `[RYWAL]`', () => {
    expect(tytulWydarzeniaPlanu({ typ: 'mecz', przeciwnik: null })).toBe('Mecz');
    expect(tytulWydarzeniaPlanu({ typ: 'mecz', przeciwnik: '  ' })).toBe('Mecz');
    expect(tytulWydarzeniaPlanu({ typ: 'mecz', przeciwnik: 'Orliki 2014' })).toBe(
      'Mecz vs. Orliki 2014',
    );
    const zrodlo = czytaj('components', 'PlanTygodniaDokument.tsx')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(zrodlo).not.toMatch(/\[(GODZINA|RYWAL|ADRES|MIEJSCE)\]/);
  });

  it('wiadomość na WhatsApp ma kropki typów, uwagi i link do panelu rodzica', () => {
    const tekst = tekstPlanuWhatsApp({
      ...TERAZ_PLAN,
      wydarzenia: [
        wydarzenie(),
        wydarzenie({
          id: 2,
          data: '2025-12-10',
          godzina: '10:00:00',
          typ: 'mecz',
          przeciwnik: 'Orliki 2014',
          miejsce: 'Boisko szkolne',
          notatki: null,
        }),
        wydarzenie({
          id: 3,
          data: '2025-12-12',
          godzina: '18:00:00',
          typ: 'trening',
          odwolany: true,
          powodOdwolania: 'Zima',
          notatki: null,
          miejsce: null,
        }),
      ],
    });

    expect(tekst).toContain('📅 Plan tygodnia 8–14 grudnia 2025');
    expect(tekst).toContain('🟢 Pn 08.12 · 17:00 · Trening');
    expect(tekst).toContain('📍 Hala Sportowa');
    expect(tekst).toContain('🗒️ Zbiórka 16:30');
    expect(tekst).toContain('🟡 Śr 10.12 · 10:00 · Mecz vs. Orliki 2014');
    expect(tekst).toContain('ODWOŁANE');
    expect(tekst).toContain('Powód odwołania: Zima');
    expect(tekst).toContain(`📱 Plan zawsze pod ręką: ${LINK_PLANU_RODZICA}`);
    // Pusty tydzień mówi wprost, że nic nie ma — bez pustych wierszy.
    expect(tekstPlanuWhatsApp(TERAZ_PLAN)).toContain('W tym tygodniu nie ma zaplanowanych zajęć.');
  });

  it('link `wa.me` do udostępnienia planu nie wymaga numeru', () => {
    const whatsapp = czytaj('lib', 'whatsapp.ts');
    expect(whatsapp).toContain('export function linkWhatsAppUdostepnij');
    expect(whatsapp).toContain('`https://wa.me/?text=${encodeURIComponent(tekst)}`');
  });
});

describe('kod QR w stopce planu', () => {
  it('zawsze wskazuje pełny adres panelu rodzica', () => {
    expect(LINK_PLANU_RODZICA).toBe('https://www.talentapp.pl/rodzic/kalendarz');
    // Ten sam adres jest w generatorze kodu — inaczej QR prowadziłby gdzie indziej.
    const generator = czytaj('scripts', 'qr-plan-tygodnia.mjs');
    expect(generator).toContain(`'${LINK_PLANU_RODZICA}'`);
  });

  it('to prawdziwy, lokalny plik SVG (bez CDN-a), a arkusz go używa', () => {
    expect(KOD_QR_PLANU).toBe('/qr-rodzic-kalendarz.svg');
    const plik = join('public', 'qr-rodzic-kalendarz.svg');
    expect(statSync(plik).size).toBeGreaterThan(500);
    const svg = readFileSync(plik, 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox');

    const arkusz = czytaj('components', 'PlanTygodniaDokument.tsx');
    expect(arkusz).toContain('src={KOD_QR_PLANU}');
    expect(arkusz).toContain('{LINK_PLANU_RODZICA}');
    // Zero odwołań do zewnętrznego generatora QR w CDN.
    expect(arkusz).not.toMatch(/https?:\/\/(?!www\.talentapp\.pl)/);
  });
});

describe('plan tygodnia — role i wejścia', () => {
  const arkusz = czytaj('components', 'PlanTygodniaDokument.tsx');
  const serwer = czytaj('lib', 'plan-tygodnia-serwer.ts');
  const stronaRodzica = czytaj('app', 'rodzic', 'kalendarz', 'eksport', 'page.tsx');
  const stronaTrenera = czytaj('app', 'kalendarz', 'eksport', 'page.tsx');
  const pulpitRodzica = czytaj('app', '(rodzic)', 'rodzic', 'page.tsx');

  it('kolumna „Notatki trenera” istnieje tylko w trybie trenera', () => {
    expect(arkusz).toContain("tryb === 'trener' && (");
    expect(arkusz).toContain('Notatki trenera');
    expect(arkusz).not.toContain('Notatki dodatkowe');
    expect(stronaRodzica).toContain('tryb="rodzic"');
    expect(stronaTrenera).toContain('tryb="trener"');
  });

  it('rodzic dostaje wyłącznie zajęcia drużyn swoich dzieci (RLS + filtr)', () => {
    const rodzic = serwer.slice(serwer.indexOf('pobierzPlanTygodniaRodzica'));
    expect(rodzic).toContain('getDzieciRodzica()');
    expect(rodzic).toContain(".in('druzyna_id', ids)");
    expect(rodzic).not.toContain('getDruzyny');

    // Trener filtruje po swoich drużynach i po `?druzyna=`.
    const trener = serwer.slice(
      serwer.indexOf('pobierzPlanTygodniaTrenera'),
      serwer.indexOf('pobierzPlanTygodniaRodzica'),
    );
    expect(trener).toContain('getDruzyny()');
    expect(trener).toContain(".in('druzyna_id', ids)");
  });

  it('na pulpicie rodzica jest przycisk „Plan tygodnia (PDF / Druk)”', () => {
    expect(pulpitRodzica).toContain('href="/rodzic/kalendarz/eksport"');
    expect(pulpitRodzica).toContain('Plan tygodnia (PDF / Druk)');
  });

  it('oba ekrany mają wydruk i powrót, trener dodatkowo WhatsApp', () => {
    expect(stronaRodzica).toContain('<DrukujPlanPrzycisk />');
    expect(stronaRodzica).toContain('href="/rodzic/kalendarz"');
    // Przycisk wydruku otwiera systemowe okno (window.print) — ten sam dla obu ról.
    expect(czytaj('components', 'DrukujPlanPrzycisk.tsx')).toContain('window.print()');
    expect(stronaTrenera).toContain('<DrukujPlanPrzycisk />');
    expect(stronaTrenera).toContain('<UdostepnijPlanWhatsApp');
    expect(stronaTrenera).toContain('tekstPlanuWhatsApp(plan)');
    // Trener zostaje przy przełączaniu tygodnia i filtrze drużyny.
    expect(stronaTrenera).toContain('aria-label="Poprzedni tydzień"');
    expect(stronaTrenera).toContain('aria-label="Następny tydzień"');
    expect(stronaTrenera).toContain('Wszystkie');
  });

  it('jeden szablon A4 dla obu ról — bez duplikatu', () => {
    expect(stronaTrenera).toContain('<PlanTygodniaDokument plan={plan} tryb="trener" />');
    expect(stronaRodzica).toContain('<PlanTygodniaDokument plan={plan} tryb="rodzic" />');
    // Wydruk w czerni/szarości: plakietki i kropki tracą kolor.
    expect(arkusz).toContain('print:bg-transparent');
    expect(arkusz).toContain('print:bg-fg-muted');
    expect(arkusz).toContain('druk-arkusz');
  });
});
