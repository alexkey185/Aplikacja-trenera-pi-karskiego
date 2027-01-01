import { describe, expect, it } from 'vitest';

import {
  STOPKA_PODSUMOWANIA,
  zbudujPodsumowanieRaportu,
  zbudujPodsumowanieTabeli,
  type WpisPodsumowania,
} from './raport-udostepnij';

const OKRES = 'IV kwartał 2026 (01.10.2026–31.12.2026)';

const TOP3: WpisPodsumowania[] = [
  { miejsce: 1, imie: 'Jan', nazwisko: 'Kowalski', obecnosci: 14, wpisy: 14, procent: 100 },
  { miejsce: 2, imie: 'Anna', nazwisko: 'Nowak', obecnosci: 13, wpisy: 14, procent: 93 },
  { miejsce: 3, imie: 'Piotr', nazwisko: 'Zieliński', obecnosci: 12, wpisy: 14, procent: 86 },
];

describe('zbudujPodsumowanieRaportu — Trener (1 drużyna)', () => {
  const tekst = zbudujPodsumowanieRaportu({
    rodzaj: 'druzyna',
    nazwa: 'KS Wielopole 2014',
    okres: OKRES,
    typZajec: 'Treningi',
    odbytych: 14,
    procent: 82,
    brakiWpisow: 1,
    ponizej70: 2,
    wyroznieni: TOP3,
  });

  it('ma nagłówek z nazwą drużyny i tytułem raportu', () => {
    expect(tekst.split('\n')[0]).toBe('KS Wielopole 2014 — Raport obecności');
  });

  it('podaje okres i typ zajęć w jednej linii', () => {
    expect(tekst).toContain(`Okres: ${OKRES} · Treningi`);
  });

  it('wypisuje cztery wskaźniki z odmienionym „2 osoby”', () => {
    expect(tekst).toContain('Odbyte zajęcia: 14');
    expect(tekst).toContain('Średnia frekwencja: 82%');
    expect(tekst).toContain('Braki wpisów: 1');
    expect(tekst).toContain('Poniżej 70%: 2 osoby');
  });

  it('wymienia TOP 3 w formacie „Imię Nazwisko — X/Y (Z%)”', () => {
    expect(tekst).toContain('TOP 3:');
    expect(tekst).toContain('1. Jan Kowalski — 14/14 (100%)');
    expect(tekst).toContain('2. Anna Nowak — 13/14 (93%)');
    expect(tekst).toContain('3. Piotr Zieliński — 12/14 (86%)');
  });

  it('kończy się dyskretną stopką', () => {
    expect(tekst.endsWith(STOPKA_PODSUMOWANIA)).toBe(true);
    expect(STOPKA_PODSUMOWANIA).toBe('Wygenerowano w talentapp.pl');
  });

  it('nie zawiera słowa „dotacja” ani surowych identyfikatorów', () => {
    expect(tekst.toLowerCase()).not.toContain('dotacj');
    expect(tekst).not.toMatch(/undefined|null|NaN|\[object/);
    expect(tekst).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i);
    expect(tekst).not.toMatch(/druzyna_id|zawodnik_id|trening_id/);
  });
});

describe('zbudujPodsumowanieRaportu — Kierownik (cały klub)', () => {
  const tekst = zbudujPodsumowanieRaportu({
    rodzaj: 'klub',
    nazwa: 'KS Wielopole',
    opisZakresu: 'Cały klub (3 drużyny)',
    okres: OKRES,
    typZajec: 'Wszystkie',
    odbytych: 34,
    procent: 78,
    zalegleListy: 2,
    kontaRodzicow: { zawodnikow: 24, zKontem: 18, procent: 75 },
    wyroznieni: TOP3,
  });

  it('ma nagłówek klubu i zakres z odmianą', () => {
    expect(tekst.split('\n')[0]).toBe('KS Wielopole — Raport obecności klubu');
    expect(tekst).toContain('Zakres: Cały klub (3 drużyny)');
  });

  it('pokazuje KPI klubu zamiast wskaźników drużyny', () => {
    expect(tekst).toContain('Odbyte zajęcia: 34');
    expect(tekst).toContain('Frekwencja klubu: 78%');
    expect(tekst).toContain('Zaległe listy: 2');
    expect(tekst).toContain('Konta rodziców: 18 z 24 zawodników (75%)');
    expect(tekst).not.toContain('Poniżej 70%');
    expect(tekst).not.toContain('Braki wpisów');
  });

  it('zachowuje TOP 3 i stopkę', () => {
    expect(tekst).toContain('TOP 3:');
    expect(tekst).toContain('3. Piotr Zieliński — 12/14 (86%)');
    expect(tekst.endsWith(STOPKA_PODSUMOWANIA)).toBe(true);
  });
});

