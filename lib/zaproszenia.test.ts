import { describe, expect, it } from 'vitest';

import {
  maskujNumer,
  tematZaproszeniaKadry,
  tokenZaproszeniaZPath,
  zbudujKontaktZaproszenia,
  zbudujMailtoZaproszeniaKadry,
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

/**
 * Mail do kadry idzie przez `mailto:` z własnej skrzynki trenera, więc nie ma
 * szansy na ładny HTML — cała walka o to, żeby nie wpadł do spamu, rozgrywa
 * się w temacie i w kilku linijkach czystego tekstu.
 */
describe('zbudujMailtoZaproszeniaKadry', () => {
  const dane = {
    email: 'trener@example.com',
    druzyna: 'Orły',
    rola: 'trener',
    linkZaproszenia: 'https://www.talentapp.pl/zaproszenia/abc123',
    zapraszajacy: 'Adam Pilny',
  } as const;

  it('nigdy nie zostawia jednowyrazowego tematu — nazywa drużynę i markę', () => {
    expect(tematZaproszeniaKadry('Orły')).toBe('Zaproszenie do drużyny Orły – talent.');
    expect(zbudujMailtoZaproszeniaKadry(dane).temat).toBe(
      'Zaproszenie do drużyny Orły – talent.',
    );
    // Bez nazwy temat nadal jest zdaniem, a nie słowem „zaproszenie”.
    expect(tematZaproszeniaKadry('   ')).toBe('Zaproszenie do drużyny – talent.');
  });

  it('mówi kto, do jakiej drużyny i w jakiej roli zaprasza', () => {
    const { tekst } = zbudujMailtoZaproszeniaKadry(dane);

    expect(tekst.startsWith('Cześć! Tu Adam Pilny. Zapraszam Cię do drużyny Orły jako trenera.')).toBe(true);
    expect(zbudujMailtoZaproszeniaKadry({ ...dane, rola: 'admin' }).tekst).toContain(
      'jako kierownika',
    );
    // Bez imienia zdanie nadal się składa.
    expect(
      zbudujMailtoZaproszeniaKadry({ ...dane, zapraszajacy: null }).tekst.startsWith(
        'Cześć! Zapraszam Cię do drużyny Orły jako trenera.',
      ),
    ).toBe(true);
  });

  it('wydziela link własną linią i przypomina o Chrome/Safari oraz adresie', () => {
    const { tekst } = zbudujMailtoZaproszeniaKadry(dane);

    expect(tekst).toContain('\nLink zaproszenia (ważny 7 dni):\n');
    expect(tekst).toContain(`\n${dane.linkZaproszenia}\n`);
    expect(tekst).toContain('Otwórz link w Chrome (Android) albo Safari (iPhone).');
    expect(tekst).toContain('zaloguj się dokładnie na adres trener@example.com');
    expect(tekst).toContain('Link wygasa po 7 dniach.');
    // Jeden link, bez powtórzeń — kilka adresów to klasyczny sygnał spamu.
    expect(tekst.split(dane.linkZaproszenia)).toHaveLength(2);
  });

  it('buduje poprawny href mailto z zakodowanym tematem i treścią', () => {
    const { href, temat, tekst } = zbudujMailtoZaproszeniaKadry(dane);
    const [adres, query] = href.split('?');
    const params = new URLSearchParams(query);

    expect(adres).toBe('mailto:trener@example.com');
    expect(params.get('subject')).toBe(temat);
    expect(params.get('body')).toBe(tekst);
    // Encje nawiasów i myślnika nie mogą zostać w surowym adresie.
    expect(href).toContain('%E2%80%93');
    expect(href).not.toContain('undefined');
    expect(href).not.toContain('null');
  });

  it('nie wstawia znaków nowej linii do adresu odbiorcy', () => {
    const { href } = zbudujMailtoZaproszeniaKadry({
      ...dane,
      email: 'trener@example.com\r\nBcc: spam@example.com',
    });

    expect(href.startsWith('mailto:trener@example.comBcc:')).toBe(true);
    expect(href).not.toContain('\r');
    expect(href).not.toContain('\n');
  });

  it('pomija wzmiankę o ważności, gdy TTL jest zerowy', () => {
    const { tekst } = zbudujMailtoZaproszeniaKadry({ ...dane, dniWaznosci: 0 });

    expect(tekst).toContain('\nLink zaproszenia:\n');
    expect(tekst).not.toContain('ważny');
    expect(tekst).not.toContain('wygasa');
  });
});
