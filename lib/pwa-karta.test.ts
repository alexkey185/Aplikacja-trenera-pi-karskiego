import { describe, expect, it } from 'vitest';

import {
  DNI_ODROCZENIA,
  KLASY_KARTY,
  KLASY_RZEDU_PRZYCISKOW,
  KLASY_ZAMKNIECIA,
  OPIS_KARTY,
  PROG_ODWIEDZIN,
  TYTUL_KARTY,
  czyPokazacKarteInstalacji,
  type WarunkiKarty,
} from './pwa-karta';

/**
 * Karta instalacji PWA jest pierwszym ekranem, który widzi rodzic po wejściu
 * z zaproszenia. Testy pilnują dwóch rzeczy, które łatwo zepsuć „kosmetyką”:
 * że karta nie prześwituje i że nie wraca po instalacji / „Nie teraz”.
 */

const warunki: WarunkiKarty = {
  zamontowany: true,
  ukryty: false,
  zainstalowano: false,
  produkcja: true,
  odwiedziny: 2,
  standalone: false,
  odrzucona: false,
  ios: false,
  maPrompt: true,
  wariant: 'trener',
};

describe('czyPokazacKarteInstalacji', () => {
  it('pokazuje kartę trenerowi i rodzicowi już od pierwszej wizyty', () => {
    expect(
      czyPokazacKarteInstalacji({ ...warunki, wariant: 'trener', odwiedziny: 1 }),
    ).toBe(true);
    expect(
      czyPokazacKarteInstalacji({ ...warunki, wariant: 'rodzic', odwiedziny: 1 }),
    ).toBe(true);
    // Próg to 1 wizyta — dopiero brak jakiejkolwiek wizyty blokuje kartę.
    expect(
      czyPokazacKarteInstalacji({ ...warunki, wariant: 'trener', odwiedziny: 0 }),
    ).toBe(false);
    expect(PROG_ODWIEDZIN).toEqual({ trener: 1, rodzic: 1 });
  });

  it('pokazuje kartę na iOS bez beforeinstallprompt', () => {
    expect(
      czyPokazacKarteInstalacji({ ...warunki, ios: true, maPrompt: false }),
    ).toBe(true);
    // Android bez przechwyconego zdarzenia nie ma czego wywołać.
    expect(
      czyPokazacKarteInstalacji({ ...warunki, ios: false, maPrompt: false }),
    ).toBe(false);
  });

  it('nie wraca po instalacji, w trybie standalone ani po „Nie teraz”', () => {
    expect(czyPokazacKarteInstalacji({ ...warunki, zainstalowano: true })).toBe(false);
    expect(czyPokazacKarteInstalacji({ ...warunki, standalone: true })).toBe(false);
    expect(czyPokazacKarteInstalacji({ ...warunki, ukryty: true })).toBe(false);
    expect(czyPokazacKarteInstalacji({ ...warunki, odrzucona: true })).toBe(false);
    expect(DNI_ODROCZENIA).toBe(30);
  });

  it('nie pokazuje się przed hydratacją ani poza produkcją', () => {
    expect(czyPokazacKarteInstalacji({ ...warunki, zamontowany: false })).toBe(false);
    expect(czyPokazacKarteInstalacji({ ...warunki, produkcja: false })).toBe(false);
  });
});

describe('układ karty instalacji', () => {
  it('jest nieprzezroczysty — bez ułamków szerokości i bez rozmycia tła', () => {
    expect(KLASY_KARTY).not.toMatch(/\/(?:80|90|95)\b/);
    expect(KLASY_KARTY).not.toContain('backdrop-blur');
  });

  it('na telefonie zajmuje pełną szerokość z czystym marginesem nad dolną nawigacją', () => {
    expect(KLASY_KARTY).toContain('inset-x-3');
    // 5rem (80 px) nad dolną krawędź + safe area, bo szklana kapsuła nawigacji
    // stoi na `bottom-[env(safe-area-inset-bottom)]` — karta nie może na nią
    // nachodzić ani na iPhonie, ani na Androidzie.
    expect(KLASY_KARTY).toContain('bottom-[calc(5rem_+_var(--safe-bottom))]');
    // Ponad FAB-em (`z-40`), żeby karta przykrywała go czysto, a nie stała obok.
    expect(KLASY_KARTY).toContain('z-[60]');
  });

  it('składa przyciski w kolumnę na 360 px i zostawia 44×44 px na „X”', () => {
    // Poniżej 380 px „Zainstaluj” i „Nie teraz” nie mieszczą się obok siebie
    // przy 150% tekstu — rząd przechodzi w kolumnę, od 380 px wraca `1fr auto`.
    expect(KLASY_RZEDU_PRZYCISKOW).toContain('grid-cols-1');
    expect(KLASY_RZEDU_PRZYCISKOW).toContain('min-[380px]:grid-cols-[1fr_auto]');
    // Apple HIG: 44×44 px także dla zamknięcia, nie 32 px.
    expect(KLASY_ZAMKNIECIA).toContain('h-11 w-11');
  });

  it('na desktopie wraca do prawego dolnego rogu z rozsądną szerokością', () => {
    expect(KLASY_KARTY).toContain('md:right-6');
    expect(KLASY_KARTY).toContain('md:bottom-6');
    expect(KLASY_KARTY).toContain('md:max-w-sm');
  });

  it('ma krótki, konkretny tekst zamiast ogólników', () => {
    expect(TYTUL_KARTY).toBe('Zainstaluj talent.');
    expect(OPIS_KARTY).toBe('Szybki dostęp z ekranu głównego, działa jak aplikacja.');
  });
});