describe('zbudujPodsumowanieRaportu — przypadki brzegowe', () => {
  it('przy 0 odbytych zajęciach nie ma NaN% ani pustej sekcji TOP 3', () => {
    const tekst = zbudujPodsumowanieRaportu({
      rodzaj: 'druzyna',
      nazwa: 'Orliki 2014',
      okres: OKRES,
      typZajec: 'Treningi',
      odbytych: 0,
      procent: null,
      brakiWpisow: 0,
      ponizej70: 0,
      wyroznieni: [],
    });

    expect(tekst).not.toContain('NaN');
    expect(tekst).not.toContain('TOP 3');
    expect(tekst).toContain('Odbyte zajęcia: 0');
    expect(tekst).toContain('Średnia frekwencja: —');
    expect(tekst).toContain('Poniżej 70%: 0 osób');
  });

  it('przy 0 zajęciach w klubie brak procentu też jest kreską, a nie NaN', () => {
    const tekst = zbudujPodsumowanieRaportu({
      rodzaj: 'klub',
      nazwa: 'Klub',
      okres: OKRES,
      typZajec: 'Mecze',
      odbytych: 0,
      procent: null,
      zalegleListy: 0,
      kontaRodzicow: { zawodnikow: 0, zKontem: 0, procent: 0 },
      wyroznieni: [],
    });

    expect(tekst).not.toContain('NaN');
    expect(tekst).not.toContain('TOP 3');
    expect(tekst).toContain('Frekwencja klubu: —');
    expect(tekst).toContain('Konta rodziców: 0 z 0 zawodników (0%)');
  });

  it('odmienia „osoba” dla 1, 2, 3, 5, 12 i 22', () => {
    const zLiczba = (ponizej70: number) =>
      zbudujPodsumowanieRaportu({
        rodzaj: 'druzyna',
        nazwa: 'Orliki 2014',
        okres: OKRES,
        typZajec: 'Treningi',
        odbytych: 10,
        procent: 50,
        brakiWpisow: 0,
        ponizej70,
        wyroznieni: [],
      });

    expect(zLiczba(1)).toContain('Poniżej 70%: 1 osoba');
    expect(zLiczba(2)).toContain('Poniżej 70%: 2 osoby');
    expect(zLiczba(3)).toContain('Poniżej 70%: 3 osoby');
    expect(zLiczba(5)).toContain('Poniżej 70%: 5 osób');
    expect(zLiczba(12)).toContain('Poniżej 70%: 12 osób');
    expect(zLiczba(22)).toContain('Poniżej 70%: 22 osoby');
  });

  it('nie wypisuje TOP 3, gdy raport nie wyróżnia nikogo', () => {
    const tekst = zbudujPodsumowanieRaportu({
      rodzaj: 'klub',
      nazwa: 'Klub',
      okres: OKRES,
      typZajec: 'Wszystkie',
      odbytych: 4,
      procent: 60,
      zalegleListy: 0,
      kontaRodzicow: { zawodnikow: 3, zKontem: 1, procent: 33 },
      wyroznieni: [],
    });

    expect(tekst).not.toContain('TOP 3');
    expect(tekst).not.toMatch(/\n\n\n/);
  });

  it('porządkuje TOP 3 po miejscu, nawet gdy wejście jest w innej kolejności', () => {
    const tekst = zbudujPodsumowanieRaportu({
      rodzaj: 'druzyna',
      nazwa: 'Orliki 2014',
      okres: OKRES,
      typZajec: 'Treningi',
      odbytych: 5,
      procent: 90,
      brakiWpisow: 0,
      ponizej70: 0,
      wyroznieni: [TOP3[2]!, TOP3[0]!, TOP3[1]!],
    });

    const miejsca = tekst
      .split('\n')
      .filter((linia) => /^\d\. /.test(linia))
      .map((linia) => linia.slice(0, 1));
    expect(miejsca).toEqual(['1', '2', '3']);
  });
});

describe('zbudujPodsumowanieTabeli — raport klubu z /klub/raport-druk', () => {
  it('odmienia zawodników i zajęcia razem z liczbą', () => {
    const frekwencja = zbudujPodsumowanieTabeli({
      nazwa: 'KS Wielopole',
      tytul: 'Frekwencja zawodników',
      okres: OKRES,
      pozycje: 'zawodnicy',
      liczbaPozycji: 24,
    });
    expect(frekwencja.split('\n')[0]).toBe('KS Wielopole — Frekwencja zawodników');
    expect(frekwencja).toContain(`Okres: ${OKRES}`);
    expect(frekwencja).toContain('Zawodnicy: 24');
    expect(frekwencja.endsWith(STOPKA_PODSUMOWANIA)).toBe(true);

    const zLiczbaZajec = (liczbaPozycji: number) =>
      zbudujPodsumowanieTabeli({
        nazwa: 'KS Wielopole',
        tytul: 'Podsumowanie zajęć',
        okres: OKRES,
        pozycje: 'zajecia',
        liczbaPozycji,
      });

    expect(zLiczbaZajec(1)).toContain('Zajęcia: 1 zajęcie');
    expect(zLiczbaZajec(4)).toContain('Zajęcia: 4 zajęcia');
    expect(zLiczbaZajec(5)).toContain('Zajęcia: 5 zajęć');
    expect(zLiczbaZajec(12)).toContain('Zajęcia: 12 zajęć');
  });

  it('nie zawiera technicznych kluczy ani NaN', () => {
    const tekst = zbudujPodsumowanieTabeli({
      nazwa: 'KS Wielopole',
      tytul: 'Frekwencja zawodników',
      okres: OKRES,
      pozycje: 'zawodnicy',
      liczbaPozycji: 0,
    });
    expect(tekst).not.toMatch(/NaN|undefined|null|\[object/);
    expect(tekst.toLowerCase()).not.toContain('dotacj');
  });
});
