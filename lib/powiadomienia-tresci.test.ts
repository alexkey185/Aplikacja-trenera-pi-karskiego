import { describe, expect, it } from 'vitest';
import {
  formatDzien,
  opisZakresu,
  tekstEmailDecyzji,
  tematEmailDecyzji,
  trescDecyzji,
  trescNowegoZgloszenia,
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

describe('trescDecyzji', () => {
  const baza = {
    zawodnik: 'Jan Barański',
    dataOd: '2026-12-12',
    dataDo: '2026-12-12',
  };

  it('akceptacja mówi wprost o zaakceptowaniu i podaje termin', () => {
    const tresc = trescDecyzji({ ...baza, status: 'zaakceptowane' });
    expect(tresc.title).toBe('Zaakceptowano nieobecność: Jan Barański');
    expect(tresc.body).toContain('12.12.2026');
  });

  it('odrzucenie ma inny tytuł niż akceptacja', () => {
    const tresc = trescDecyzji({ ...baza, status: 'odrzucone' });
    expect(tresc.title).toBe('Odrzucono zgłoszenie nieobecności: Jan Barański');
    expect(tresc.title).not.toBe(trescDecyzji({ ...baza, status: 'zaakceptowane' }).title);
  });
});

describe('e-mail o decyzji', () => {
  const decyzja = {
    zawodnik: 'Jan Barański',
    status: 'zaakceptowane' as const,
    dataOd: '2026-12-12',
    dataDo: '2026-12-14',
  };

  it('temat zawiera odmienioną formę i zakres dat', () => {
    expect(tematEmailDecyzji(decyzja)).toBe(
      'Nieobecność zaakceptowana — Jan Barański, 12.12.2026 – 14.12.2026',
    );
    expect(tematEmailDecyzji({ ...decyzja, status: 'odrzucone' })).toContain('odrzucona');
  });

  it('treść zawiera zawodnika, termin i powód', () => {
    const tekst = tekstEmailDecyzji(decyzja, 'Choroba');
    expect(tekst).toContain('Zawodnik: Jan Barański');
    expect(tekst).toContain('Termin: 12.12.2026 – 14.12.2026');
    expect(tekst).toContain('Powód: Choroba');
    expect(tekst).toContain('usprawiedliwiony');
  });
});

describe('trescNowegoZgloszenia', () => {
  it('trener widzi zawodnika, termin i powód', () => {
    const tresc = trescNowegoZgloszenia({
      zawodnik: 'Jan Barański',
      powod: 'Choroba',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
    });
    expect(tresc.title).toBe('Nowe zgłoszenie nieobecności: Jan Barański');
    expect(tresc.body).toBe('12.12.2026 · Choroba. Zdecyduj w pulpicie.');
  });
});
