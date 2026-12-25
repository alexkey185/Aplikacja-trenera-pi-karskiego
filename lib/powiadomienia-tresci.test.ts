import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  czyPowiadomicKadre,
  formatDzien,
  opisZakresu,
  tagNieobecnosci,
  tagObecnosci,
  trescNowejNieobecnosci,
  trescZgloszonejObecnosci,
  urlObecnosci,
  urlTestowegoPusha,
} from './powiadomienia-tresci';

describe('formatDzien', () => {
  it('zamienia ISO na polski format bez przesuwania stref', () => {
    expect(formatDzien('2026-12-12')).toBe('12.12.2026');
    expect(formatDzien('2026-01-05')).toBe('05.01.2026');
  });

  it('zwraca wejście bez zmian, gdy nie jest datą ISO', () => {
    expect(formatDzien('jutro')).toBe('jutro');
    expect(formatDzien('')).toBe('');
  });
});

describe('opisZakresu', () => {
  it('dla jednego dnia pokazuje jedną datę', () => {
    expect(opisZakresu('2026-12-12')).toBe('12.12.2026');
    expect(opisZakresu('2026-12-12', '2026-12-12')).toBe('12.12.2026');
  });

  it('dla zakresu pokazuje oba końce', () => {
    expect(opisZakresu('2026-12-12', '2026-12-15')).toBe('12.12.2026 – 15.12.2026');
  });
});

describe('trescNowejNieobecnosci', () => {
  it('trener widzi zawodnika, termin i powód', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Jan Barański',
      powod: 'Choroba',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
    });
    expect(tresc.title).toBe('Nieobecność zgłoszona');
    expect(tresc.body).toBe(
      'Jan Barański · 12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.',
    );
  });

  /*
   * Nazwisko było dotąd w tytule („Zgłoszona nieobecność: Jan Nowak”),
   * a system obcina długie tytuły — na telefonie zostawało „Jan Now…”.
   * Pełne imię i nazwisko musi być w treści, która zawija się do kilku linii.
   */
  it('pełne imię i nazwisko otwiera treść, a tytuł jest krótką etykietą', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Jan Barański',
      powod: 'Wyjazd',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
    });
    expect(tresc.body.startsWith('Jan Barański')).toBe(true);
    expect(tresc.title).not.toContain('Barański');
    expect(tresc.title.length).toBeLessThan(30);
  });

  it('nie powtarza nazwy aplikacji — system dopisuje ją do powiadomienia sam', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Ala Nowak',
      powod: 'Choroba',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
    });
    expect(`${tresc.title} ${tresc.body}`).not.toMatch(/talent/i);
  });

  it('nie obiecuje już decyzji trenera', () => {
    const tresc = trescNowejNieobecnosci({
      zawodnik: 'Ala Nowak',
      powod: 'Wyjazd',
      dataOd: '2026-12-12',
      dataDo: '2026-12-13',
    });
    expect(tresc.body).not.toMatch(/zdecyduj|akcept/i);
    expect(tresc.body).toContain('12.12.2026 – 13.12.2026');
  });
});

