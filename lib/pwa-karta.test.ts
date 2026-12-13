import { describe, expect, it } from 'vitest';

import {
  DNI_ODROCZENIA,
  KLASY_KARTY,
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
  it('pokazuje kartę trenerowi od drugiej wizyty, a rodzicowi już od pierwszej', () => {
    expect(czyPokazacKarteInstalacji({ ...warunki, odwiedziny: 1 })).toBe(false);
    expect(czyPokazacKarteInstalacji({ ...warunki, odwiedziny: 2 })).toBe(true);
    expect(
      czyPokazacKarteInstalacji({ ...warunki, wariant: 'rodzic', odwiedziny: 1 }),
    ).toBe(true);
    expect(PROG_ODWIEDZIN).toEqual({ trener: 2, rodzic: 1 });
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
    expect(KLASY_KARTY).toContain('bottom-[calc(5.5rem+env(safe-area-inset-bottom))]');
    // Ponad FAB-em (`z-40`), żeby karta przykrywała go czysto, a nie stała obok.
    expect(KLASY_KARTY).toContain('z-[60]');
  });

  it('na desktopie wraca do prawego dolnego rogu z rozsądną szerokością', () => {
    expect(KLASY_KARTY).toContain('sm:right-6');
    expect(KLASY_KARTY).toContain('sm:bottom-6');
    expect(KLASY_KARTY).toContain('sm:max-w-sm');
  });

  it('ma krótki, konkretny tekst zamiast ogólników', () => {
    expect(TYTUL_KARTY).toBe('Zainstaluj talent.');
    expect(OPIS_KARTY).toBe('Szybki dostęp z ekranu głównego, działa jak aplikacja.');
  });
});
