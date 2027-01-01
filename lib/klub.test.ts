import { describe, expect, it } from 'vitest';
import {
  TABY_KLUBU,
  csvRaportu,
  druzynyZarzadzane,
  etykietaAkcjiAudytu,
  formatujDateAudytu,
  generujCsv,
  graniceMiesiaca,
  kategoriaAkcjiAudytu,
  komorkaCsv,
  normalizujFiltrAudytu,
  normalizujMiesiac,
  normalizujOkresRaportu,
  normalizujRodzajRaportu,
  normalizujTabKlubu,
  obliczPrzegladKlubu,
  opisAudytu,
  przesunMiesiac,
  przygotujDziennik,
  tabelaRaportu,
  zakresRaportu,
  zbudujRaportFrekwencji,
  zbudujRaportZajec,
  czyKierownikKlubu,
} from './klub';

const DRUZYNY = [
  { id: 't1', nazwa: 'Orliki 2014', kolor: 'green' },
  { id: 't2', nazwa: 'Młodziki 2012', kolor: 'blue' },
];

const ZAWODNICY = [
  { id: 1, imie: 'Jan', nazwisko: 'Kowalski', druzyna_id: 't1' },
  { id: 2, imie: 'Anna', nazwisko: 'Nowak', druzyna_id: 't1' },
  { id: 3, imie: 'Piotr', nazwisko: 'Zieliński', druzyna_id: 't2' },
];

const WYDARZENIA = [
  { id: 10, druzyna_id: 't1', data: '2026-12-01', godzina: '17:00:00', typ: 'trening' },
  { id: 11, druzyna_id: 't1', data: '2026-12-08', godzina: '17:00:00', typ: 'mecz' },
  { id: 12, druzyna_id: 't1', data: '2026-12-15', godzina: '17:00:00', typ: 'trening' },
  { id: 13, druzyna_id: 't2', data: '2026-12-02', godzina: '18:00:00', typ: 'sparing' },
  { id: 14, druzyna_id: 't2', data: '2026-12-20', godzina: '18:00:00', typ: 'trening' },
  { id: 15, druzyna_id: 't2', data: '2026-12-28', godzina: '18:00:00', typ: 'trening' },
];

const OBECNOSCI = [
  { trening_id: 10, zawodnik_id: 1, status: 'obecny' },
  { trening_id: 10, zawodnik_id: 2, status: 'nieobecny' },
  { trening_id: 11, zawodnik_id: 1, status: 'spozniony' },
  { trening_id: 13, zawodnik_id: 3, status: 'obecny' },
];

describe('dostęp do modułu Klubu', () => {
  it('kierownikiem jest właściciel lub admin choćby jednej drużyny', () => {
    expect(czyKierownikKlubu([])).toBe(false);
    expect(czyKierownikKlubu([{ rola: 'trener' }, { rola: 'rodzic' }])).toBe(false);
    expect(czyKierownikKlubu([{ rola: 'trener' }, { rola: 'admin' }])).toBe(true);
  });

  it('zakres danych to wyłącznie drużyny z rolą admin', () => {
    const wynik = druzynyZarzadzane([
      { id: 'a', rola: 'admin' },
      { id: 'b', rola: 'trener' },
      { id: 'c', rola: 'rodzic' },
    ]);
    expect(wynik.map((d) => d.id)).toEqual(['a']);
  });
});

describe('normalizacja parametrów z URL', () => {
  it('zakładka: nieznana wartość wraca do przeglądu', () => {
    expect(TABY_KLUBU.map((t) => t.id)).toEqual([
      'przeglad',
      'raporty',
      'obiekty',
      'klub',
      'dziennik',
    ]);
    expect(normalizujTabKlubu('obiekty')).toBe('obiekty');
    expect(normalizujTabKlubu('raporty')).toBe('raporty');
    expect(normalizujTabKlubu(['dziennik', 'klub'])).toBe('dziennik');
    expect(normalizujTabKlubu('nie-ma')).toBe('przeglad');
    expect(normalizujTabKlubu(undefined)).toBe('przeglad');
  });

  it('miesiąc: tylko format YYYY-MM, inaczej bieżący', () => {
    expect(normalizujMiesiac('2026-02', '2026-12-20')).toBe('2026-02');
    expect(normalizujMiesiac('2026-13', '2026-12-20')).toBe('2026-12');
    expect(normalizujMiesiac('grudzien', '2026-12-20')).toBe('2026-12');
    expect(normalizujMiesiac(null, '2026-12-20')).toBe('2026-12');
  });

  it('granice miesiąca i przesuwanie miesięcy (także przez przełom roku)', () => {
    expect(graniceMiesiaca('2026-02')).toEqual({ od: '2026-02-01', do: '2026-02-28' });
    expect(graniceMiesiaca('2024-02')).toEqual({ od: '2024-02-01', do: '2024-02-29' });
    expect(przesunMiesiac('2026-01', -1)).toBe('2025-12');
    expect(przesunMiesiac('2026-12', 1)).toBe('2027-01');
  });

  it('okres i rodzaj raportu mają bezpieczne wartości domyślne', () => {
    expect(normalizujOkresRaportu('sezon')).toBe('sezon');
    expect(normalizujOkresRaportu('30dni')).toBe('30dni');
    expect(normalizujOkresRaportu('cokolwiek')).toBe('miesiac');
    expect(normalizujRodzajRaportu('zajecia')).toBe('zajecia');
    expect(normalizujRodzajRaportu('x')).toBe('frekwencja');
    expect(normalizujFiltrAudytu('kadra')).toBe('kadra');
    expect(normalizujFiltrAudytu('x')).toBe('wszystkie');
  });
});

