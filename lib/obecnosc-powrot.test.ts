import { describe, expect, it } from 'vitest';
import { DOMYSLNY_POWROT, linkObecnosci, powrotZObecnosci } from './obecnosc-powrot';

describe('powrót z ekranu „Obecność"', () => {
  it('wraca na pulpit, gdy przyszliśmy z pulpitu', () => {
    expect(powrotZObecnosci('pulpit')).toEqual({
      href: '/dashboard',
      etykieta: 'Wróć do pulpitu',
    });
  });

  it('wraca do kalendarza, gdy przyszliśmy z kalendarza', () => {
    expect(powrotZObecnosci('kalendarz')).toEqual({
      href: '/kalendarz',
      etykieta: 'Wróć do kalendarza',
    });
  });

  it('obsługuje też statystyki — tam też jest skrót „Uzupełnij”', () => {
    expect(powrotZObecnosci('statystyki').href).toBe('/statystyki');
  });

  it('bez parametru i z nieznaną wartością zostaje przy kalendarzu', () => {
    // Stare linki i ręcznie wpisany adres nie mogą wysadzić ekranu.
    for (const wartosc of [undefined, null, '', 'pulpit2', '/dashboard', 'https://example.com']) {
      expect(powrotZObecnosci(wartosc)).toEqual(powrotZObecnosci(DOMYSLNY_POWROT));
    }
  });

  it('parametr powtórzony w adresie (?powrot=a&powrot=b) bierze pierwszą wartość', () => {
    expect(powrotZObecnosci(['pulpit', 'kalendarz']).href).toBe('/dashboard');
    expect(powrotZObecnosci([]).href).toBe('/kalendarz');
  });

  it('buduje adres obecności bez parametru dla kalendarza i z parametrem dla reszty', () => {
    expect(linkObecnosci(42)).toBe('/kalendarz/42/obecnosc');
    expect(linkObecnosci(42, 'kalendarz')).toBe('/kalendarz/42/obecnosc');
    expect(linkObecnosci(42, 'pulpit')).toBe('/kalendarz/42/obecnosc?powrot=pulpit');
    expect(linkObecnosci(42, 'statystyki')).toBe('/kalendarz/42/obecnosc?powrot=statystyki');
  });

  it('każdy wygenerowany link prowadzi z powrotem tam, skąd powstał', () => {
    for (const skad of ['pulpit', 'kalendarz', 'statystyki'] as const) {
      const link = linkObecnosci(7, skad);
      const parametr = new URL(link, 'https://talentapp.pl').searchParams.get('powrot');
      expect(powrotZObecnosci(parametr)).toEqual(powrotZObecnosci(skad));
    }
  });
});
