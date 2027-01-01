import { describe, expect, it } from 'vitest';

import {
  formatujNumer,
  linkWhatsApp,
  linkWhatsAppDlaRodzica,
  linkWhatsAppUdostepnij,
  normalizujNumer,
  numerRodzica,
  podpowiedzWhatsApp,
} from './whatsapp';

/**
 * Numer → link `wa.me`. Testy pilnują dwóch rzeczy: że nie zrobimy linku
 * z numeru bez kierunkowego (wiadomość poleciałaby donikąd) i że treść
 * jest poprawnie zakodowana, bo inaczej WhatsApp pokazuje „%20” zamiast
 * spacji albo gubi polskie znaki.
 */

describe('normalizujNumer', () => {
  it('zostawia numer już w formacie międzynarodowym', () => {
    expect(normalizujNumer('48600100200')).toBe('48600100200');
  });

  it('dopisuje polski kierunkowy do 9 cyfr', () => {
    expect(normalizujNumer('600100200')).toBe('48600100200');
  });

  it('czyści spacje, myślniki i nawiasy', () => {
    expect(normalizujNumer('+48 600-100-200')).toBe('48600100200');
    expect(normalizujNumer('(22) 123 45 67')).toBe('48221234567');
  });

  it('składa numer z zerem wiodącym i prefiksem 00', () => {
    expect(normalizujNumer('0600100200')).toBe('48600100200');
    expect(normalizujNumer('0048600100200')).toBe('48600100200');
  });

  it('nie rusza numerów zagranicznych', () => {
    expect(normalizujNumer('+49 151 12345678')).toBe('4915112345678');
  });

  it('zwraca null dla pustych i zbyt krótkich danych', () => {
    expect(normalizujNumer(null)).toBeNull();
    expect(normalizujNumer(undefined)).toBeNull();
    expect(normalizujNumer('')).toBeNull();
    expect(normalizujNumer('   ')).toBeNull();
    expect(normalizujNumer('12345')).toBeNull();
    expect(normalizujNumer('060010020')).toBeNull();
    expect(normalizujNumer('brak numeru')).toBeNull();
    expect(normalizujNumer('rodzic@example.com')).toBeNull();
  });

  it('odrzuca numer dłuższy niż standard E.164', () => {
    expect(normalizujNumer('1234567890123456')).toBeNull();
  });
});

describe('formatujNumer', () => {
  it('grupuje polski numer do czytania', () => {
    expect(formatujNumer('48600100200')).toBe('+48 600 100 200');
  });

  it('obcy numer pokazuje z samym plusem', () => {
    expect(formatujNumer('4915112345678')).toBe('+4915112345678');
  });

  it('bez numeru nie ma czego pokazywać', () => {
    expect(formatujNumer(null)).toBeNull();
  });
});

describe('linkWhatsApp', () => {
  it('buduje link wa.me z numerem i treścią', () => {
    const link = linkWhatsApp('600 100 200', 'Cześć!');
    expect(link).toBe('https://wa.me/48600100200?text=Cze%C5%9B%C4%87!');
  });

  it('koduje nowe linie i spacje', () => {
    const link = linkWhatsApp('+48 600 100 200', 'linia 1\nlinia 2');
    expect(link).toContain('%0A');
    expect(link).not.toContain('\n');
    expect(link).toContain('linia%201');
  });

  it('bez poprawnego numeru nie tworzy linku', () => {
    expect(linkWhatsApp(null, 'Cześć!')).toBeNull();
    expect(linkWhatsApp('123', 'Cześć!')).toBeNull();
  });

  it('bez treści nie tworzy linku', () => {
    expect(linkWhatsApp('600100200', '   ')).toBeNull();
  });
});

describe('numerRodzica', () => {
  it('bierze pierwsze źródło, z którego da się złożyć numer', () => {
    expect(numerRodzica(null, 'brak', '600 100 200')).toBe('48600100200');
  });

  it('pierwszeństwo ma numer z karty zawodnika', () => {
    expect(numerRodzica('600 100 200', '601 200 300')).toBe('48600100200');
  });

  it('bez żadnego numeru zwraca null', () => {
    expect(numerRodzica(null, undefined, '')).toBeNull();
  });
});

