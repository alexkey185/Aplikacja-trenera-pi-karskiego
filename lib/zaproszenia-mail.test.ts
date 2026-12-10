import { describe, expect, it } from 'vitest';
import { mailZaproszenia, tematMailaZaproszenia } from './zaproszenia-mail';

/**
 * Sprawdzamy treść, którą zobaczy rodzic w skrzynce — a nie wysyłkę
 * (tę pokrywa `lib/email.test.ts`). Najważniejsze rzeczy: link zaproszenia
 * jest w tekście i w HTML, instrukcja instalacji pochodzi z
 * `lib/instalacja.ts`, a adres e-mail jest nazwany wprost, bo od niego zależy
 * przyjęcie zaproszenia.
 */

const dane = {
  email: 'rodzic@example.com',
  zawodnik: 'Jan Kowalski',
  druzyna: 'Orły',
  linkZaproszenia: 'https://www.talentapp.pl/zaproszenia/abc123',
  linkInstalacji: 'https://www.talentapp.pl/instalacja',
  dniWaznosci: 7,
} as const;

describe('tematMailaZaproszenia', () => {
  it('nazywa zawodnika, żeby rodzic wiedział, którego dziecka dotyczy mail', () => {
    expect(tematMailaZaproszenia('Jan Kowalski')).toBe('Zaproszenie do Talent — Jan Kowalski');
  });

  it('bez nazwiska zostaje sam temat ogólny', () => {
    expect(tematMailaZaproszenia('   ')).toBe('Zaproszenie do Talent');
    expect(tematMailaZaproszenia(null)).toBe('Zaproszenie do Talent');
  });
});

describe('mailZaproszenia', () => {
  it('składa treść z linkiem zaproszenia i krokami instalacji', () => {
    const { tekst } = mailZaproszenia(dane);

    expect(tekst).toContain(dane.linkZaproszenia);
    expect(tekst).toContain(`Instrukcja krok po kroku: ${dane.linkInstalacji}`);
    expect(tekst).toContain('Zawodnik: Jan Kowalski');
    expect(tekst).toContain('Dodaj ikonę na ekran główny');
  });

  it('zaczyna od drużyny — mail wie więcej niż wiadomość na WhatsApp', () => {
    const { tekst } = mailZaproszenia(dane);

    expect(tekst.startsWith('Cześć! Zaproszenie do Talent — drużyna Orły.')).toBe(true);
    // Bez drużyny zdanie musi się składać, a nie kończyć na „—”.
    expect(mailZaproszenia({ ...dane, druzyna: null }).tekst.startsWith('Cześć! Zaproszenie do Talent.')).toBe(true);
  });

  it('mówi wprost, że zaproszenie jest przypisane do adresu', () => {
    const { tekst } = mailZaproszenia(dane);

    expect(tekst).toContain('Zaproszenie jest przypisane do tego adresu (rodzic@example.com)');
    expect(tekst).toContain('link nie zostanie przyjęty');
  });

  it('podaje ważność linku i nie zostawia pustych wartości', () => {
    const { tekst } = mailZaproszenia(dane);

    expect(tekst).toContain('Link jest ważny 7 dni');
    expect(tekst).not.toContain('undefined');
    expect(tekst).not.toContain('null');
  });

  it('pomija zdanie o ważności, gdy nie znamy TTL', () => {
    const { tekst } = mailZaproszenia({ ...dane, dniWaznosci: undefined });

    expect(tekst).not.toContain('Link jest ważny');
  });

  it('HTML ma klikalny przycisk do zaproszenia i zachowane nowe linie', () => {
    const { html } = mailZaproszenia(dane);

    expect(html).toContain(`href="${dane.linkZaproszenia}"`);
    expect(html).toContain('Otwórz zaproszenie');
    expect(html).toContain('white-space:pre-wrap');
    expect(html).toContain('Jan Kowalski · Orły');
  });

  it('escapuje znaki z bazy — nazwisko nie może wstrzyknąć znaczników', () => {
    const { html, temat } = mailZaproszenia({
      ...dane,
      zawodnik: `O'Brien <script>alert(1)</script>`,
      druzyna: 'Orły & Sokoły',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('O&#39;Brien &lt;script&gt;');
    expect(html).toContain('Orły &amp; Sokoły');
    // Temat jest tekstem, nie HTML — apostrof zostaje apostrofem.
    expect(temat).toContain("O'Brien <script>");
  });

  it('przepuszcza link zaproszenia przez escaping, ale bez psucia adresu', () => {
    const { html } = mailZaproszenia({
      ...dane,
      linkZaproszenia: 'https://www.talentapp.pl/zaproszenia/abc?x=1&y=2',
    });

    expect(html).toContain('href="https://www.talentapp.pl/zaproszenia/abc?x=1&amp;y=2"');
  });
});
