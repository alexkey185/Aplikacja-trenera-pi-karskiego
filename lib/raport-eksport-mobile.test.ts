import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy eksportu raportów na telefonie.
 *
 * Telefon nie ma eksportu CSV (plik i tak otwiera się w arkuszu): zostaje
 * podgląd `PDF (A4)` z paskiem „Zapisz / Drukuj PDF” + „Udostępnij
 * podsumowanie”. Desktop (`>= md`) musi dostać komplet akcji bez zmian.
 * Testy czytają źródła, bo te reguły żyją w klasach responsywnych i w
 * kolejności przycisków — zwykły test funkcji ich nie złapie.
 */

const czytaj = (...czesci: string[]) => readFileSync(join(process.cwd(), ...czesci), 'utf8');

/** Cały blok `<div … data-testid="…">…</div>` — bez komentarzy obok. */
function blokDivZOznacznikiem(zrodlo: string, znacznik: string): string {
  const trafienie = zrodlo.indexOf(znacznik);
  if (trafienie < 0) throw new Error(`Nie znaleziono znacznika: ${znacznik}`);
  const otwarcie = zrodlo.lastIndexOf('<div', trafienie);
  const zamkniecie = zrodlo.indexOf('\n      </div>', trafienie);
  if (otwarcie < 0 || zamkniecie < 0) throw new Error(`Nie domknięto bloku: ${znacznik}`);
  return zrodlo.slice(otwarcie, zamkniecie);
}

describe('/statystyki — pasek akcji na telefonie', () => {
  const zrodlo = czytaj('app', '(app)', 'statystyki', 'StatystykiClient.tsx');
  const mobilny = blokDivZOznacznikiem(zrodlo, 'data-testid="statystyki-akcje-mobile"');

  it('ma dwa równe przyciski (PDF (A4) i Porównaj) w siatce 2 kolumn', () => {
    expect(mobilny).toContain('grid grid-cols-2 gap-2 md:hidden');
    expect(mobilny).toContain('PDF (A4)');
    expect(mobilny).toContain('Porównaj');
    expect(mobilny).not.toContain('grid-cols-3');
  });

  it('nie zawiera eksportu CSV ani wywołania eksportujCsv', () => {
    expect(mobilny).not.toContain('Eksport CSV');
    expect(mobilny).not.toContain('eksportujCsv');
    expect(mobilny).not.toMatch(/>\s*CSV\s*</);
  });

  it('trzyma cele dotyku 44 px i blokadę zoomu przy szybkim klikaniu', () => {
    expect(mobilny.match(/min-h-\[44px\]/g)?.length).toBe(2);
    expect(mobilny.match(/whitespace-nowrap/g)?.length).toBe(2);
    expect(mobilny.match(/touch-manipulation/g)?.length).toBe(2);
  });

  it('na desktopie zostaje pełny zestaw akcji z eksportem CSV', () => {
    expect(zrodlo).toContain('hidden shrink-0 items-center gap-2 md:flex');
    expect(zrodlo).toContain('Porównaj kwartały');
    expect(zrodlo).toContain('Podgląd PDF (A4)');
    // Eksport CSV istnieje w pliku dokładnie raz — tylko w nagłówku desktopu.
    expect(zrodlo.match(/aria-label="Eksport CSV"/g)?.length).toBe(1);
  });
});

