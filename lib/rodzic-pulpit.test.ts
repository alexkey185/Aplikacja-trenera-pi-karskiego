import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik pulpitu rodzica — dwie uwagi z testów z trenerem:
 *
 *  1. powitanie BEZ imienia: konta rodziców często mają w profilu „tata” czy
 *     „mama” i pulpit witał „Cześć, tata!”, co brzmiało jak pomyłka,
 *  2. powody nieobecności są widoczne tylko przy „Nieobecny” — po kliknięciu
 *     „Obecny” panel powodów musi zniknąć (wcześniej zostawał otwarty, bo stan
 *     `powodyOtwarte` nie był powiązany z wybranym statusem).
 *
 * Statyczne czytanie źródeł, bo vitest chodzi bez DOM — jak w
 * `lib/obecnosc-naglowek.test.ts`.
 */

const rodzic = join('app', '(rodzic)', 'rodzic');
const pulpit = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const szybka = readFileSync(join(rodzic, 'ObecnoscSzybka.tsx'), 'utf8');

describe('pulpit rodzica', () => {
  it('wita samym „Cześć!”, bez imienia z profilu', () => {
    expect(pulpit).toMatch(/>\s*Cześć!\s*<\/h1>/);
    // Żadnego doklejania imienia ani czytania metadanych na tym ekranie.
    expect(pulpit).not.toMatch(/Cześć\{/);
    expect(pulpit).not.toContain('daneProfilu');
  });

  it('panel powodów znika po wybraniu obecności', () => {
    expect(szybka).toMatch(/\{powodyOtwarte && !obecny && \(/);
    expect(szybka).toMatch(/aria-expanded=\{powodyOtwarte && !obecny\}/);
  });

  it('powód nadal jest wymagany przy nieobecności', () => {
    // Zawężenie panelu nie może zabrać samego wyboru powodu.
    expect(szybka).toContain('POWODY_NIEOBECNOSCI.map');
    expect(szybka).toMatch(/name="powod"/);
  });
});