describe('trescZgloszonejObecnosci', () => {
  it('trener widzi nazwisko i aktualny licznik zgłoszeń', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Jan Barański',
      dataOd: '2026-12-12',
      dataDo: '2026-12-12',
      obecni: 8,
      nieobecni: 1,
    });

    expect(tresc.title).toBe('Obecność zgłoszona');
    expect(tresc.body).toBe(
      'Jan Barański · 12.12.2026 · 8 obecnych, 1 nieobecny. Kliknij, aby zobaczyć listę.',
    );
  });

  it('pełne imię i nazwisko otwiera treść, a tytuł jest krótką etykietą', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Jan Barański',
      dataOd: '2026-12-12',
      obecni: 3,
    });
    expect(tresc.body.startsWith('Jan Barański')).toBe(true);
    expect(tresc.title).not.toContain('Barański');
  });

  it('odmienia licznik po polsku (1 obecny, nie „1 obecnych”)', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Ala Nowak',
      dataOd: '2026-12-12',
      obecni: 1,
      nieobecni: 0,
    });

    expect(tresc.body).toContain('1 obecny');
  });

  it('nie wypisuje zera nieobecnych — to brak informacji, nie fakt', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Ala Nowak',
      dataOd: '2026-12-12',
      obecni: 3,
      nieobecni: 0,
    });

    expect(tresc.body).toBe('Ala Nowak · 12.12.2026 · 3 obecnych. Kliknij, aby zobaczyć listę.');
    expect(tresc.body).not.toContain('0 nieobecnych');
  });

  it('gdy licznika nie udało się policzyć, mówi tylko o terminie', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Ala Nowak',
      dataOd: '2026-12-12',
    });

    expect(tresc.body).toBe('Ala Nowak · 12.12.2026. Kliknij, aby zobaczyć listę.');
  });

  it('dla wydarzenia wielodniowego pokazuje zakres', () => {
    const tresc = trescZgloszonejObecnosci({
      zawodnik: 'Ala Nowak',
      dataOd: '2026-12-12',
      dataDo: '2026-12-13',
      obecni: 2,
    });

    expect(tresc.body).toContain('12.12.2026 – 13.12.2026');
  });
});

describe('tagNieobecnosci', () => {
  it('rozróżnia zawodników i dni — dwa zgłoszenia nie zastępują się nawzajem', () => {
    expect(tagNieobecnosci(7, '2026-12-12')).not.toBe(tagNieobecnosci(8, '2026-12-12'));
    expect(tagNieobecnosci(7, '2026-12-12')).not.toBe(tagNieobecnosci(7, '2026-12-15'));
  });

  it('dla tego samego dziecka i dnia jest stały (korekta zastępuje poprzedni alert)', () => {
    expect(tagNieobecnosci(7, '2026-12-12')).toBe(tagNieobecnosci(7, '2026-12-12'));
    expect(tagNieobecnosci(7, '2026-12-12')).toBe('nieobecnosc-7-2026-12-12');
  });

  it('nie zawiera spacji — tag trafia do payloadu push bez zmian', () => {
    expect(tagNieobecnosci('12', '2026-01-05')).not.toMatch(/\s/);
  });
});

describe('tagObecnosci', () => {
  it('jest wspólny dla całego wydarzenia — kolejne potwierdzenia zastępują jeden alert', () => {
    expect(tagObecnosci(42)).toBe('obecnosc-42');
    expect(tagObecnosci(42)).toBe(tagObecnosci('42'));
  });

  it('różne wydarzenia mają różne tagi', () => {
    expect(tagObecnosci(42)).not.toBe(tagObecnosci(43));
  });

  it('nie zjada alertu o nieobecności tego samego dnia', () => {
    expect(tagObecnosci(7)).not.toBe(tagNieobecnosci(7, '2026-12-12'));
  });

  it('nie zawiera spacji — tag trafia do payloadu push bez zmian', () => {
    expect(tagObecnosci(42)).not.toMatch(/\s/);
  });
});

describe('urlObecnosci', () => {
  it('prowadzi na listę obecności konkretnego wydarzenia', () => {
    expect(urlObecnosci(42)).toBe('/kalendarz/42/obecnosc');
    expect(urlObecnosci('42')).toBe('/kalendarz/42/obecnosc');
  });

  it('nie prowadzi na pulpit — trener ma od razu odhaczyć nieobecnego', () => {
    expect(urlObecnosci(7)).not.toBe('/dashboard');
    expect(urlObecnosci(7)).not.toBe('/');
  });

  it('cel istnieje w routingu — inaczej klik w powiadomienie da 404', () => {
    const strona = join(
      process.cwd(),
      'app',
      '(app)',
      'kalendarz',
      '[id]',
      'obecnosc',
      'page.tsx',
    );
    expect(existsSync(strona)).toBe(true);
  });
});

