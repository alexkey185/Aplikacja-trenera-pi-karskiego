import { describe, expect, it } from 'vitest';
import {
  adresInstalacji,
  czyZainstalowana,
  krokiInstalacji,
  przegladarkaWbudowana,
  SCIEZKA_INSTALACJI,
  trescWiadomosciDlaRodzica,
  tytulInstalacji,
  wykryjPlatforme,
} from './instalacja';

/**
 * Moduł jest czysto funkcyjny (żadnego `window`), więc testujemy decyzje:
 * jaką platformę rozpoznajemy, czy ostrzegamy przed przeglądarką wbudowaną
 * i co dokładnie ląduje w wiadomości dla rodzica. Sam wygląd strony
 * `/instalacja` i karty `PWAInstallPrompt` sprawdza się ręcznie na telefonie.
 */

const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const UA_IPAD_STARSZY =
  'Mozilla/5.0 (iPad; CPU OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1';
const UA_IPAD_NOWY =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const UA_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

describe('wykryjPlatforme', () => {
  it('rozpoznaje iPhone i starszego iPada jako iOS', () => {
    expect(wykryjPlatforme(UA_IPHONE)).toBe('ios');
    expect(wykryjPlatforme(UA_IPAD_STARSZY)).toBe('ios');
  });

  it('nowego iPada odróżnia od Maca po punktach dotyku', () => {
    // iPadOS 13+ wysyła user agent Macintosha — bez dotyku to zwykły Mac.
    expect(wykryjPlatforme(UA_IPAD_NOWY, 5)).toBe('ios');
    expect(wykryjPlatforme(UA_IPAD_NOWY, 0)).toBe('desktop');
    expect(wykryjPlatforme(UA_MAC, 0)).toBe('desktop');
  });

  it('rozpoznaje Androida i desktop', () => {
    expect(wykryjPlatforme(UA_ANDROID)).toBe('android');
    expect(wykryjPlatforme(UA_WINDOWS)).toBe('desktop');
    expect(wykryjPlatforme('')).toBe('desktop');
  });
});

describe('przegladarkaWbudowana', () => {
  it('nazywa komunikator, w którym nie da się dodać ikony', () => {
    expect(przegladarkaWbudowana(`${UA_ANDROID} WhatsApp/2.24.12`)).toBe('WhatsApp');
    expect(przegladarkaWbudowana(`${UA_IPHONE} Instagram 320.0`)).toBe('Instagram');
    expect(przegladarkaWbudowana(`${UA_ANDROID} [FBAN/FB4A;FBAV/456.0]`)).toBe('Facebook');
    expect(przegladarkaWbudowana(`${UA_IPHONE} Messenger/456.0`)).toBe('Messenger');
  });

  it('zwykłej przeglądarki nie oznacza jako wbudowanej', () => {
    expect(przegladarkaWbudowana(UA_IPHONE)).toBeNull();
    expect(przegladarkaWbudowana(UA_ANDROID)).toBeNull();
    expect(przegladarkaWbudowana(UA_WINDOWS)).toBeNull();
  });
});

describe('czyZainstalowana', () => {
  it('wystarczy jeden sygnał standalone', () => {
    expect(czyZainstalowana(true, false)).toBe(true);
    expect(czyZainstalowana(false, true)).toBe(true);
    expect(czyZainstalowana(true, true)).toBe(true);
  });

  it('karta przeglądarki to jeszcze nie instalacja', () => {
    expect(czyZainstalowana(false, false)).toBe(false);
  });
});

