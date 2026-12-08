import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  formatDzien,
  opisZakresu,
  tagNieobecnosci,
  trescNowejNieobecnosci,
  urlObecnosci,
} from './powiadomienia-tresci';

describe('formatDzien', () => {
  it('zamienia ISO na polski format bez przesuwania stref', () => {
    expect(formatDzien('2026-12-12')).toBe('12.12.2026');
    expect(formatDzien('2026-01-05')).toBe('05.01.2026');
  });

  it('zwraca wejście bez zmian, gdy nie jest datą ISO', () => {
    expect(formatDzien('jutro')).toBe('jutro');
    expect(formatDzien('')).toBe('');
  });
});

describe('opisZakresu', () => {
  it('dla jednego dnia pokazuje jedną datę', () => {
    expect(opisZakresu('2026-12-12')).toBe('12.12.2026');
    expect(opisZakresu('2026-12-12', '2026-12-12')).toBe('12.12.2026');
  });

  it('dla zakresu pokazuje oba końce', () => {
    expect(opisZakresu('2026-12-12', '2026-12-15')).toBe('12.12.2026 – 15.12.2026');
  });
});

describe('trescNowejNieobecnosci', () => {
  it('trener widzi zawodnika, termin i powód', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Jan Barański',
      powod: 'Choroba',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
    });
    expect(tresc.title).toBe('Zgłoszona nieobecność: Jan Barański');
    expect(tresc.body).toBe(
      '12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.',
    );
  });

  it('nie obiecuje już decyzji trenera', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Ala Nowak',
      powod: 'Wyjazd',
      dataOd: '2026-12-12',
      dataDo: '2026-12-13',
    });
    expect(tresc.body).not.toMatch(/zdecyduj|akcept/i);
    expect(tresc.body).toContain('12.12.2026 – 13.12.2026');
  });
});

describe('tagNieobecnosci', () => {
  it('rozróżnia zawodników i dni — dwa zgłoszenia nie zastępują się nawzajem', () => {
    expect(tagNieobecnosci(7, '2026-12-12')).not.toBe(tagNieobecnosci(8, '2026-12-12'));
    expect(tagNieobecnosci(7, '2026-12-12')).not.toBe(tagNieobecnosci(7, '2026-12-15'));
  });

  it('dla tego samego dziecka i dnia jest stały (korekta zastępuje poprzedni alert)', () => {
    expect(tagNieobecnosci(7, '2026-12-12')).toBe(tagNieobecnosci(7, '2026-12-12'));
    expect(tagNieobecnosci(7, '2026-12-12')).toBe('nieobecnosc-7-2026-12-12');
  });

  it('nie zawiera spacji — tag trafia do payloadu push bez zmian', () => {
    expect(tagNieobecnosci('12', '2026-01-05')).not.toMatch(/\s/);
  });
});

describe('urlObecnosci', () => {
  it('prowadzi na listę obecności konkretnego wydarzenia', () => {
    expect(urlObecnosci(42)).toBe('/kalendarz/42/obecnosc');
    expect(urlObecnosci('42')).toBe('/kalendarz/42/obecnosc');
  });

  it('nie prowadzi na pulpit — trener ma od razu odhaczyć nieobecnego', () => {
    expect(urlObecnosci(7)).not.toBe('/dashboard');
    expect(urlObecnosci(7)).not.toBe('/');
  });

  it('cel istnieje w routingu — inaczej klik w powiadomienie da 404', () => {
    const strona = join(
      process.cwd(),
      'app',
      '(app)',
      'kalendarz',
      '[id]',
      'obecnosc',
      'page.tsx',
    );
    expect(existsSync(strona)).toBe(true);
  });
});
