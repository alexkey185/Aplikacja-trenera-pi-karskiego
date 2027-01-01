import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  KOMUNIKAT_OGOLNY,
  KOMUNIKAT_WERYFIKACJI,
  getErrorMessage,
  kodDiagnostyczny,
  mapKnownError,
  translateUrlError,
} from './errors';

/**
 * Ten moduł jest ostatnią linią przed interfejsem: cokolwiek zwróci, wyląduje
 * w toaście, na ekranie błędu albo w `?error=` w adresie. Testy pilnują więc
 * przede wszystkim tego, że **surowy tekst z bazy nie wychodzi na zewnątrz**
 * (nazwy tabel, kolumn, ograniczeń), a rozpoznane błędy dalej mają swoje
 * polskie komunikaty.
 */

afterEach(() => {
  vi.restoreAllMocks();
});

describe('mapKnownError', () => {
  it('rozpoznaje błędy logowania po treści i po kodzie', () => {
    expect(mapKnownError({ message: 'Invalid login credentials' })).toBe(
      'Nieprawidłowy email lub hasło'
    );
    expect(mapKnownError({ code: 'invalid_credentials' })).toBe('Nieprawidłowy email lub hasło');
  });

  it('rozpoznaje naruszenie unikalności i klucz obcy', () => {
    expect(mapKnownError({ code: '23505', message: 'duplicate key value violates unique constraint' })).toBe(
      'Taki wpis już istnieje'
    );
    expect(mapKnownError({ message: 'insert or update violates foreign key constraint' })).toBe(
      'Nie można wykonać - powiązane dane nie istnieją'
    );
  });

  it('rozpoznaje błędy logowania Google (flow_state_not_found, podwójny kod)', () => {
    expect(mapKnownError({ code: 'flow_state_not_found' })).toBe(
      'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie'
    );
    expect(
      mapKnownError({
        message: 'invalid flow state: flow state not found',
      })
    ).toBe('Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie');
    expect(mapKnownError({ code: 'invalid_grant', message: 'code already used' })).toBe(
      'Kod logowania został już użyty lub wygasł. Zaloguj się ponownie'
    );
  });

  it('rozpoznaje niezgodny schemat bazy (42703, PGRST205) i nie wypuszcza SQL', () => {
    const kolumna = mapKnownError({
      code: '42703',
      message: 'column treningi.obiekt_id does not exist',
    });

    expect(kolumna).toBe('Funkcja jest chwilowo niedostępna. Spróbuj ponownie za chwilę.');
    expect(kolumna).not.toContain('treningi');
    expect(kolumna).not.toContain('42703');

    expect(
      mapKnownError({
        code: 'PGRST205',
        message: "Could not find the table 'public.obiekty' in the schema cache",
      })
    ).toBe('Funkcja jest chwilowo niedostępna. Spróbuj ponownie za chwilę.');
  });

  it('nieznany błąd to `null`, a nie surowy tekst', () => {
    expect(mapKnownError({ message: 'invalid input syntax for type uuid: "abc"' })).toBeNull();
    expect(mapKnownError(new Error('cokolwiek'))).toBeNull();
    expect(mapKnownError(null)).toBeNull();
  });
});

describe('getErrorMessage', () => {
  it('przepuszcza komunikaty, które znamy', () => {
    expect(getErrorMessage({ message: 'Email not confirmed' })).toBe(
      'Najpierw potwierdź swój email (sprawdź skrzynkę)'
    );
    expect(getErrorMessage('fetch failed')).toBe('Błąd połączenia. Sprawdź internet');
    expect(
      getErrorMessage({ code: '42703', message: 'column treningi.obiekt_id does not exist' })
    ).toBe('Funkcja jest chwilowo niedostępna. Spróbuj ponownie za chwilę.');
  });

  it('nie pokazuje nazw tabel z bazy (RLS, brak relacji)', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bladRls = {
      code: '42501',
      message: 'new row violates row-level security policy for table "druzyny"',
    };

    const komunikat = getErrorMessage(bladRls);

    expect(komunikat).toBe(KOMUNIKAT_OGOLNY);
    expect(komunikat).not.toContain('druzyny');
    expect(komunikat).not.toContain('row-level');
  });

  it('zostawia ślad w konsoli, żeby dało się to zdiagnozować', () => {
    const konsola = vi.spyOn(console, 'error').mockImplementation(() => {});

    getErrorMessage({ message: 'internal error in query planner for public.druzyny' });

    expect(konsola).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(konsola.mock.calls[0])).toContain('public.druzyny');
  });

  it('nie loguje, gdy błąd jest znany albo w ogóle go nie ma', () => {
    const konsola = vi.spyOn(console, 'error').mockImplementation(() => {});

    getErrorMessage({ message: 'timeout' });
    expect(getErrorMessage(null)).toBe(KOMUNIKAT_OGOLNY);
    expect(getErrorMessage(undefined)).toBe(KOMUNIKAT_OGOLNY);
    expect(getErrorMessage('')).toBe(KOMUNIKAT_OGOLNY);

    expect(konsola).not.toHaveBeenCalled();
  });
});

describe('kodDiagnostyczny', () => {
  it('przepuszcza zwarty kod, który da się podać w zgłoszeniu', () => {
    expect(kodDiagnostyczny('otp_expired')).toBe('otp_expired');
    expect(kodDiagnostyczny('  Access_Denied ')).toBe('access_denied');
  });

  it('odrzuca prozę z bazy, zbyt długie i puste wartości', () => {
    expect(kodDiagnostyczny('relation "public.zawodnicy" does not exist')).toBeNull();
    expect(kodDiagnostyczny('%E0%A4%A')).toBeNull();
    expect(kodDiagnostyczny('a'.repeat(41))).toBeNull();
    expect(kodDiagnostyczny(null)).toBeNull();
    expect(kodDiagnostyczny('')).toBeNull();
  });
});

describe('translateUrlError', () => {
  it('tłumaczy znane kody z adresu', () => {
    expect(translateUrlError('access_denied')).toBe('Dostęp został zablokowany');
    expect(translateUrlError('no_token_hash_or_type')).toBe(
      'Brak wymaganych danych w linku weryfikacyjnym'
    );
  });

  it('tłumaczy kody OAuth z /auth/callback na konkretne komunikaty', () => {
    expect(translateUrlError('flow_state_not_found')).toBe(
      'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie'
    );
    expect(translateUrlError('invalid flow state')).toBe(
      'Sesja logowania przez Google wygasła lub została przerwana. Spróbuj zalogować się ponownie'
    );
    expect(translateUrlError('oauth_code_already_used')).toBe(
      'Kod logowania został już użyty lub wygasł. Zaloguj się ponownie'
    );
    expect(translateUrlError('brak kodu autoryzacji')).toBe(
      'Brak kodu autoryzacji. Spróbuj zalogować się ponownie'
    );
  });

  it('nie wypisuje surowego tekstu z adresu', () => {
    const komunikat = translateUrlError('syntax error at or near "public.zawodnicy"');

    expect(komunikat).toBe(KOMUNIKAT_WERYFIKACJI);
    expect(komunikat).not.toContain('zawodnicy');
  });

  it('urwane kodowanie w adresie nie wywala ekranu błędu', () => {
    expect(() => translateUrlError('%E0%A4%A')).not.toThrow();
    expect(translateUrlError('%E0%A4%A')).toBe(KOMUNIKAT_WERYFIKACJI);
  });

  it('brak parametru to własny komunikat', () => {
    expect(translateUrlError(null)).toBe('Wystąpił nieznany błąd');
    expect(translateUrlError('')).toBe('Wystąpił nieznany błąd');
  });
});
