import { describe, expect, it } from 'vitest';

import {
  maskujNumer,
  tokenZaproszeniaZPath,
  zbudujKontaktZaproszenia,
} from './zaproszenia';

/**
 * Zaproszenie dla rodzica może opierać się na e-mailu, numerze telefonu albo
 * obu — ale nigdy na niczym. Testy pilnują trzech rzeczy: że pusty formularz
 * nie tworzy zaproszenia „donikąd”, że numer zawsze ląduje w bazie w jednym
 * formacie (CHECK `telefon ~ '^[0-9]{9,15}$'`) i że strona zaproszenia nie
 * pokaże pełnego numeru rodzica.
 */

describe('zbudujKontaktZaproszenia', () => {
  it('przyjmuje sam numer telefonu i normalizuje go do E.164 bez plusa', () => {
    const wynik = zbudujKontaktZaproszenia({ email: '', telefon: '+48 600-100-200' });
    expect(wynik.error).toBeUndefined();
    expect(wynik.kontakt).toEqual({ email: null, telefon: '48600100200' });
  });

  it('przyjmuje sam e-mail i zapisuje go małymi literami', () => {
    const wynik = zbudujKontaktZaproszenia({ email: '  Rodzic@Example.PL ', telefon: '' });
    expect(wynik.error).toBeUndefined();
    expect(wynik.kontakt).toEqual({ email: 'rodzic@example.pl', telefon: null });
  });

  it('przyjmuje oba pola naraz', () => {
    const wynik = zbudujKontaktZaproszenia({
      email: 'rodzic@example.pl',
      telefon: '600100200',
    });
    expect(wynik.kontakt).toEqual({ email: 'rodzic@example.pl', telefon: '48600100200' });
  });

  it('odrzuca pusty formularz — bez kontaktu nie ma do kogo zaadresować zaproszenia', () => {
    expect(zbudujKontaktZaproszenia({}).error).toBe(
      'Podaj adres e-mail albo numer telefonu rodzica.',
    );
    expect(zbudujKontaktZaproszenia({ email: '   ', telefon: null }).error).toBe(
      'Podaj adres e-mail albo numer telefonu rodzica.',
    );
  });

  it('odrzuca literówkę w adresie zamiast wysyłać zaproszenie w próżnię', () => {
    expect(zbudujKontaktZaproszenia({ email: 'rodzic@' }).error).toBe(
      'Podaj prawidłowy adres e-mail.',
    );
    expect(zbudujKontaktZaproszenia({ email: 'rodzic.pl' }).error).toBe(
      'Podaj prawidłowy adres e-mail.',
    );
  });

  it('odrzuca numer, z którego nie da się złożyć E.164', () => {
    expect(zbudujKontaktZaproszenia({ telefon: '12345' }).error).toBe(
      'Numer telefonu nie wygląda na prawidłowy.',
    );
  });

  it('nie wywala poprawnego e-maila przez zły numer — błąd ma pierwszeństwo', () => {
    const wynik = zbudujKontaktZaproszenia({ email: 'rodzic@example.pl', telefon: '12' });
    expect(wynik.kontakt).toBeUndefined();
    expect(wynik.error).toBe('Numer telefonu nie wygląda na prawidłowy.');
  });
});

describe('maskujNumer', () => {
  it('maskuje polski numer zostawiając prefiks i dwie ostatnie cyfry', () => {
    expect(maskujNumer('48600100200')).toBe('+48 600 ••• •00');
  });

  it('maskuje numer zagraniczny bez zgadywania długości', () => {
    expect(maskujNumer('4915112345678')).toBe('+49 151 ••• •78');
  });

  it('zwraca null, gdy nie ma z czego zbudować numeru', () => {
    expect(maskujNumer(null)).toBeNull();
    expect(maskujNumer('123')).toBeNull();
  });
});

/**
 * Rejestracja i logowanie muszą rozpoznać, że `next` prowadzi na zaproszenie —
 * od tego zależy, czy rodzic zobaczy „konto rodzica”, czy „konto trenera”.
 * Testy pilnują też, że funkcja nie rozpozna byle czego: fałszywe trafienie
 * znaczyłoby token w metadanych konta i copy nie dla tej roli.
 */
describe('tokenZaproszeniaZPath', () => {
  const token = '0123456789abcdef'.repeat(4); // 64 znaki, małe hex

  it('wyciąga token ze ścieżki zaproszenia', () => {
    expect(tokenZaproszeniaZPath(`/zaproszenia/${token}`)).toBe(token);
  });

  it('radzi sobie z pełnym URL-em i parametrami, które dokleja safeNext', () => {
    expect(tokenZaproszeniaZPath(`https://talentapp.pl/zaproszenia/${token}?utm=x`)).toBe(
      token,
    );
    expect(tokenZaproszeniaZPath(`/zaproszenia/${token}#start`)).toBe(token);
    expect(tokenZaproszeniaZPath(`  /zaproszenia/${token}  `)).toBe(token);
  });

  it('odrzuca wszystko, co nie jest zaproszeniem', () => {
    expect(tokenZaproszeniaZPath('/dashboard')).toBeNull();
    expect(tokenZaproszeniaZPath('/rodzic')).toBeNull();
    expect(tokenZaproszeniaZPath('/zaproszenia')).toBeNull();
  });

  it('odrzuca token o złej długości albo nie-hex', () => {
    expect(tokenZaproszeniaZPath('/zaproszenia/abc123')).toBeNull();
    expect(tokenZaproszeniaZPath(`/zaproszenia/${'z'.repeat(64)}`)).toBeNull();
    expect(tokenZaproszeniaZPath(`/zaproszenia/${token.toUpperCase()}`)).toBeNull();
  });

  it('zwraca null dla braku wartości', () => {
    expect(tokenZaproszeniaZPath(null)).toBeNull();
    expect(tokenZaproszeniaZPath(undefined)).toBeNull();
    expect(tokenZaproszeniaZPath('')).toBeNull();
  });
});
