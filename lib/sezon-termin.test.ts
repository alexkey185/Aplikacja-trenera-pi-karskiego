import { describe, expect, it } from 'vitest';
import { czasWarszawski, terminWydarzenia, wydarzenieZakonczone } from './sezon-termin';

describe('czasWarszawski', () => {
  it('formatuje „teraz” w czasie polskim, także gdy serwer stoi na UTC', () => {
    // 18:25 UTC w grudniu to 19:25 w Warszawie (UTC+1).
    expect(czasWarszawski(new Date('2026-12-29T18:25:00Z'))).toBe('2026-12-29T19:25');
    // Latem obowiązuje UTC+2.
    expect(czasWarszawski(new Date('2027-07-01T18:25:00Z'))).toBe('2027-07-01T20:25');
  });

  it('o północy nie przeskakuje na „24:00”', () => {
    expect(czasWarszawski(new Date('2026-12-29T23:00:00Z'))).toBe('2026-12-30T00:00');
  });
});

describe('terminWydarzenia', () => {
  it('obcina sekundy z godziny w bazie', () => {
    expect(terminWydarzenia('2027-01-18', '11:00:00')).toBe('2027-01-18T11:00');
    expect(terminWydarzenia('2027-01-18', '09:05')).toBe('2027-01-18T09:05');
  });
});

describe('wydarzenieZakonczone', () => {
  const mecz = { data: '2026-12-20', godzina: '11:00:00' };

  it('mecz sprzed godziny jest rozegrany (zaległy bez wyniku)', () => {
    // 12:00 w Warszawie, mecz o 11:00 — już po.
    expect(wydarzenieZakonczone(mecz.data, mecz.godzina, new Date('2026-12-20T11:00:00Z'))).toBe(
      true,
    );
  });

  it('mecz przyszły (np. styczeń 2027) jest zaplanowany', () => {
    expect(
      wydarzenieZakonczone('2027-01-18', '11:00:00', new Date('2026-12-28T12:00:00Z')),
    ).toBe(false);
  });

  it('porównuje w czasie polskim, a nie UTC — mecz o 23:30 nadal trwa o 23:10 UTC', () => {
    // 23:30 czasu polskiego = 22:30 UTC (grudzień, UTC+1).
    expect(
      wydarzenieZakonczone('2026-12-20', '23:30:00', new Date('2026-12-20T22:10:00Z')),
    ).toBe(false);
    expect(
      wydarzenieZakonczone('2026-12-20', '23:30:00', new Date('2026-12-20T22:31:00Z')),
    ).toBe(true);
  });

  it('start co do minuty to jeszcze „zaplanowany”, minutę później już rozegrany', () => {
    expect(
      wydarzenieZakonczone('2026-12-20', '11:00:00', new Date('2026-12-20T10:00:00Z')),
    ).toBe(false);
    expect(
      wydarzenieZakonczone('2026-12-20', '11:00:00', new Date('2026-12-20T10:01:00Z')),
    ).toBe(true);
  });

  it('działa przy zmianie czasu (mecz w lipcu, UTC+2)', () => {
    // 10:00 czasu polskiego = 08:00 UTC.
    expect(wydarzenieZakonczone('2027-07-01', '10:00', new Date('2027-07-01T07:59:00Z'))).toBe(
      false,
    );
    expect(wydarzenieZakonczone('2027-07-01', '10:00', new Date('2027-07-01T08:00:00Z'))).toBe(
      false,
    );
    expect(wydarzenieZakonczone('2027-07-01', '10:00', new Date('2027-07-01T08:01:00Z'))).toBe(
      true,
    );
  });

  it('domyślnie porównuje z bieżącym czasem', () => {
    expect(wydarzenieZakonczone('2000-01-01', '11:00')).toBe(true);
    expect(wydarzenieZakonczone('2999-12-31', '11:00')).toBe(false);
  });
});
