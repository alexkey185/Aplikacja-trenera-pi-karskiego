import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik jednego źródła prawdy dla profilu użytkownika.
 *
 * Do 2026-12-08 istniały dwie akcje zapisu (`lib/profil-akcje.ts` i starsza
 * `zaktualizujProfil` w `app/(app)/profil/actions.ts`) oraz dwa formularze
 * (wspólny `components/ProfilForm.tsx` i lokalny duplikat przy `/profil`).
 * Skutek: poprawka pola „Imię” musiała trafić w dwa miejsca, a `/profil`
 * rewalidował inne trasy niż `/ustawienia`. Tego nie złapie ani `tsc`, ani
 * żaden test jednostkowy akcji serwerowej (potrzebowałby żywej bazy), więc —
 * jak w `lib/start-splash.test.ts` — pilnujemy **źródeł**:
 *
 *  1. nie ma drugiej akcji zapisu ani drugiego formularza,
 *  2. `DeleteAccountButton` (w `components/`) nie importuje nic z wnętrza trasy,
 *  3. trzy ekrany z formularzem używają tego samego komponentu,
 *  4. zapis odświeża trasy obu paneli (trener + rodzic).
 *
 * Test jest statyczny i celowo nie dotyka Supabase — chodzi o układ modułów,
 * nie o zachowanie `updateUser`.
 */

const KORZEN = process.cwd();
const plik = (...czesci: string[]) => join(KORZEN, ...czesci);
const czytaj = (...czesci: string[]) => readFileSync(plik(...czesci), 'utf8');

const AKCJA_PROFILU = ['lib', 'profil-akcje.ts'] as const;
const AKCJA_KONTA = ['lib', 'konto-akcje.ts'] as const;
const FORMULARZ = ['components', 'ProfilForm.tsx'] as const;
const PRZYCISK_USUN = ['components', 'DeleteAccountButton.tsx'] as const;

/** Ekrany, na których stoi formularz profilu: trener + rodzic. */
const EKRANY = [
  ['app', '(app)', 'profil', 'page.tsx'],
  ['app', '(app)', 'ustawienia', 'page.tsx'],
  ['app', '(rodzic)', 'rodzic', 'ustawienia', 'page.tsx'],
] as const;

describe('profil użytkownika — jedno źródło prawdy', () => {
  it('nie ma drugiej akcji zapisu profilu ani drugiego formularza', () => {
    // Powrót któregokolwiek z tych plików oznacza cofnięcie scalenia z §5
    // w `09-znane-rozbieznosci.md`.
    expect(existsSync(plik('app', '(app)', 'profil', 'actions.ts'))).toBe(false);
    expect(existsSync(plik('app', '(app)', 'profil', 'ProfilForm.tsx'))).toBe(false);
    expect(existsSync(plik(...AKCJA_PROFILU))).toBe(true);
  });

  it('formularz korzysta ze wspólnej akcji, a nie z pliku wewnątrz trasy', () => {
    const zrodlo = czytaj(...FORMULARZ);

    expect(zrodlo).toContain("from '@/lib/profil-akcje'");
    expect(zrodlo).toContain('aktualizujProfil');
    expect(zrodlo).not.toContain("from '@/app/");
  });

  it('usuwanie konta leży w lib/, obok pozostałych akcji współdzielonych', () => {
    const akcja = czytaj(...AKCJA_KONTA);
    const przycisk = czytaj(...PRZYCISK_USUN);

    expect(akcja).toContain("'use server'");
    expect(akcja).toContain('auth.admin.deleteUser');
    // Konto demo jest wspólne — ten warunek nie może zniknąć przy refaktorze.
    expect(akcja).toContain('Konto demonstracyjne jest wspólne');

    expect(przycisk).toContain("from '@/lib/konto-akcje'");
    expect(przycisk).not.toContain("from '@/app/");
  });

  it('wszystkie ekrany z formularzem profilu używają jednego komponentu', () => {
    for (const ekran of EKRANY) {
      const zrodlo = czytaj(...ekran);
      const nazwa = ekran.join('/');

      expect(zrodlo, `${nazwa}: brak importu wspólnego formularza`).toContain(
        "from '@/components/ProfilForm'",
      );
      expect(zrodlo, `${nazwa}: formularz nie jest renderowany`).toContain('<ProfilForm');
    }
  });

  it('zapis profilu odświeża trasy obu paneli', () => {
    const zrodlo = czytaj(...AKCJA_PROFILU);

    for (const trasa of [
      '/ustawienia',
      '/profil',
      '/dashboard',
      '/kadra',
      '/kalendarz',
      '/rodzic',
      '/rodzic/ustawienia',
    ]) {
      expect(zrodlo, `brak revalidatePath('${trasa}')`).toContain(`revalidatePath('${trasa}')`);
    }
  });

  it('ekrany czytają imię i nazwisko przez daneProfilu(), nie wprost z metadanych', () => {
    // Rejestracja zbiera JEDNO pole „Imię i nazwisko” i zapisuje `full_name`.
    // Bezpośredni odczyt `user_metadata.imie` zostawiał więc puste pola
    // w ustawieniach rodzica (i gołe „Cześć!” na jego pulpicie).
    for (const ekran of EKRANY) {
      const zrodlo = czytaj(...ekran);
      const nazwa = ekran.join('/');

      expect(zrodlo, `${nazwa}: brak importu daneProfilu`).toContain("from '@/lib/profil'");
      expect(zrodlo, `${nazwa}: nie używa daneProfilu()`).toContain('daneProfilu(');
      expect(zrodlo, `${nazwa}: czyta metadane po swojemu`).not.toMatch(
        /\.user_metadata\??\.(imie|nazwisko)/,
      );
    }
  });

  it('rejestracja zapisuje rozbity podział obok pełnego imienia', () => {
    // `full_name` zostaje dla ekranów, które pokazują pełne imię jednym ciągiem
    // (m.in. lista rodziców w karcie zawodnika), a `imie`/`nazwisko` od razu
    // trafiają do formularza profilu — bez czekania, aż ktoś je tam wpisze.
    const rejestracja = czytaj('app', 'auth', 'sign-up', 'page.tsx');

    expect(rejestracja).toContain("from '@/lib/profil'");
    expect(rejestracja).toContain('rozbijPelneImie(fullName)');
    expect(rejestracja).toMatch(/data: \{[\s\S]*imie,[\s\S]*nazwisko,/);
  });

  it('moduł z danymi profilu jest czysty — importuje go formularz w przeglądarce', () => {
    // `'server-only'` w `lib/profil.ts` wywaliłby budowanie formularza
    // rejestracji (`app/auth/sign-up/page.tsx` działa po stronie klienta).
    expect(czytaj('lib', 'profil.ts')).not.toContain("'server-only'");
  });
});
