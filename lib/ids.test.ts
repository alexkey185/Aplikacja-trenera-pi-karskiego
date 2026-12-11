import { describe, expect, it } from 'vitest';

import { czyUuid } from './ids';

/**
 * Ta funkcja stoi między przeglądarką a bazą: wszystko, co przejdzie, trafia
 * do zapytania jako `id`. Testy pilnują więc, że przepuszczamy wyłącznie
 * poprawny UUID — żadnych `undefined`, `null`, obiektów ani „1 OR 1=1”.
 */

describe('czyUuid', () => {
  it('przepuszcza poprawny UUID w obu wielkościach liter', () => {
    expect(czyUuid('123e4567-e89b-42d3-a456-426614174000')).toBe(true);
    expect(czyUuid('123E4567-E89B-42D3-A456-426614174000')).toBe(true);
  });

  it('odrzuca wszystko, co nie jest UUID-em', () => {
    for (const wartosc of [
      '',
      'undefined',
      'null',
      '123',
      '123e4567-e89b-42d3-a456-42661417400', // o jedną cyfrę za mało
      '123e4567-e89b-42d3-a456-4266141740000', // o jedną za dużo
      '123e4567e89b42d3a456426614174000', // bez myślników
      '1 OR 1=1',
      '123e4567-e89b-42d3-a456-42661417400g',
      null,
      undefined,
      42,
      {},
      ['123e4567-e89b-42d3-a456-426614174000'],
    ]) {
      expect(czyUuid(wartosc)).toBe(false);
    }
  });
});