describe('linkWhatsAppDlaRodzica', () => {
  const linkInstalacji = 'https://talent.example/instalacja';

  it('zawiera link zaproszenia, adres instrukcji i zawodnika', () => {
    const link = linkWhatsAppDlaRodzica({
      numer: '600 100 200',
      linkInstalacji,
      linkZaproszenia: 'https://talent.example/zaproszenia/abc',
      zawodnik: 'Jan Kowalski',
    });

    expect(link).toBeTruthy();
    const tresc = decodeURIComponent(link!.split('?text=')[1]);
    expect(tresc).toContain('https://talent.example/zaproszenia/abc');
    expect(tresc).toContain(linkInstalacji);
    expect(tresc).toContain('Jan Kowalski');
    expect(tresc).not.toContain('undefined');
    expect(tresc).not.toContain('null');
  });

  it('bez zaproszenia wysyła samą instrukcję (przypomnienie)', () => {
    const link = linkWhatsAppDlaRodzica({ numer: '600100200', linkInstalacji });
    const tresc = decodeURIComponent(link!.split('?text=')[1]);
    expect(tresc).toContain(linkInstalacji);
    expect(tresc).toContain('ekran główny');
  });

  it('bez numeru zwraca null, żeby UI pokazało podpowiedź', () => {
    expect(linkWhatsAppDlaRodzica({ numer: null, linkInstalacji })).toBeNull();
  });
});

/**
 * Podpowiedź pod przyciskiem. Trener musi wiedzieć, czy wiadomość przygotuje
 * się w aplikacji na telefonie, czy skończy na ekranie logowania WhatsApp Web —
 * to jedyne miejsce, w którym mówimy o tym wprost.
 */
describe('podpowiedzWhatsApp', () => {
  it('na telefonie obiecuje gotową wiadomość i jedno tapnięcie', () => {
    for (const platforma of ['ios', 'android'] as const) {
      const tekst = podpowiedzWhatsApp(platforma);
      expect(tekst).toContain('WhatsApp z gotową wiadomością');
      expect(tekst).toContain('„Wyślij”');
      expect(tekst).not.toContain('WhatsApp Web');
    }
  });

  it('na komputerze ostrzega o WhatsApp Web i podaje drogę przez telefon', () => {
    const tekst = podpowiedzWhatsApp('desktop');
    expect(tekst).toContain('WhatsApp Web');
    expect(tekst).toContain('telefonie');
    expect(tekst).not.toContain('undefined');
  });

  it('przed hydratacją (null) nie kłamie o urządzeniu', () => {
    const tekst = podpowiedzWhatsApp(null);
    expect(tekst).toContain('„Wyślij”');
    expect(tekst).not.toContain('WhatsApp Web');
  });
});

/**
 * Udostępnianie planu tygodnia na grupę rodziców: grupy nie da się zaadresować
 * numerem, więc link leci bez numeru (`wa.me/?text=`), a treść musi być
 * zakodowana tak samo jak w `linkWhatsApp`.
 */
describe('linkWhatsAppUdostepnij', () => {
  it('bez numeru otwiera listę czatów z zakodowaną treścią', () => {
    expect(linkWhatsAppUdostepnij('Plan tygodnia 8–14 grudnia')).toBe(
      'https://wa.me/?text=Plan%20tygodnia%208%E2%80%9314%20grudnia',
    );
    expect(linkWhatsAppUdostepnij('Linia 1\nLinia 2')).toContain('Linia%201%0ALinia%202');
  });

  it('pusta treść nie tworzy linku', () => {
    expect(linkWhatsAppUdostepnij('')).toBeNull();
    expect(linkWhatsAppUdostepnij('   \n  ')).toBeNull();
  });
});
