import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik nagłówka ekranu „Obecność” (`/kalendarz/[id]/obecnosc`).
 *
 * Ustalenie z trenerem: zamiast „2 / 7” (mianownik niejasny — 7 to liczba
 * WPISANYCH, a nie kadra) oraz linijki 10-px tekstu „obecnych · 5 nieob. ·
 * 8 do sprawdzenia”, ma być to samo, co na pulpicie:
 *   pigułka ✓ n │ ✗ n  +  osobny SZARY chip 🕐 n  +  procent z podpisem.
 *
 * Test czyta źródła, bo komponentów nie da się tu wyrenderować (vitest chodzi
 * w środowisku `node`, bez DOM). Chodzi o to, żeby kolejny refaktor nie cofnął
 * nagłówka do poprzedniej, nieczytelnej formy.
 */

const katalog = join('app', '(app)', 'kalendarz', '[id]', 'obecnosc');
const pasek = readFileSync(join(katalog, 'PasekFrekwencji.tsx'), 'utf8');
const form = readFileSync(join(katalog, 'ObecnoscForm.tsx'), 'utf8');

describe('nagłówek frekwencji na ekranie „Obecność”', () => {
  it('liczy frekwencję fajką i krzyżykiem, bez słownych skrótów', () => {
    expect(pasek).toMatch(/import \{ Check, Clock, X \} from 'lucide-react'/);
    // Zielona strzałka w górę sugerowała wzrost przy 29% frekwencji.
    expect(pasek).not.toMatch(/TrendingUp/);
    expect(form).not.toMatch(/TrendingUp/);
    // W komentarzu wolno przytoczyć stary zapis („5 nieob. · 8 do sprawdzenia”),
    // ale w JSX ma go nie być.
    expect(pasek.replace(/\/\*\*[\s\S]*?\*\//g, '')).not.toMatch(/nieob\.|do sprawdzenia/);
    // Stary zapis „2 / 7” — ukośnik bez jednostki.
    expect(pasek).not.toMatch(/>\s*\/\s*\{recordedCount\}/);
    expect(pasek).not.toMatch(/text-\[10px\]/);
  });

  it('formularz oddaje nagłówek komponentowi, żeby był jeden na cały ekran', () => {
    expect(form).toMatch(
      /<PasekFrekwencji obecny=\{stats\.obecny\} nieobecny=\{stats\.nieobecny\} total=\{total\} \/>/,
    );
  });

  it('pigułka i szary chip mówią to samo, co na pulpicie', () => {
    // Pigułka: zielona połowa z fajką, czerwona z krzyżykiem, cienki dzielnik.
    expect(pasek).toMatch(/bg-green-500\/10 px-2 py-1 text-ok-strong/);
    expect(pasek).toMatch(/bg-red-500\/10 px-2 py-1 text-danger-soft/);
    expect(pasek).toMatch(/h-3\.5 w-px self-center bg-line/);
    // Chip „jeszcze bez wpisu” jest SZARY — nie konkuruje z frekwencją.
    expect(pasek).toMatch(/bg-overlay-2 px-2 py-1[^"]*text-fg-muted/);
    expect(pasek).toMatch(/<Clock aria-hidden="true"/);
    // Puste połowy się nie renderują („✓ 0 │ ✗ 5” to szum).
    expect(pasek).toMatch(/recordedCount > 0 &&/);
    expect(pasek).toMatch(/obecny > 0 &&/);
  });

  it('procent ma podpis, a cyfry pełne zdania dla czytnika ekranu', () => {
    expect(pasek).toMatch(/aria-label=\{opisPigulki\}/);
    expect(pasek).toMatch(/aria-label=\{opisProcentu\}/);
    expect(pasek).toMatch(/role="img"/);
    expect(pasek).toMatch(/etykietaLicznika\('obecny', obecny\)/);
    expect(pasek).toMatch(/frekwencja \$\{procent\}% z \$\{recordedCount\} sprawdzonych/);
    expect(pasek).toMatch(/>\s*frekwencja\s*</);
    // Procent nadal liczony z wpisanych — zmiana semantyki byłaby zmianą danych.
    expect(pasek).toMatch(/obecny \/ recordedCount/);
  });

  it('pasek pokazuje proporcję obecni/nieobecni, więc jest dzielony na dwa kolory', () => {
    expect(pasek).toMatch(/from-green-500 to-green-400/);
    expect(pasek).toMatch(/from-red-500 to-red-400/);
    expect(pasek).toMatch(
      /wpisano <span className="font-bold text-fg">\{recordedCount\}<\/span> z \{total\}/,
    );
    expect(pasek).toMatch(/wszyscy sprawdzeni/);
  });
});
