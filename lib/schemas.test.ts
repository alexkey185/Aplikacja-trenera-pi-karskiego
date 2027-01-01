import { describe, expect, it } from 'vitest';
import { POWOD_ODWOLANIA_MAX, odwolajWydarzenieSchema } from './schemas';
import {
  aktualizujTreningSchema,
  authEmailSchema,
  authPasswordSchema,
  dodajDruzynaSchema,
  dodajTreningSchema,
  dodajZawodnikaSchema,
  forgotPasswordSchema,
  loginSchema,
  parseFormData,
  signUpSchema,
  updatePasswordSchema,
  zgloszenieSchema,
  zodToFieldErrors,
} from '@/lib/schemas';

describe('dodajZawodnikaSchema', () => {
  it('przyjmuje minimalne poprawne dane (same imię i nazwisko)', () => {
    const r = dodajZawodnikaSchema.safeParse({ imie: 'Ala', nazwisko: 'Kowalska' });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.rocznik).toBeNull();
    expect(r.data.numer).toBeNull();
    expect(r.data.pozycja).toBeNull();
  });

  it('przycina białe znaki', () => {
    const r = dodajZawodnikaSchema.safeParse({ imie: '  Ala  ', nazwisko: ' Kowalska ' });
    expect(r.success && r.data.imie).toBe('Ala');
    expect(r.success && r.data.nazwisko).toBe('Kowalska');
  });

  it('odrzuca zbyt krótkie imię i nazwisko', () => {
    const r = dodajZawodnikaSchema.safeParse({ imie: 'A', nazwisko: 'K' });
    expect(r.success).toBe(false);
    if (r.success) return;
    const messages = r.error.issues.map((i) => i.message);
    expect(messages).toContain('Imię musi mieć min. 2 znaki');
    expect(messages).toContain('Nazwisko musi mieć min. 2 znaki');
  });

  it('zamienia numery tekstowe na liczby', () => {
    const r = dodajZawodnikaSchema.safeParse({
      imie: 'Ala',
      nazwisko: 'Kowalska',
      rocznik: '2015',
      numer: '7',
    });
    expect(r.success && r.data.rocznik).toBe(2015);
    expect(r.success && r.data.numer).toBe(7);
  });

  it('pilnuje zakresu numeru (1-99) i rocznika (1900-2100)', () => {
    const numer = dodajZawodnikaSchema.safeParse({ imie: 'Ala', nazwisko: 'Kowalska', numer: 100 });
    expect(numer.success).toBe(false);
    expect(numer.success === false && numer.error.issues[0].message).toContain(
      'Wartość musi być między 1 a 99'
    );

    expect(
      dodajZawodnikaSchema.safeParse({ imie: 'Ala', nazwisko: 'Kowalska', rocznik: 1800 }).success
    ).toBe(false);
  });

  it('traktuje pusty numer i rocznik jako brak wartości', () => {
    const r = dodajZawodnikaSchema.safeParse({
      imie: 'Ala',
      nazwisko: 'Kowalska',
      numer: '',
      rocznik: '',
    });
    expect(r.success && r.data.numer).toBeNull();
    expect(r.success && r.data.rocznik).toBeNull();
  });

  it('dopuszcza tylko cztery pozycje', () => {
    expect(
      dodajZawodnikaSchema.safeParse({ imie: 'Ala', nazwisko: 'Kowalska', pozycja: 'Bramkarz' })
        .success
    ).toBe(true);
    expect(
      dodajZawodnikaSchema.safeParse({ imie: 'Ala', nazwisko: 'Kowalska', pozycja: 'Skrzydłowy' })
        .success
    ).toBe(false);
  });
});