describe('krokiInstalacji', () => {
  it('iPhone dostaje trzy kroki zaczynające się od „Udostępnij”', () => {
    const kroki = krokiInstalacji('ios');
    expect(kroki).toHaveLength(3);
    expect(kroki[0].ikona).toBe('udostepnij');
    expect(kroki.map((k) => `${k.tytul} ${k.opis}`).join(' ')).toContain(
      'Dodaj do ekranu początkowego',
    );
  });

  it('Android zaczyna od menu Chrome i kończy zaproszeniem do powiadomień', () => {
    const kroki = krokiInstalacji('android');
    expect(kroki[0].ikona).toBe('menu');
    expect(kroki.map((k) => k.tytul).join(' ')).toContain('Zainstaluj aplikację');
    expect(kroki.at(-1)?.opis).toContain('powiadomienia');
  });

  it('iOS kończy obietnicą powiadomień — od 2026-12-25 rodzic też je włącza', () => {
    // Wcześniej push był tylko dla kadry, więc instalacja na iPhone nie mogła
    // nic obiecywać rodzicowi. Teraz po dodaniu ikony może włączyć powiadomienia.
    const kroki = krokiInstalacji('ios');
    expect(kroki.at(-1)?.opis).toContain('powiadomienia');
    expect(kroki.at(-1)?.opis).toContain('ekranie głównym');
  });

  it('desktop ma krótszą instrukcję, a każdy krok ma tytuł i opis', () => {
    const kroki = krokiInstalacji('desktop');
    expect(kroki).toHaveLength(2);
    for (const krok of [...kroki, ...krokiInstalacji('ios'), ...krokiInstalacji('android')]) {
      expect(krok.tytul.length).toBeGreaterThan(0);
      expect(krok.opis.length).toBeGreaterThan(0);
    }
  });

  it('tytuł mówi wprost o urządzeniu', () => {
    expect(tytulInstalacji('ios')).toBe('Zainstaluj na iPhone');
    expect(tytulInstalacji('android')).toContain('Androidzie');
    expect(tytulInstalacji('desktop')).toContain('komputerze');
  });
});

describe('trescWiadomosciDlaRodzica', () => {
  const linkInstalacji = 'https://www.talentapp.pl/instalacja';

  it('z zaproszeniem prowadzi najpierw do zaproszenia, a instrukcję daje na końcu', () => {
    const tresc = trescWiadomosciDlaRodzica({
      linkInstalacji,
      linkZaproszenia: 'https://www.talentapp.pl/zaproszenia/abc',
      zawodnik: 'Jan Barański',
    });

    expect(tresc).toContain('https://www.talentapp.pl/zaproszenia/abc');
    expect(tresc).toContain('Jan Barański');
    expect(tresc).toContain(linkInstalacji);
  });

  it('wymienia oba systemy, bo trener nie wie, kto jaki telefon ma', () => {
    const tresc = trescWiadomosciDlaRodzica({ linkInstalacji });
    expect(tresc).toContain('iPhone');
    expect(tresc).toContain('Android');
    expect(tresc).toContain('Dodaj do ekranu początkowego');
  });

  it('bez zaproszenia pierwszym krokiem jest adres instrukcji', () => {
    const tresc = trescWiadomosciDlaRodzica({ linkInstalacji });
    expect(tresc).toContain(`1. Otwórz link: ${linkInstalacji}`);
    expect(tresc).not.toContain('zaproszenia:');
  });

  it('mówi rodzicowi, że po instalacji włączy powiadomienia w Ustawieniach', () => {
    const tresc = trescWiadomosciDlaRodzica({ linkInstalacji });

    expect(tresc).toContain('Ustawieniach → Powiadomienia');
    expect(tresc).toContain('przypomnienia');
  });

  it('ostrzega przed okienkiem WhatsAppa — tam ikony nie da się dodać', () => {
    expect(trescWiadomosciDlaRodzica({ linkInstalacji })).toContain('Otwórz w przeglądarce');
  });

  it('nie wkleja „undefined” ani „null”, gdy brakuje zawodnika', () => {
    const tresc = trescWiadomosciDlaRodzica({
      linkInstalacji,
      linkZaproszenia: null,
      zawodnik: null,
    });
    expect(tresc).not.toContain('undefined');
    expect(tresc).not.toContain('null');
    expect(tresc).not.toContain('Zawodnik:');
  });
});

describe('adresInstalacji', () => {
  it('doklei ścieżkę do originu i działa bez niego', () => {
    expect(adresInstalacji('https://www.talentapp.pl')).toBe(
      'https://www.talentapp.pl/instalacja',
    );
    expect(adresInstalacji()).toBe(SCIEZKA_INSTALACJI);
  });
});