describe('urlTestowegoPusha', () => {
  it('rodzica bez kadry prowadzi na jego panel', () => {
    expect(urlTestowegoPusha(true)).toBe('/rodzic');
  });

  it('kadrę i konto bez drużyny zostawia na pulpicie („/”)', () => {
    expect(urlTestowegoPusha(false)).toBe('/');
  });

  it('obie trasy istnieją w routingu — inaczej klik w testowy push da 404', () => {
    for (const strona of [
      join(process.cwd(), 'app', '(rodzic)', 'rodzic', 'page.tsx'),
      join(process.cwd(), 'app', '(app)', 'dashboard', 'page.tsx'),
    ]) {
      expect(existsSync(strona), strona).toBe(true);
    }
  });
});

describe('czyPowiadomicKadre', () => {
  const TERAZ = Date.parse('2026-12-12T18:00:00.000Z');

  it('pierwsza deklaracja nieobecności zawsze powiadamia', () => {
    expect(
      czyPowiadomicKadre({ nowyStatus: 'nieobecny', poprzedniStatus: null, teraz: TERAZ }),
    ).toBe(true);
  });

  it('zmiana zdania z „obecny” na „nieobecny” powiadamia', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'nieobecny',
        poprzedniStatus: 'obecny',
        poprzedniaZmiana: new Date(TERAZ - 60 * 60 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(true);
  });

  it('korekta powodu przy tej samej nieobecności nie dubluje pusha', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'nieobecny',
        poprzedniStatus: 'nieobecny',
        poprzedniaZmiana: new Date(TERAZ - 26 * 60 * 60 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(false);
  });

  it('pierwsza deklaracja obecności też powiadamia kadrę', () => {
    expect(
      czyPowiadomicKadre({ nowyStatus: 'obecny', poprzedniStatus: null, teraz: TERAZ }),
    ).toBe(true);
  });

  it('powtórzone „obecny” przy zapisanej obecności nie dubluje pusha', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'obecny',
        poprzedniStatus: 'obecny',
        poprzedniaZmiana: new Date(TERAZ - 26 * 60 * 60 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(false);
  });

  it('powrót z nieobecności na obecność powiadamia', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'obecny',
        poprzedniStatus: 'nieobecny',
        poprzedniaZmiana: new Date(TERAZ - 60 * 60 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(true);
  });

  it('status spoza dwóch stanów (np. stary wiersz) nie wysyła pusha', () => {
    expect(
      czyPowiadomicKadre({ nowyStatus: 'spozniony', poprzedniStatus: null, teraz: TERAZ }),
    ).toBe(false);
  });

  /*
   * Nieobecność jest decyzją operacyjną, a nie szumem: rodzic, który pomylił
   * przycisk i w kilka sekund poprawił się na „nieobecny”, MUSI dotrzeć do
   * kadry. Alert ma tag per zawodnik i dzień, więc korekta zastępuje poprzedni
   * komunikat — okno deduplikacji nie jest tu potrzebne (i gubiło informację,
   * zostawiając kadrę z alertem o obecności).
   */
  it('poprawka „obecny” → „nieobecny” w kilka sekund dociera do kadry', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'nieobecny',
        poprzedniStatus: 'obecny',
        poprzedniaZmiana: new Date(TERAZ - 5 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(true);
  });

  it('seria potwierdzeń obecności w oknie dwóch minut daje jeden push', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'obecny',
        poprzedniStatus: 'nieobecny',
        poprzedniaZmiana: new Date(TERAZ - 5 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(false);
  });

  it('po oknie deduplikacji obecność znowu powiadamia', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'obecny',
        poprzedniStatus: 'nieobecny',
        poprzedniaZmiana: new Date(TERAZ - 3 * 60 * 1000).toISOString(),
        teraz: TERAZ,
      }),
    ).toBe(true);
  });

  it('nieczytelny `updated_at` nie wycisza prawdziwego zgłoszenia', () => {
    expect(
      czyPowiadomicKadre({
        nowyStatus: 'obecny',
        poprzedniStatus: 'nieobecny',
        poprzedniaZmiana: 'wczoraj',
        teraz: TERAZ,
      }),
    ).toBe(true);
  });
});