describe('/klub — raporty: CSV tylko od `md`', () => {
  const zrodlo = czytaj('app', '(app)', 'klub', 'RaportyKlubu.tsx');

  it('link „Eksport CSV” jest ukryty na telefonie', () => {
    const start = zrodlo.indexOf('href={csvUrl}');
    const link = zrodlo.slice(start, zrodlo.indexOf('</a>', start));
    expect(link).toContain('className="hidden');
    expect(link).toContain('md:inline-flex');
  });

  it('podgląd/wydruk PDF (A4) zostaje widoczny na każdej szerokości', () => {
    const start = zrodlo.indexOf('href={drukUrl}');
    const link = zrodlo.slice(start, zrodlo.indexOf('</a>', start));
    expect(link).toContain('inline-flex');
    // `aria-hidden` na ikonie jest w porządku — chodzi o klasę `hidden`.
    expect(link).not.toMatch(/className="hidden/);
    expect(link).not.toContain('md:inline-flex');
    expect(link).toContain('PDF (A4)');
  });

  it('na telefonie mówi, gdzie podział się CSV', () => {
    expect(zrodlo).toContain('md:hidden');
    expect(zrodlo).toMatch(/Eksport CSV jest dostępny na komputerze/);
  });
});

describe('pasek akcji podglądu PDF (ekran, nie wydruk)', () => {
  const widoki = [
    ['statystyki', czytaj('app', 'statystyki', 'druk', 'page.tsx')],
    ['klub', czytaj('app', 'klub', 'raport-druk', 'page.tsx')],
  ] as const;

  for (const [nazwa, zrodlo] of widoki) {
    it(`${nazwa}: pasek ma „Wróć”, druk i udostępnianie, i znika w druku`, () => {
      const start = zrodlo.indexOf('druk-ukryj');
      const pasek = zrodlo.slice(start, start + 2200);
      expect(pasek).toContain('Wróć');
      expect(pasek).toContain('<DrukujPrzycisk />');
      expect(pasek).toContain('<UdostepnijPodsumowanie');
      expect(pasek).toContain('min-h-[44px]');
      expect(pasek).toContain('touch-manipulation');
    });

    it(`${nazwa}: strona nie rozpycha się w poziomie`, () => {
      expect(zrodlo).toContain('overflow-x-clip');
    });
  }

  it('arkusz statystyk przewija tylko tabelę, nie całą stronę', () => {
    const dokument = czytaj('app', 'statystyki', 'druk', 'DokumentPdf.tsx');
    expect(dokument).toContain('overflow-x-auto print:overflow-visible');
  });

  it('tabela raportu klubu też ma własny scroll, który znika w druku', () => {
    const klub = czytaj('app', 'klub', 'raport-druk', 'page.tsx');
    expect(klub).toContain('overflow-x-auto print:overflow-visible');
  });

  it('oba przyciski druku mówią „Zapisz / Drukuj PDF”', () => {
    expect(czytaj('app', 'statystyki', 'druk', 'DrukujPrzycisk.tsx')).toContain(
      'Zapisz / Drukuj PDF',
    );
    expect(czytaj('app', 'klub', 'raport-druk', 'DrukujPrzycisk.tsx')).toContain(
      'Zapisz / Drukuj PDF (A4)',
    );
  });
});

describe('„Udostępnij podsumowanie” — udostępnianie i fallback', () => {
  const zrodlo = czytaj('components', 'UdostepnijPodsumowanie.tsx');

  it('woła navigator.share z tytułem i tekstem', () => {
    expect(zrodlo).toContain('navigator.share({ title: tytul, text: tekst })');
  });

  it('anulowanie systemowego okna kończy się cicho', () => {
    expect(zrodlo).toContain("err.name === 'AbortError'");
    const start = zrodlo.indexOf("err.name === 'AbortError'");
    expect(zrodlo.slice(start, start + 120)).toContain('return;');
  });

  it('bez navigator.share kopiuje tekst do schowka i potwierdza to toastem', () => {
    expect(zrodlo).toContain('navigator.clipboard.writeText(tekst)');
    expect(zrodlo).toContain("toast.success('Skopiowano podsumowanie')");
    expect(zrodlo).toContain('2500');
  });

  it('nie instaluje bibliotek do binarnych PDF-ów i nie blokuje CSV na serwerze', () => {
    const pakiet = czytaj('package.json').toLowerCase();
    for (const biblioteka of ['jspdf', 'pdfmake', 'html2canvas', '@react-pdf/renderer']) {
      expect(pakiet).not.toContain(biblioteka);
    }
    const api = czytaj('app', 'api', 'klub', 'raport', 'route.ts');
    expect(api.toLowerCase()).not.toContain('user-agent');
  });
});
