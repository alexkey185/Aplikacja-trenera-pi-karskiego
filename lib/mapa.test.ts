import { describe, expect, it } from 'vitest';
import { linkDoMapy } from './mapa';

/**
 * Link do Map Google jest jedynym miejscem, w którym `miejsce` z bazy
 * (tekst od trenera) trafia do URL-a. Test pilnuje, że puste pole nie
 * produkuje linku, a znaki specjalne są zakodowane — inaczej `&` w adresie
 * rozbiłby zapytanie na dodatkowe parametry.
 */

describe('linkDoMapy', () => {
  it('bez miejsca nie ma linku', () => {
    expect(linkDoMapy(null)).toBeNull();
    expect(linkDoMapy(undefined)).toBeNull();
    expect(linkDoMapy('')).toBeNull();
    expect(linkDoMapy('   ')).toBeNull();
    expect(linkDoMapy('\n\t')).toBeNull();
  });

  it('koduje adres z polskimi znakami i przecinkiem', () => {
    expect(linkDoMapy('Orlik, ul. Łąkowa 3, Łódź')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Orlik%2C%20ul.%20%C5%81%C4%85kowa%203%2C%20%C5%81%C3%B3d%C5%BA',
    );
  });

  it('spacje i nowe linie z formularza zwija do jednej', () => {
    expect(linkDoMapy('  Hala   Społem \n Gdańsk ')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Hala%20Spo%C5%82em%20Gda%C5%84sk',
    );
  });

  it('znak zapytania i ampersand nie rozbijają parametrów', () => {
    const link = linkDoMapy('Boisko A&B?sektor=2');

    expect(link).not.toBeNull();
    expect(link).toBe(
      'https://www.google.com/maps/search/?api=1&query=Boisko%20A%26B%3Fsektor%3D2',
    );
    // Dokładnie jeden parametr `query` — reszta jest w jego wartości.
    expect(new URL(link!).searchParams.getAll('query')).toHaveLength(1);
  });
});
