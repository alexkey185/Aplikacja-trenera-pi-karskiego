import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { opisWersji } from './wersja';

/**
 * Stopka wersji czyta `package.json` i `VERCEL_GIT_COMMIT_SHA`. Test pilnuje,
 * że numer nie jest nigdzie wpisany z ręki (podbicie `version` w
 * `package.json` ma wystarczyć) i że brak zmiennej nie zostawia ogona `· `.
 */

describe('opisWersji', () => {
  it('bez commita pokazuje samą wersję z package.json', () => {
    expect(opisWersji({})).toBe(`v${pkg.version}`);
    expect(opisWersji({ VERCEL_GIT_COMMIT_SHA: '' })).toBe(`v${pkg.version}`);
    expect(opisWersji({ VERCEL_GIT_COMMIT_SHA: '   ' })).toBe(`v${pkg.version}`);
  });

  it('dokleja siedem pierwszych znaków SHA', () => {
    expect(opisWersji({ VERCEL_GIT_COMMIT_SHA: 'abcdef1234567890abcdef' })).toBe(
      `v${pkg.version} · abcdef1`,
    );
  });

  it('krótszy SHA zostaje bez dopełniania', () => {
    expect(opisWersji({ VERCEL_GIT_COMMIT_SHA: 'abc123' })).toBe(`v${pkg.version} · abc123`);
  });

  it('bierze commit przekazany przez workflow CLI jako APP_COMMIT_SHA', () => {
    // Produkcję wdraża `vercel deploy --prod` z workflow, więc
    // `VERCEL_GIT_COMMIT_SHA` nie istnieje — bez fallbacku stopka na produkcji
    // pokazywałaby samo `v0.1.0`.
    expect(opisWersji({ APP_COMMIT_SHA: 'b83db4d9d5f9f39bd5d17c84229a0e91bac6c3fe' })).toBe(
      `v${pkg.version} · b83db4d`,
    );
  });

  it('zmienna systemowa Vercela ma pierwszeństwo, a pusta nie blokuje fallbacku', () => {
    expect(
      opisWersji({ VERCEL_GIT_COMMIT_SHA: '93131bdffff', APP_COMMIT_SHA: 'b83db4dffff' }),
    ).toBe(`v${pkg.version} · 93131bd`);
    expect(opisWersji({ VERCEL_GIT_COMMIT_SHA: '  ', APP_COMMIT_SHA: 'b83db4dffff' })).toBe(
      `v${pkg.version} · b83db4d`,
    );
  });
});
