import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { pasekOgloszenKadry, type Ogloszenie } from './ogloszenia';

/**
 * Pasek ogłoszeń kadry na pulpicie trenera (`components/OgloszeniaKadry.tsx`).
 *
 * Wymagania z ustaleń z trenerem:
 *  • pasek stoi POD kartą „Dziś” — nigdy nad powitaniem „Cześć, Adam”,
 *  • ma JEDNĄ zwartą wysokość: 0 ogłoszeń = nic, 1 = tytuł + podpis,
 *    2+ = tytuł najnowszego + pigułka `+N` (nigdy stos kart),
 *  • cały wiersz jest jednym przyciskiem (bez osobnego „Zarządzaj”),
 *  • sortowanie: `aktywneOgloszenia` → `created_at` malejąco (najnowsze pierwsze).
 */

const TERAZ = new Date('2026-01-05T09:00:00.000Z');

function ogloszenie(
  id: string,
  createdAt: string,
  wygasaAt: string | null = null,
  druzynaNazwa = 'KS Wielopole 2014',
): Ogloszenie {
  return {
    id,
    druzynaId: `druzyna-${id}`,
    druzynaNazwa,
    tresc: `Tytuł ${id}\nTreść ${id}`,
    wygasaAt,
    createdAt,
    autorId: 'trener',
  };
}

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('pasek ogłoszeń kadry — model widoku', () => {
  it('przy zerze aktywnych ogłoszeń nie ma nic (żadnego pustego pudełka)', () => {
    expect(pasekOgloszenKadry({ ogloszenia: [], teraz: TERAZ })).toBeNull();
    // Ogłoszenie po terminie też nie liczy się do paska.
    const wygasle = ogloszenie('a', '2026-01-01T10:00:00.000Z', '2026-01-02T10:00:00.000Z');
    expect(pasekOgloszenKadry({ ogloszenia: [wygasle], teraz: TERAZ })).toBeNull();
  });

  it('jedno ogłoszenie: tytuł, drużyna i data ważności w drugiej linii', () => {
    const pasek = pasekOgloszenKadry({
      ogloszenia: [ogloszenie('a', '2026-01-04T10:00:00.000Z', '2026-01-20T10:00:00.000Z')],
      pokazDruzyna: true,
      teraz: TERAZ,
    });

    expect(pasek).toEqual({
      liczba: 1,
      tytul: 'Tytuł a',
      reszta: null,
      druzyna: 'KS Wielopole 2014',
      waznosc: 'Ważne do 20.01',
      podpis: null,
      ariaLabel: '1 aktywne ogłoszenie — zarządzaj',
    });
    // Krótki termin mówi „za ile dni” — to nadal data ważności, tylko słownie.
    const wkrotce = pasekOgloszenKadry({
      ogloszenia: [ogloszenie('a', '2026-01-04T10:00:00.000Z', '2026-01-06T10:00:00.000Z')],
      teraz: TERAZ,
    });
    expect(wkrotce?.waznosc).toBe('Jeszcze 2 dni');
  });

  it('jedna drużyna i brak terminu: druga linia nie zostaje pusta', () => {
    const pasek = pasekOgloszenKadry({
      ogloszenia: [ogloszenie('a', '2026-01-04T10:00:00.000Z', null)],
      pokazDruzyna: false,
      teraz: TERAZ,
    });

    expect(pasek?.druzyna).toBeNull();
    expect(pasek?.waznosc).toBeNull();
    expect(pasek?.podpis).toBe('Dotknij, aby zarządzać');
  });

  it('trzy ogłoszenia: jedna pigułka `+2` i podpis o łącznie trzech', () => {
    const pasek = pasekOgloszenKadry({
      ogloszenia: [
        ogloszenie('starsze', '2026-01-01T10:00:00.000Z'),
        ogloszenie('najnowsze', '2026-01-04T10:00:00.000Z'),
        ogloszenie('srednie', '2026-01-02T10:00:00.000Z'),
      ],
      pokazDruzyna: true,
      teraz: TERAZ,
    });

    expect(pasek?.liczba).toBe(3);
    // Kolejność z `aktywneOgloszenia`: najnowsze `created_at` pierwsze.
    expect(pasek?.tytul).toBe('Tytuł najnowsze');
    expect(pasek?.reszta).toBe(2);
    expect(pasek?.podpis).toBe('Łącznie 3 aktywne · dotknij, aby zarządzać');
    expect(pasek?.ariaLabel).toBe('3 aktywne ogłoszenia — zarządzaj');
    // Przy 2+ ogłoszeniach podpis jest zbiorczy — drużyna i termin znikają.
    expect(pasek?.druzyna).toBeNull();
    expect(pasek?.waznosc).toBeNull();
  });

  it('odmienia „aktywnych” od pięciu w górę', () => {
    const lista = Array.from({ length: 5 }, (_, indeks) =>
      ogloszenie(`o${indeks}`, `2026-01-0${indeks + 1}T10:00:00.000Z`),
    );
    const pasek = pasekOgloszenKadry({ ogloszenia: lista, teraz: TERAZ });

    expect(pasek?.reszta).toBe(4);
    expect(pasek?.podpis).toBe('Łącznie 5 aktywnych · dotknij, aby zarządzać');
    expect(pasek?.ariaLabel).toBe('5 aktywnych ogłoszeń — zarządzaj');
  });
});

