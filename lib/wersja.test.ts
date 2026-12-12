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
});