describe('dodajTreningSchema', () => {
  const base = { data: '2026-06-01', godzina: '18:00' };

  it('wypełnia wartości domyślne', () => {
    const r = dodajTreningSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.typ).toBe('trening');
    expect(r.data.cykl).toBe('nie_powtarzaj');
    expect(r.data.is_home).toBe(true);
  });

  it('odrzuca nieistniejącą datę', () => {
    const r = dodajTreningSchema.safeParse({ ...base, data: '2026-02-30' });
    expect(r.success).toBe(false);
    expect(r.success === false && r.error.issues[0].message).toContain('Nieprawidłowa data');
  });

  it('odrzuca godzinę poza zakresem', () => {
    const r = dodajTreningSchema.safeParse({ ...base, godzina: '25:00' });
    expect(r.success).toBe(false);
    expect(r.success === false && r.error.issues[0].message).toContain('Nieprawidłowa godzina');
  });

  it('wymaga daty końcowej przy cyklu powtarzanym', () => {
    const bezDaty = dodajTreningSchema.safeParse({ ...base, cykl: 'co_tydzien' });
    expect(bezDaty.success).toBe(false);
    expect(bezDaty.success === false && bezDaty.error.issues[0].path).toEqual(['data_do']);
    expect(bezDaty.success === false && bezDaty.error.issues[0].message).toBe(
      'Wybierz datę końcową dla cyklu'
    );

    const zData = dodajTreningSchema.safeParse({
      ...base,
      cykl: 'co_tydzien',
      data_do: '2026-08-01',
    });
    expect(zData.success).toBe(true);
  });

  it('nie wymaga daty końcowej dla meczu w cyklu', () => {
    const r = dodajTreningSchema.safeParse({ ...base, typ: 'mecz', cykl: 'co_2_tygodnie' });
    expect(r.success).toBe(true);
  });

  it('zamienia puste data_do na undefined', () => {
    const r = dodajTreningSchema.safeParse({ ...base, data_do: '' });
    expect(r.success && r.data.data_do).toBeUndefined();
  });

  it('czyta is_home z FormData jako string', () => {
    expect(dodajTreningSchema.safeParse({ ...base, is_home: 'true' }).success).toBe(true);
    const off = dodajTreningSchema.safeParse({ ...base, is_home: 'false' });
    expect(off.success && off.data.is_home).toBe(false);
  });

  it('odrzuca nieznany typ treningu', () => {
    expect(dodajTreningSchema.safeParse({ ...base, typ: 'trening_silowy' }).success).toBe(false);
  });

  it('przyjmuje typ motoryczny', () => {
    const r = dodajTreningSchema.safeParse({ ...base, typ: 'trening_motoryczny' });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.typ).toBe('trening_motoryczny');
  });

  it('dla serii motorycznej wymaga daty końcowej, tak jak dla zwykłego treningu', () => {
    const bezDaty = dodajTreningSchema.safeParse({
      ...base,
      typ: 'trening_motoryczny',
      cykl: 'co_tydzien',
    });
    expect(bezDaty.success).toBe(false);
    expect(bezDaty.success === false && bezDaty.error.issues[0].path).toEqual(['data_do']);

    const zData = dodajTreningSchema.safeParse({
      ...base,
      typ: 'trening_motoryczny',
      cykl: 'co_tydzien',
      data_do: '2026-08-01',
    });
    expect(zData.success).toBe(true);
  });
});

describe('aktualizujTreningSchema', () => {
  it('nie wymaga cyklu ani daty końcowej', () => {
    const r = aktualizujTreningSchema.safeParse({
      data: '2026-06-01',
      godzina: '18:00',
      typ: 'mecz',
    });
    expect(r.success).toBe(true);
  });

  it('wymaga typu (brak wartości domyślnej)', () => {
    expect(
      aktualizujTreningSchema.safeParse({ data: '2026-06-01', godzina: '18:00' }).success
    ).toBe(false);
  });
});

