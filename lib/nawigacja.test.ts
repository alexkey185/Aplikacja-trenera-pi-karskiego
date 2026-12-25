import { describe, expect, it } from 'vitest';
import { czyPozycjaAktywna } from './nawigacja';

describe('czyPozycjaAktywna', () => {
  it('podswietla pozycje na jej wlasnej trasie', () => {
    expect(czyPozycjaAktywna('/kadra', '/kadra')).toBe(true);
    expect(czyPozycjaAktywna('/dashboard', '/dashboard')).toBe(true);
    expect(czyPozycjaAktywna('/kalendarz', '/kadra')).toBe(false);
  });

  it('trzyma podswietlenie na podstronach trasy', () => {
    expect(czyPozycjaAktywna('/kadra/', '/kadra')).toBe(true);
  });

  it('karta zawodnika i formularze podswietlaja Kadre', () => {
    // Zgloszenie: po wejsciu w karte zawodnika gasly wszystkie piec ikon.
    expect(czyPozycjaAktywna('/zawodnicy/12', '/kadra')).toBe(true);
    expect(czyPozycjaAktywna('/zawodnicy/nowy', '/kadra')).toBe(true);
    expect(czyPozycjaAktywna('/zawodnicy/import', '/kadra')).toBe(true);
    expect(czyPozycjaAktywna('/zawodnicy/12/edytuj', '/kadra')).toBe(true);
  });

  it('alias nie lapie tras o wspolnym prefiksie tekstowym', () => {
    // `/zawodnicyimport` nie jest podstrona `/zawodnicy` — granica musi byc
    // po ukosnej, inaczej podswietlenie zapala sie na przypadkowym adresie.
    expect(czyPozycjaAktywna('/zawodnicyimport', '/kadra')).toBe(false);
    expect(czyPozycjaAktywna('/kadraxyz', '/kadra')).toBe(false);
  });

  it('bez sciezki nic nie jest aktywne', () => {
    expect(czyPozycjaAktywna(null, '/kadra')).toBe(false);
    expect(czyPozycjaAktywna('', '/kadra')).toBe(false);
  });

  it('alias dziala tylko dla swojej pozycji', () => {
    // Karta zawodnika nie moze zapalic Kalendarza ani Ustawien.
    expect(czyPozycjaAktywna('/zawodnicy/12', '/kalendarz')).toBe(false);
    expect(czyPozycjaAktywna('/zawodnicy/12', '/ustawienia')).toBe(false);
  });

  it('profil podswietla Ustawienia, a nie Kadre', () => {
    // `/profil` to ekran konta (link z paska bocznego) — nalezy do Ustawien.
    // Wczesniej na `/profil` gasly wszystkie pozycje nawigacji.
    expect(czyPozycjaAktywna('/profil', '/ustawienia')).toBe(true);
    expect(czyPozycjaAktywna('/profil/pomoc', '/ustawienia')).toBe(true);
    expect(czyPozycjaAktywna('/profil', '/kadra')).toBe(false);
  });

  it('w kazdym miejscu aplikacji swieci dokladnie jedna zakladka', () => {
    // Cztery linki kapsuly (`MOBILNE_POZYCJE`) i pozycje arkusza „Więcej”
    // (`WIECEJ_POZYCJE`) licza sie z tych samych `href`-ow. Razem osiem
    // zakladek (z Klubem, ktory kierownik ma w arkuszu) — na kazdej trasie
    // moze byc aktywna tylko jedna, inaczej pasek swieci dwoma pozycjami naraz.
    const zakladki = [
      '/dashboard',
      '/kadra',
      '/kalendarz',
      '/statystyki',
      '/sezon',
      '/druzyny',
      '/klub',
      '/ustawienia',
    ];
    const trasy = [
      '/dashboard',
      '/kadra',
      '/zawodnicy/12',
      '/kalendarz',
      '/statystyki',
      '/sezon',
      '/druzyny',
      '/druzyny/nowa',
      '/klub',
      '/ustawienia',
      '/profil',
      '/profil/pomoc',
    ];

    for (const trasa of trasy) {
      const aktywne = zakladki.filter((href) => czyPozycjaAktywna(trasa, href));
      expect(aktywne, `aktywne zakladki na ${trasa}`).toHaveLength(1);
    }
  });
});
