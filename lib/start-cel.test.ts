import { describe, expect, it } from 'vitest';
import {
  CEL_STARTU_DOMYSLNY,
  CEL_STARTU_RODZIC,
  NAZWA_CIASTECZKA_PANELU,
  SKRYPT_PRZEKIEROWANIA_STARTU,
  wartoscCiasteczkaPanelu,
  wybierzCelStartu,
} from './start-cel';

/**
 * Wybór panelu dla przekierowania ze `/start`.
 *
 * Hint z ciasteczka jest wyłącznie podpowiedzią UX (rodzic nie płaci za
 * `307 /dashboard → /rodzic`), więc każda niepewna wartość musi spadać na
 * bezpieczny domyślny Pulpit — nigdy na cokolwiek spoza dwóch dozwolonych tras.
 */

describe('wybierzCelStartu', () => {
  it('rodzic z hintem trafia prosto na /rodzic', () => {
    expect(wybierzCelStartu('/rodzic')).toBe(CEL_STARTU_RODZIC);
  });

  it('trener i brak ciasteczka → /dashboard', () => {
    expect(wybierzCelStartu('/dashboard')).toBe(CEL_STARTU_DOMYSLNY);
    expect(wybierzCelStartu(null)).toBe(CEL_STARTU_DOMYSLNY);
    expect(wybierzCelStartu(undefined)).toBe(CEL_STARTU_DOMYSLNY);
    expect(wybierzCelStartu('')).toBe(CEL_STARTU_DOMYSLNY);
  });

  it('nieznana wartość nie prowadzi w nieznane miejsce', () => {
    for (const smiec of ['/admin', 'rodzic', '/rodzic/kalendarz', 'https://zly.example', 'null']) {
      expect(wybierzCelStartu(smiec)).toBe(CEL_STARTU_DOMYSLNY);
    }
  });
});

describe('wartoscCiasteczkaPanelu', () => {
  it('panel rodzica (także podstrony) zapisuje /rodzic', () => {
    expect(wartoscCiasteczkaPanelu('/rodzic')).toBe(CEL_STARTU_RODZIC);
    expect(wartoscCiasteczkaPanelu('/rodzic/kalendarz')).toBe(CEL_STARTU_RODZIC);
    expect(wartoscCiasteczkaPanelu('/rodzic/ustawienia')).toBe(CEL_STARTU_RODZIC);
  });

  it('panel trenera i nieznane ścieżki zapisują /dashboard', () => {
    expect(wartoscCiasteczkaPanelu('/dashboard')).toBe(CEL_STARTU_DOMYSLNY);
    expect(wartoscCiasteczkaPanelu('/kalendarz')).toBe(CEL_STARTU_DOMYSLNY);
    expect(wartoscCiasteczkaPanelu(null)).toBe(CEL_STARTU_DOMYSLNY);
  });

  it('nie myli prefiksu /rodzicxxx z panelem rodzica', () => {
    expect(wartoscCiasteczkaPanelu('/rodzice')).toBe(CEL_STARTU_DOMYSLNY);
  });
});

describe('inline skrypt /start', () => {
  it('czyta ciasteczko i przechodzi na wybrany panel (domyślnie Pulpit)', () => {
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain(NAZWA_CIASTECZKA_PANELU);
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain('/rodzic');
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain('/dashboard');
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain('location.replace(cel())');
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain("location.pathname!==('/start')");
  });

  it('jest czystym JS-em bez Reacta i bez `eval`', () => {
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).not.toContain('import ');
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).not.toContain('eval(');
    // Regex ciasteczka nie może się rozjechać w stringu (podwójny backslash).
    expect(SKRYPT_PRZEKIEROWANIA_STARTU).toContain('(?:^|;\\s*)');
  });
});