describe('przegląd klubu (multi-team)', () => {
  const przeglad = obliczPrzegladKlubu({
    druzyny: DRUZYNY,
    zawodnicy: ZAWODNICY,
    wydarzenia: WYDARZENIA,
    obecnosci: OBECNOSCI,
    zawodnicyZKontem: [1],
    miesiac: '2026-12',
    dzis: '2026-12-20',
  });

  it('liczy KPI klubu z odbytych zajęć (data <= dzis)', () => {
    expect(przeglad.kpi).toEqual({
      liczbaZawodnikow: 3,
      liczbaDruzyn: 2,
      frekwencjaProcent: 75,
      obecni: 3,
      wpisyObecnosci: 4,
      brakiObecnosci: 2,
      zawodnicyZKontem: 1,
      pokrycieRodzicowProcent: 33,
    });
  });

  it('podaje wiersz porównawczy per drużyna', () => {
    expect(przeglad.druzyny[0]).toMatchObject({
      id: 't1',
      nazwa: 'Orliki 2014',
      liczbaZawodnikow: 2,
      frekwencjaProcent: 67,
      obecni: 2,
      wpisyObecnosci: 3,
      brakiObecnosci: 1,
      zawodnicyZKontem: 1,
      pokrycieRodzicowProcent: 50,
    });
    expect(przeglad.druzyny[1]).toMatchObject({
      id: 't2',
      liczbaZawodnikow: 1,
      frekwencjaProcent: 100,
      brakiObecnosci: 1,
      pokrycieRodzicowProcent: 0,
    });
  });

  it('lista braków pomija przyszłe wydarzenia i sortuje po dacie', () => {
    expect(przeglad.braki.map((b) => b.id)).toEqual([12, 14]);
    expect(przeglad.braki[0]).toMatchObject({
      druzynaId: 't1',
      druzynaNazwa: 'Orliki 2014',
      data: '2026-12-15',
    });
  });

  it('miesiąc bez odbytych zajęć daje null zamiast fałszywych procentów', () => {
    const pusty = obliczPrzegladKlubu({
      druzyny: DRUZYNY,
      zawodnicy: ZAWODNICY,
      wydarzenia: WYDARZENIA,
      obecnosci: OBECNOSCI,
      zawodnicyZKontem: [],
      miesiac: '2026-11',
      dzis: '2026-12-20',
    });
    expect(pusty.kpi.frekwencjaProcent).toBeNull();
    expect(pusty.kpi.pokrycieRodzicowProcent).toBe(0);
    expect(pusty.kpi.brakiObecnosci).toBe(0);
    expect(pusty.braki).toEqual([]);
  });
});

