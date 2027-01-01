import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEKLARACJA_NOTATKA_MAX, deklaracjaNotatkaSchema } from './schemas';

const czytaj = (...czesci: string[]) => readFileSync(join(process.cwd(), ...czesci), 'utf8');

describe('dopiska rodzica przy deklaracji (notatka)', () => {
  it('schema przyjmuje 0–100 znaków, puste → null', () => {
    expect(deklaracjaNotatkaSchema.safeParse({ notatka: '' }).data?.notatka).toBeNull();
    expect(deklaracjaNotatkaSchema.safeParse({ notatka: '   ' }).data?.notatka).toBeNull();
    expect(deklaracjaNotatkaSchema.safeParse({ notatka: 'Odbierze dziadek' }).data?.notatka).toBe(
      'Odbierze dziadek',
    );
    expect(
      deklaracjaNotatkaSchema.safeParse({ notatka: 'a'.repeat(DEKLARACJA_NOTATKA_MAX) }).success,
    ).toBe(true);
  });

  it('schema odrzuca dopiskę dłuższą niż 100 znaków', () => {
    const wynik = deklaracjaNotatkaSchema.safeParse({
      notatka: 'a'.repeat(DEKLARACJA_NOTATKA_MAX + 1),
    });
    expect(wynik.success).toBe(false);
  });

  it('akcja zapisuje notatkę i nie kasuje jej przy samym tapnięciu statusu', () => {
    const akcje = czytaj('app', '(rodzic)', 'rodzic', 'actions.ts');
    expect(akcje).toContain('deklaracjaNotatkaSchema');
    expect(akcje).toContain('notatka,');
    // Brak pola `notatka` w formularzu = zostaje dotychczasowa treść.
    expect(akcje).toContain('formData.has(\'notatka\')');
    expect(akcje).toContain('istniejaca?.notatka');
  });

  it('szybka obecność ma dwa tagi 1-klik i zwijaną dopiskę (max 100 znaków)', () => {
    const szybka = czytaj('app', '(rodzic)', 'rodzic', 'ObecnoscSzybka.tsx');
    expect(szybka).toContain("'Spóźni się'");
    expect(szybka).toContain("'Wcześniejsze wyjście'");
    expect(szybka).toContain('+ Dopiska dla trenera');
    expect(szybka).toContain('maxLength={DEKLARACJA_NOTATKA_MAX}');
    expect(szybka).toContain('min-h-[36px]');
  });
});

describe('szybki kontakt trener / kierownik', () => {
  const kontakt = czytaj('lib', 'trener-kontakt.ts');

  it('numer telefonu wychodzi tylko przy zgodzie pokazuj_telefon_rodzicow', () => {
    expect(kontakt).toContain('pokazuj_telefon_rodzicow === true');
    expect(kontakt).toContain('telefon_kontaktowy');
    // Zgoda jest domyślnie wyłączona — brak zgody = brak numeru.
    expect(kontakt).toMatch(/zgoda\s*&&/);
  });

  it('karta dziecka pokazuje akcje Zadzwoń / SMS / WhatsApp i spada na e-mail', () => {
    const karta = czytaj('app', '(rodzic)', 'rodzic', 'dziecko', '[id]', 'page.tsx');
    expect(karta).toContain('getKontaktKadry');
    expect(karta).toContain('Zadzwoń');
    expect(karta).toContain('SMS');
    expect(karta).toContain('WhatsApp');
    expect(karta).toContain('mailto:${kontaktTrenera}');
    expect(karta).toContain('Trener — sprawy bieżące');
    expect(karta).toContain('Kierownik — formalności');
  });

  it('ustawienia kadry mają pole telefonu i domyślnie wyłączoną zgodę', () => {
    const formularz = czytaj('components', 'KontaktRodzicomForm.tsx');
    expect(formularz).toContain('type="tel"');
    expect(formularz).toContain('Pokazuj mój numer rodzicom');
    expect(formularz).toContain('name="pokazuj_telefon_rodzicow"');
    const akcja = czytaj('lib', 'kontakt-akcje.ts');
    expect(akcja).toContain('pokazuj_telefon_rodzicow: pokazuj && Boolean(telefon)');
  });
});

describe('push z presetu „1-klik na boisku”', () => {
  it('akcja dopisuje preset do notatki i wysyła push z tagiem zmiany planu', () => {
    const akcje = czytaj('app', '(app)', 'kalendarz', 'actions.ts');
    expect(akcje).toContain('export async function ustawPresetWydarzenia');
    expect(akcje).toContain('trescInformacjiDlaRodzicow');
    expect(akcje).toContain('tag: tagZmianyPlanu(id)');
    // Same dopiski mieszkają w `lib/presety-informacji.ts`: plik `'use server'`
    // nie może eksportować obiektu (błąd `invalid-use-server-value`).
    const presety = czytaj('lib', 'presety-informacji.ts');
    expect(akcje).toContain("from '@/lib/presety-informacji'");
    expect(presety).toContain("hala: 'Zajęcia na hali (halówki)");
    expect(presety).toContain("zbior: 'Zbiórka 15 minut wcześniej.'");
  });
});
