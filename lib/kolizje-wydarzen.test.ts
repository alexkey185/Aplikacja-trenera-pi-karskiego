import { describe, expect, it } from 'vitest';
import {
  godzinaBezSekund,
  kluczSlotu,
  komunikatKolizji,
  opisKolizji,
  znajdzKolizje,
  type IstniejaceWydarzenie,
} from './kolizje-wydarzen';

const trening: IstniejaceWydarzenie = {
  id: 1,
  data: '2026-12-09',
  godzina: '18:00:00',
  typ: 'trening',
  przeciwnik: null,
};

const mecz: IstniejaceWydarzenie = {
  id: 2,
  data: '2026-12-09',
  godzina: '18:00:00',
  typ: 'mecz',
  przeciwnik: 'Zuch Orzepowice',
};

describe('godzinaBezSekund', () => {
  it('obcina sekundy, bo baza trzyma `time`, a formularz wysyła HH:MM', () => {
    expect(godzinaBezSekund('18:00:00')).toBe('18:00');
    expect(godzinaBezSekund('07:30')).toBe('07:30');
    expect(godzinaBezSekund(' 9:05:59 ')).toBe('09:05');
  });

  it('nie wywraca się na śmieciach', () => {
    expect(godzinaBezSekund('')).toBe('');
    expect(godzinaBezSekund('brak')).toBe('brak');
  });
});

describe('kluczSlotu', () => {
  it('dzień i godzina bez sekund tworzą jeden slot', () => {
    expect(kluczSlotu({ data: '2026-12-09', godzina: '18:00' })).toBe(
      kluczSlotu({ data: '2026-12-09', godzina: '18:00:00' }),
    );
  });
});

describe('znajdzKolizje', () => {
  it('wykrywa to samo miejsce w kalendarzu, nawet gdy typ się różni', () => {
    // Dokładnie ten przypadek z danych trenera: trening 18:00 i mecz 18:00
    // tego samego dnia dla tego samego rocznika.
    const kolizja = znajdzKolizje([{ data: '2026-12-09', godzina: '18:00' }], [mecz, trening]);
    expect(kolizja?.id).toBe(2);
  });

  it('przepuszcza inną godzinę i inny dzień', () => {
    expect(znajdzKolizje([{ data: '2026-12-09', godzina: '19:00' }], [trening])).toBeNull();
    expect(znajdzKolizje([{ data: '2026-12-10', godzina: '18:00' }], [trening])).toBeNull();
  });

  it('przy cyklu sprawdza każdy termin serii', () => {
    // Pierwszy termin wolny, drugi zajęty — cała seria musi zostać odrzucona.
    const kolizja = znajdzKolizje(
      [
        { data: '2026-12-02', godzina: '18:00' },
        { data: '2026-12-09', godzina: '18:00' },
      ],
      [trening],
    );

    expect(kolizja?.data).toBe('2026-12-09');
  });

  it('bez danych wejściowych nie zgłasza kolizji', () => {
    expect(znajdzKolizje([], [trening])).toBeNull();
    expect(znajdzKolizje([{ data: '2026-12-09', godzina: '18:00' }], [])).toBeNull();
  });
});

describe('komunikaty', () => {
  it('opis mówi, co już stoi w kalendarzu', () => {
    expect(opisKolizji(mecz)).toBe('mecz vs. Zuch Orzepowice o 18:00 (09.12.2026)');
    expect(opisKolizji(trening)).toBe('trening o 18:00 (09.12.2026)');
  });

  it('komunikat podpowiada, co zrobić dalej', () => {
    expect(komunikatKolizji(trening)).toBe(
      'O tej godzinie drużyna ma już zaplanowany trening o 18:00 (09.12.2026). ' +
        'Zmień godzinę albo usuń tamto wydarzenie.',
    );
  });
});