describe('raporty klubu', () => {
  it('zakres okresu: miesiąc, ostatnie 30 dni i sezon 01.08–30.06', () => {
    expect(zakresRaportu('miesiac', '2026-02', '2026-12-20')).toEqual({
      od: '2026-02-01',
      do: '2026-02-28',
      etykieta: 'Luty 2026',
    });
    expect(zakresRaportu('30dni', null, '2026-12-20')).toEqual({
      od: '2026-11-21',
      do: '2026-12-20',
      etykieta: 'Ostatnie 30 dni (21.11.2026–20.12.2026)',
    });
    expect(zakresRaportu('sezon', null, '2026-12-20')).toEqual({
      od: '2026-08-01',
      do: '2027-06-30',
      etykieta: 'Sezon 2026/2027',
    });
    // Wiosna i lipiec (między sezonami) wskazują ten sam sezon 2026/2027.
    expect(zakresRaportu('sezon', null, '2027-03-15').etykieta).toBe('Sezon 2026/2027');
    expect(zakresRaportu('sezon', null, '2027-07-10').od).toBe('2026-08-01');
  });

  it('frekwencja zawodników liczy obecności do odbytych zajęć drużyny', () => {
    const wiersze = zbudujRaportFrekwencji(
      { druzyny: DRUZYNY, zawodnicy: ZAWODNICY, wydarzenia: WYDARZENIA, obecnosci: OBECNOSCI },
      { druzynaId: null, od: '2026-12-01', do: '2026-12-31', dzis: '2026-12-20' },
    );

    expect(wiersze.map((w) => w.zawodnik)).toEqual([
      'Piotr Zieliński',
      'Anna Nowak',
      'Jan Kowalski',
    ]);
    expect(wiersze[0]).toMatchObject({
      druzyna: 'Młodziki 2012',
      obecnosci: 1,
      zajecia: 2,
      procent: 50,
    });
    expect(wiersze[1]).toMatchObject({ obecnosci: 0, zajecia: 3, procent: 0 });
    expect(wiersze[2]).toMatchObject({ obecnosci: 2, zajecia: 3, procent: 67 });

    const tylkoDruga = zbudujRaportFrekwencji(
      { druzyny: DRUZYNY, zawodnicy: ZAWODNICY, wydarzenia: WYDARZENIA, obecnosci: OBECNOSCI },
      { druzynaId: 't2', od: '2026-12-01', do: '2026-12-31', dzis: '2026-12-20' },
    );
    expect(tylkoDruga).toHaveLength(1);
    expect(tylkoDruga[0].zawodnik).toBe('Piotr Zieliński');
  });

  it('podsumowanie zajęć rozdziela treningi, mecze i sparingi/turnieje', () => {
    const wiersze = zbudujRaportZajec(
      { druzyny: DRUZYNY, zawodnicy: ZAWODNICY, wydarzenia: WYDARZENIA, obecnosci: OBECNOSCI },
      { druzynaId: null, od: '2026-12-01', do: '2026-12-31', dzis: '2026-12-20' },
    );
    expect(wiersze[0]).toMatchObject({
      druzyna: 'Młodziki 2012',
      treningi: 1,
      mecze: 0,
      sparingiTurnieje: 1,
      odbytych: 2,
      uzupelnioneListy: 1,
      brakujaceListy: 1,
    });
    expect(wiersze[1]).toMatchObject({
      druzyna: 'Orliki 2014',
      treningi: 2,
      mecze: 1,
      sparingiTurnieje: 0,
      odbytych: 3,
      uzupelnioneListy: 2,
      brakujaceListy: 1,
    });
  });

  it('tabela raportu ma te same nagłówki, co plik CSV', () => {
    const frekwencja = zbudujRaportFrekwencji(
      { druzyny: DRUZYNY, zawodnicy: ZAWODNICY, wydarzenia: WYDARZENIA, obecnosci: OBECNOSCI },
      { druzynaId: null, od: '2026-12-01', do: '2026-12-31', dzis: '2026-12-20' },
    );
    const tabela = tabelaRaportu('frekwencja', frekwencja, []);
    expect(tabela.naglowki).toEqual([
      'Zawodnik',
      'Drużyna',
      'Obecności',
      'Odbyte zajęcia',
      'Frekwencja (%)',
    ]);
    expect(tabela.wiersze[0]).toEqual(['Piotr Zieliński', 'Młodziki 2012', 1, 2, 50]);
  });
});