describe('pasek ogłoszeń kadry — układ i hierarchia', () => {
  const komponent = bezKomentarzy(czytaj('components', 'OgloszeniaKadry.tsx'));
  const pulpit = bezKomentarzy(czytaj('app', '(app)', 'dashboard', 'page.tsx'));
  const klient = bezKomentarzy(czytaj('app', '(app)', 'dashboard', 'dashboardClient.tsx'));
  const tydzienMobile = bezKomentarzy(
    czytaj('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx'),
  );

  it('to jeden wiersz o stałej wysokości, nie stos kart', () => {
    // Dokładnie jeden wiersz z testidem = brak wariantu „blok” z listą.
    expect(komponent.match(/data-testid="ogloszenia-kadry"/g)).toHaveLength(1);
    expect(komponent).not.toContain("wariant === 'wiersz'");
    expect(komponent).not.toContain("wariant === 'blok'");
    // Sam pasek nie renderuje listy ogłoszeń — pełną listę pokazuje arkusz.
    const start = komponent.indexOf('data-testid="ogloszenia-kadry"');
    const pasek = komponent.slice(start, komponent.indexOf('</button>', start));
    expect(pasek).not.toContain('.map(');
    // Stała wysokość i cel dotyku 44 px.
    expect(komponent).toContain('min-h-[44px]');
    expect(komponent).toContain('touch-manipulation');
  });

  it('cały wiersz jest jednym przyciskiem — bez pigułki „Zarządzaj”', () => {
    expect(komponent).toContain('aria-label={pasek.ariaLabel}');
    expect(komponent).toContain('focus-visible:ring-2 focus-visible:ring-focus');
    expect(komponent).not.toContain('Zarządzaj');
    expect(komponent).toContain('+{pasek.reszta}');
    // Po prawej zostaje sama strzałka (`shrink-0`), a tytuł się ucina.
    expect(komponent).toContain(
      '<ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />',
    );
    expect(komponent).toContain('min-w-0 flex-1 truncate text-sm font-bold text-fg');
  });

  it('data ważności nie jest tym, co się ucina na 360 px', () => {
    expect(komponent).toContain('<span className="min-w-0 truncate">{pasek.druzyna}</span>');
    expect(komponent).toContain(
      '<span className="shrink-0 whitespace-nowrap">{pasek.waznosc}</span>',
    );
  });

  it('pasek stoi pod kartą „Dziś” — nad powitaniem nie ma go wcale', () => {
    // `page.tsx` buduje element raz i podaje go slotem do widoku.
    expect(pulpit).toContain('const pasekOgloszen = (');
    expect(pulpit).toMatch(/pasekOgloszen=\{pasekOgloszen\}/);
    // Element pojawia się w źródle dokładnie raz (definicja slotu) — nie ma go
    // już w JSX nad nagłówkiem ani między nagłówkiem a widokiem.
    expect(pulpit.match(/<OgloszeniaKadry/g)).toHaveLength(1);
    const jsx = pulpit.slice(pulpit.lastIndexOf('return ('));
    const naglowekIdx = jsx.indexOf('<header');
    const widokIdx = jsx.indexOf('{widokMobilny ? (');
    expect(naglowekIdx).toBeGreaterThan(-1);
    expect(jsx.slice(naglowekIdx, widokIdx)).not.toContain('OgloszeniaKadry');
    expect(jsx.slice(0, naglowekIdx)).not.toContain('OgloszeniaKadry');

    // Desktop: po karcie „Dziś”, przed panelem bocznym („Nadchodzące”).
    const kartaIdx = klient.indexOf('<KartaDzisiaj');
    const pasekIdx = klient.indexOf('{pasekOgloszen}');
    const panelIdx = klient.indexOf('<PanelBocznyDesktop');
    expect(kartaIdx).toBeGreaterThan(-1);
    expect(pasekIdx).toBeGreaterThan(kartaIdx);
    expect(panelIdx).toBeGreaterThan(pasekIdx);

    // Telefon: po sekcji „Dziś”, przed listą kolejnych dni.
    const dzisIdx = tydzienMobile.indexOf('aria-label="Dziś"');
    const pasekMobileIdx = tydzienMobile.indexOf('{pasekOgloszen}');
    const resztaIdx = tydzienMobile.indexOf('dniReszty.map');
    expect(dzisIdx).toBeGreaterThan(-1);
    expect(pasekMobileIdx).toBeGreaterThan(dzisIdx);
    expect(resztaIdx).toBeGreaterThan(pasekMobileIdx);
  });
});