describe('schematy auth', () => {
  it('authEmailSchema przycina i waliduje e-mail', () => {
    expect(authEmailSchema.parse('  trener@example.com ')).toBe('trener@example.com');
    expect(authEmailSchema.safeParse('trener@').success).toBe(false);
    expect(authEmailSchema.safeParse('').success).toBe(false);
  });

  it('authPasswordSchema wymaga 8-72 znaków', () => {
    expect(authPasswordSchema.safeParse('1234567').success).toBe(false);
    expect(authPasswordSchema.safeParse('12345678').success).toBe(true);
    expect(authPasswordSchema.safeParse('a'.repeat(73)).success).toBe(false);
  });

  it('loginSchema wymaga e-maila i hasła', () => {
    expect(loginSchema.safeParse({ email: 'a@b.pl', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false);
  });

  it('signUpSchema pilnuje zgodności haseł i akceptacji regulaminu', () => {
    const ok = {
      email: 'a@b.pl',
      password: 'haslo12345',
      repeatPassword: 'haslo12345',
      acceptedTerms: true,
    };
    expect(signUpSchema.safeParse(ok).success).toBe(true);

    const mismatch = signUpSchema.safeParse({ ...ok, repeatPassword: 'inne12345' });
    expect(mismatch.success).toBe(false);
    expect(mismatch.success === false && mismatch.error.issues[0].message).toBe(
      'Hasła nie są identyczne'
    );

    expect(signUpSchema.safeParse({ ...ok, acceptedTerms: false }).success).toBe(false);
  });

  it('updatePasswordSchema wymaga zgodnych haseł', () => {
    const ok = { password: 'haslo12345', repeatPassword: 'haslo12345' };
    expect(updatePasswordSchema.safeParse(ok).success).toBe(true);
    expect(updatePasswordSchema.safeParse({ ...ok, repeatPassword: 'haslo12346' }).success).toBe(
      false
    );
  });

  it('forgotPasswordSchema wymaga poprawnego e-maila', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.pl' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: 'nieprawidlowy' }).success).toBe(false);
  });
});

describe('zgloszenieSchema', () => {
  it('przyjmuje zgłoszenie z minimalną treścią i domyślnym page_url', () => {
    const r = zgloszenieSchema.safeParse({
      typ: 'blad',
      email: 'a@b.pl',
      temat: 'Nie działa import',
      opis: 'Po wgraniu pliku CSV lista jest pusta.',
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.page_url).toBe('');
  });

  it('odrzuca za krótki opis i nieznany typ', () => {
    expect(
      zgloszenieSchema.safeParse({ typ: 'blad', email: 'a@b.pl', temat: 'Błąd', opis: 'krótko' })
        .success
    ).toBe(false);

    expect(
      zgloszenieSchema.safeParse({
        typ: 'reklamacja',
        email: 'a@b.pl',
        temat: 'Temat',
        opis: 'Wystarczająco długi opis zgłoszenia.',
      }).success
    ).toBe(false);
  });
});

describe('parseFormData', () => {
  it('parsuje FormData i stosuje wartości domyślne', () => {
    const fd = new FormData();
    fd.set('data', '2026-06-01');
    fd.set('godzina', '18:00');
    const parsed = parseFormData(dodajTreningSchema, fd);
    expect(parsed.godzina).toBe('18:00');
    expect(parsed.typ).toBe('trening');
  });

  it('rzuca pierwszy błąd walidacji', () => {
    const bad = new FormData();
    bad.set('data', '2026-06-01');
    bad.set('godzina', '99:99');
    expect(() => parseFormData(dodajTreningSchema, bad)).toThrow('Nieprawidłowa godzina');
  });
});

describe('zodToFieldErrors', () => {
  it('mapuje błędy na nazwy pól, zostawiając pierwszy błąd per pole', () => {
    const result = signUpSchema.safeParse({
      email: 'zle',
      password: 'krotkie',
      repeatPassword: 'inne',
      acceptedTerms: false,
    });
    expect(result.success).toBe(false);
    if (result.success) return;

    const errors = zodToFieldErrors(result.error);
    expect(errors.email).toBe('Adres e-mail jest nieprawidłowy');
    expect(errors.password).toBe('Hasło musi mieć minimum 8 znaków');
    expect(errors.acceptedTerms).toBe('Musisz zaakceptować Regulamin i Politykę prywatności');
  });
});

describe('dodajDruzynaSchema', () => {
  it('ustawia domyślny kolor', () => {
    const r = dodajDruzynaSchema.safeParse({ nazwa: 'Orliki 2015' });
    expect(r.success && r.data.kolor).toBe('green');
  });

  it('odrzuca nieznany kolor i zbyt krótką nazwę', () => {
    expect(dodajDruzynaSchema.safeParse({ nazwa: 'Orliki', kolor: 'tęcza' }).success).toBe(false);
    expect(dodajDruzynaSchema.safeParse({ nazwa: 'A' }).success).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════
// Sprint B — odwołanie wydarzenia
// ═══════════════════════════════════════════════════════════════

describe('odwolajWydarzenieSchema', () => {
  it('powód jest opcjonalny — odwołanie bez powodu przechodzi', () => {
    const wynik = odwolajWydarzenieSchema.safeParse({});
    expect(wynik.success).toBe(true);
    // Brak klucza = `undefined`; akcja normalizuje to do `null` (`powod ?? ''`).
    if (wynik.success) expect(wynik.data.powod ?? null).toBeNull();
  });

  it('pusty powód i same spacje zapisują się jako null', () => {
    const wynik = odwolajWydarzenieSchema.safeParse({ powod: '    ' });
    expect(wynik.success).toBe(true);
    if (wynik.success) expect(wynik.data.powod).toBeNull();
  });

  it(`przyjmuje powód równy limitowi (${POWOD_ODWOLANIA_MAX} znaków)`, () => {
    const wynik = odwolajWydarzenieSchema.safeParse({ powod: 'a'.repeat(POWOD_ODWOLANIA_MAX) });
    expect(wynik.success).toBe(true);
  });

  it('odrzuca powód o znak dłuższy niż limit', () => {
    const wynik = odwolajWydarzenieSchema.safeParse({
      powod: 'a'.repeat(POWOD_ODWOLANIA_MAX + 1),
    });
    expect(wynik.success).toBe(false);
  });
});

describe('aktualizujTreningSchema — checkbox „Powiadom rodziców”', () => {
  const bazowy = {
    data: '2026-12-12',
    godzina: '17:00',
    typ: 'trening',
  };

  it('brak pola = brak powiadomienia (bezpieczny domyślny)', () => {
    const wynik = aktualizujTreningSchema.safeParse(bazowy);
    expect(wynik.success).toBe(true);
    if (wynik.success) expect(wynik.data.powiadom).toBe(false);
  });

  it('zaznaczony checkbox („true”) włącza powiadomienie', () => {
    const wynik = aktualizujTreningSchema.safeParse({ ...bazowy, powiadom: 'true' });
    expect(wynik.success).toBe(true);
    if (wynik.success) expect(wynik.data.powiadom).toBe(true);
  });
});

describe('czas trwania wydarzenia (treningi.czas_trwania_min)', () => {
  const bazowy = {
    data: '2026-12-12',
    godzina: '17:00',
    typ: 'trening',
  };

  it('brak pola i pusta wartość znaczą „Brak” (null)', () => {
    const bezPola = dodajTreningSchema.safeParse(bazowy);
    expect(bezPola.success).toBe(true);
    if (bezPola.success) expect(bezPola.data.czas_trwania_min).toBeNull();

    const puste = dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: '' });
    expect(puste.success).toBe(true);
    if (puste.success) expect(puste.data.czas_trwania_min).toBeNull();

    const jawnyNull = dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: null });
    expect(jawnyNull.success).toBe(true);
    if (jawnyNull.success) expect(jawnyNull.data.czas_trwania_min).toBeNull();
  });

  it('przyjmuje 60, 75 i 90 minut (także jako string z FormData)', () => {
    for (const minuty of [60, 75, 90]) {
      const zFormularza = dodajTreningSchema.safeParse({
        ...bazowy,
        czas_trwania_min: String(minuty),
      });
      expect(zFormularza.success).toBe(true);
      if (zFormularza.success) expect(zFormularza.data.czas_trwania_min).toBe(minuty);

      const zLiczby = dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: minuty });
      expect(zLiczby.success).toBe(true);
      if (zLiczby.success) expect(zLiczby.data.czas_trwania_min).toBe(minuty);
    }
  });

  it('odrzuca wartości spoza listy (120, 45, -10, śmieci)', () => {
    for (const zla of ['120', '45', '-10', '0', 'abc']) {
      expect(
        dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: zla }).success,
        `dodaj: ${zla}`,
      ).toBe(false);
      expect(
        aktualizujTreningSchema.safeParse({ ...bazowy, czas_trwania_min: zla }).success,
        `aktualizuj: ${zla}`,
      ).toBe(false);
    }
    expect(dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: 120 }).success).toBe(false);
    expect(dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: 45 }).success).toBe(false);
    expect(dodajTreningSchema.safeParse({ ...bazowy, czas_trwania_min: -10 }).success).toBe(false);
  });

  it('schemat edycji przyjmuje ten sam zestaw wartości', () => {
    const wynik = aktualizujTreningSchema.safeParse({ ...bazowy, czas_trwania_min: '75' });
    expect(wynik.success).toBe(true);
    if (wynik.success) expect(wynik.data.czas_trwania_min).toBe(75);

    const brak = aktualizujTreningSchema.safeParse(bazowy);
    expect(brak.success).toBe(true);
    if (brak.success) expect(brak.data.czas_trwania_min).toBeNull();
  });
});
