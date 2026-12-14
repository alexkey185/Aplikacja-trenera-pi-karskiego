import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  czyBladSieci,
  dodajOperacje,
  pobierzLiczbeOperacji,
  pobierzOperacje,
  usunOperacje,
  wyczyscKolejke,
  wyslijKolejke,
  type OperacjaObecnosci,
} from './offline-obecnosc';

const dane = new Map<string, string>();

const localStorageMock = {
  getItem: (klucz: string) => dane.get(klucz) ?? null,
  setItem: (klucz: string, wartosc: string) => {
    dane.set(klucz, wartosc);
  },
  removeItem: (klucz: string) => {
    dane.delete(klucz);
  },
};

beforeEach(() => {
  dane.clear();
  vi.stubGlobal('window', { localStorage: localStorageMock });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('kolejka obecności offline', () => {
  it('zastępuje wcześniejszą operację dla tej samej pary trening–zawodnik', () => {
    dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'obecny' });
    dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'nieobecny' });

    const operacje = pobierzOperacje();
    expect(operacje).toHaveLength(1);
    expect(operacje[0]).toMatchObject({
      treningId: 10,
      zawodnikId: 7,
      status: 'nieobecny',
    });
  });

  it('zatrzymuje wysyłkę na błędzie sieci i wznawia ją później', async () => {
    dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'obecny' });
    dodajOperacje({ treningId: 10, zawodnikId: 8, status: 'nieobecny' });

    const wykonaj = vi
      .fn<(operacja: OperacjaObecnosci) => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Failed to fetch'));

    const pierwsza = await wyslijKolejke(wykonaj);
    expect(pierwsza).toEqual({ wyslane: 1, odrzucone: 0, zostalo: 1 });

    const druga = await wyslijKolejke(async () => {});
    expect(druga).toEqual({ wyslane: 1, odrzucone: 0, zostalo: 0 });
    expect(pobierzLiczbeOperacji()).toBe(0);
  });

  it('usuwa z kolejki błąd merytoryczny, żeby nie blokował reszty', async () => {
    dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'obecny' });
    dodajOperacje({ treningId: 10, zawodnikId: 8, status: 'nieobecny' });

    const wynik = await wyslijKolejke(async (operacja) => {
      if (operacja.zawodnikId === 7) throw new Error('Nieprawidłowy status.');
    });

    expect(wynik).toEqual({ wyslane: 1, odrzucone: 1, zostalo: 0 });
  });

  it('rozpoznaje brak sieci po navigator.onLine i po komunikacie fetch', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(czyBladSieci(new Error('cokolwiek'))).toBe(true);

    vi.stubGlobal('navigator', { onLine: true });
    expect(czyBladSieci(new Error('Failed to fetch'))).toBe(true);
    expect(czyBladSieci(new Error('Nie udało się zapisać.'))).toBe(false);
  });

  it('czyści kolejkę i pojedyncze operacje', () => {
    const op = dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'obecny' });
    usunOperacje(op.id);
    expect(pobierzLiczbeOperacji()).toBe(0);

    dodajOperacje({ treningId: 10, zawodnikId: 7, status: 'obecny' });
    wyczyscKolejke();
    expect(pobierzLiczbeOperacji()).toBe(0);
  });
});