describe('CSV raportów (polski Excel, CSV injection)', () => {
  it('neutralizuje formuły i poprawnie cytuje znaki specjalne', () => {
    expect(komorkaCsv('=HYPERLINK("http://x","klik")')).toBe(
      '"\'=HYPERLINK(""http://x"",""klik"")"',
    );
    expect(komorkaCsv('+1')).toBe("'+1");
    expect(komorkaCsv('-2')).toBe("'-2");
    expect(komorkaCsv('@suma')).toBe("'@suma");
    expect(komorkaCsv('Jan;Kowalski')).toBe('"Jan;Kowalski"');
    expect(komorkaCsv('Jan "J"')).toBe('"Jan ""J"""');
    expect(komorkaCsv('Żółć ąę')).toBe('Żółć ąę');
    expect(komorkaCsv(75)).toBe('75');
    expect(komorkaCsv(null)).toBe('');
    expect(komorkaCsv(undefined)).toBe('');
  });

  it('plik ma BOM, separator `;` i CRLF', () => {
    const csv = generujCsv(['Imię', 'Drużyna'], [['Żaneta', 'Łódź; II'], [null, '=1+1']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Imię;Drużyna\r\n');
    expect(csv).toContain('Żaneta;"Łódź; II"\r\n');
    expect(csv).toContain(";'=1+1\r\n");
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('csvRaportu buduje plik z tabeli (puste procenty bez błędu)', () => {
    const csv = csvRaportu({
      naglowki: ['Zawodnik', 'Frekwencja (%)'],
      wiersze: [
        ['Jan Kowalski', null],
        ['Anna Nowak', 75],
      ],
    });
    expect(csv).toBe('\uFEFFZawodnik;Frekwencja (%)\r\nJan Kowalski;\r\nAnna Nowak;75\r\n');
  });
});

describe('dziennik zmian (audit_log)', () => {
  it('mapuje akcje na kategorie i czytelne etykiety', () => {
    expect(kategoriaAkcjiAudytu('delete_zawodnik')).toBe('kadra');
    expect(kategoriaAkcjiAudytu('move_trening')).toBe('kalendarz');
    expect(kategoriaAkcjiAudytu('delete_trening')).toBe('kalendarz');
    expect(kategoriaAkcjiAudytu('invite_member')).toBe('sztab');
    expect(kategoriaAkcjiAudytu('transfer_team_ownership')).toBe('sztab');
    expect(kategoriaAkcjiAudytu('nieznana_akcja')).toBe('inne');
    expect(etykietaAkcjiAudytu('invite_member')).toBe('Zaproszono do sztabu');
    expect(etykietaAkcjiAudytu('nieznana_akcja')).toBe('Inna operacja');
  });

  it('obiekty sportowe mają własne etykiety i opis z nazwą', () => {
    expect(kategoriaAkcjiAudytu('create_obiekt')).toBe('kalendarz');
    expect(etykietaAkcjiAudytu('create_obiekt')).toBe('Dodano obiekt');
    expect(etykietaAkcjiAudytu('update_obiekt')).toBe('Zmieniono obiekt');
    expect(etykietaAkcjiAudytu('delete_obiekt')).toBe('Usunięto obiekt');
    expect(opisAudytu('delete_obiekt', { nazwa: 'Boisko Orlik' }, 'abc')).toBe('Boisko Orlik');
    expect(opisAudytu('create_obiekt', { nazwa: 'Boisko Orlik', liczba_druzyn: 2 }, 'abc')).toBe(
      'Boisko Orlik · 2 drużyn',
    );
  });

  it('opis zdarzenia czyta szczegóły z payloadu', () => {
    expect(opisAudytu('delete_zawodnik', { imie: 'Jan', nazwisko: 'Kowalski' }, '7')).toBe(
      'Jan Kowalski',
    );
    expect(opisAudytu('move_trening', { newDate: '2026-12-22' }, '10')).toBe(
      'Nowa data: 2026-12-22',
    );
    expect(opisAudytu('invite_member', { rola: 'admin', email: 'a@b.pl' }, null)).toBe(
      'Kierownik · a@b.pl',
    );
    expect(opisAudytu('delete_trening', { typ: 'mecz', data: '2026-12-01' }, '5')).toBe(
      'mecz · 2026-12-01',
    );
    expect(opisAudytu('transfer_team_ownership', { new_owner_id: '12345678-abcd' }, null)).toBe(
      'Nowy właściciel: 12345678…',
    );
  });

  it('formatuje datę w strefie Europe/Warsaw', () => {
    const sformatowana = formatujDateAudytu('2026-12-20T13:05:00.000Z');
    expect(sformatowana).toContain('20.12.2026');
    expect(sformatowana).toContain('14:05');
  });

  it('przygotujDziennik dopisuje nazwę drużyny i kategorię', () => {
    const zdarzenia = przygotujDziennik(
      [
        {
          id: 1,
          user_id: 'u1',
          action: 'delete_zawodnik',
          entity_type: 'zawodnik',
          entity_id: '5',
          details: { druzyna_id: 't1', imie: 'Jan', nazwisko: 'Kowalski' },
          created_at: '2026-12-20T13:05:00.000Z',
        },
      ],
      { t1: 'Orliki 2014' },
    );
    expect(zdarzenia[0]).toMatchObject({
      action: 'delete_zawodnik',
      kategoria: 'kadra',
      etykieta: 'Usunięto zawodnika',
      opis: 'Jan Kowalski',
      druzynaNazwa: 'Orliki 2014',
    });
  });
});
