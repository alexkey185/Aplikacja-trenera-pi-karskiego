import { describe, expect, it } from 'vitest';
import { filtrujUsuniete, type UsunieteWydarzenie } from './kalendarz-usuwanie';

type Wiersz = { id: number; cykl_id: string | null; godzina: string };

const wiersz = (id: number, cykl_id: string | null = null): Wiersz => ({
  id,
  cykl_id,
  godzina: '17:00',
});

describe('filtrujUsuniete', () => {
  it('bez usunięć zwraca tę samą tablicę (zero zbędnych przeliczeń)', () => {
    const wydarzenia = [wiersz(1), wiersz(2)];
    expect(filtrujUsuniete(wydarzenia, [])).toBe(wydarzenia);
  });

  it('usuwa pojedyncze wydarzenie po id i zostawia resztę w kolejności', () => {
    const wydarzenia = [wiersz(1), wiersz(2), wiersz(3)];
    const usuniete: UsunieteWydarzenie[] = [{ id: 2, cyklId: null }];

    expect(filtrujUsuniete(wydarzenia, usuniete)).toEqual([wiersz(1), wiersz(3)]);
  });

  it('usunięcie jednego dnia z serii nie kasuje pozostałych wystąpień', () => {
    const wydarzenia = [wiersz(1, 'cykl-a'), wiersz(2, 'cykl-a'), wiersz(3, 'cykl-b')];
    const usuniete: UsunieteWydarzenie[] = [{ id: 1, cyklId: null }];

    expect(filtrujUsuniete(wydarzenia, usuniete).map((w) => w.id)).toEqual([2, 3]);
  });

  it('usunięcie całej serii kasuje wszystkie wystąpienia po cykl_id', () => {
    const wydarzenia = [
      wiersz(1, 'cykl-a'),
      wiersz(2, 'cykl-a'),
      wiersz(3, 'cykl-a'),
      wiersz(4, 'cykl-b'),
      wiersz(5),
    ];
    const usuniete: UsunieteWydarzenie[] = [{ id: 1, cyklId: 'cykl-a' }];

    expect(filtrujUsuniete(wydarzenia, usuniete).map((w) => w.id)).toEqual([4, 5]);
  });

  it('kolejne usunięcia (pojedyncze + seria) kumulują się', () => {
    const wydarzenia = [wiersz(1, 'cykl-a'), wiersz(2, 'cykl-a'), wiersz(3), wiersz(4, 'cykl-b')];
    const usuniete: UsunieteWydarzenie[] = [
      { id: 3, cyklId: null },
      { id: 4, cyklId: 'cykl-b' },
    ];

    expect(filtrujUsuniete(wydarzenia, usuniete).map((w) => w.id)).toEqual([1, 2]);
  });

  it('id spoza listy nic nie zmienia (ta sama tablica)', () => {
    const wydarzenia = [wiersz(1), wiersz(2)];
    expect(filtrujUsuniete(wydarzenia, [{ id: 99, cyklId: null }])).toBe(wydarzenia);
  });

  it('nie gubi wydarzeń bez cyklu, gdy usuwamy serię o innym id', () => {
    const wydarzenia = [wiersz(1, 'cykl-a'), wiersz(2), wiersz(3, 'cykl-c')];
    const usuniete: UsunieteWydarzenie[] = [{ id: 1, cyklId: 'cykl-a' }];

    expect(filtrujUsuniete(wydarzenia, usuniete).map((w) => w.id)).toEqual([2, 3]);
  });
});
