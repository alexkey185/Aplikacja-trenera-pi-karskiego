import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  FILTR_OBIEKTOW_WSZYSTKIE,
  KOMUNIKAT_DUPLIKATU_OBIEKTU,
  filtrujObiekty,
  filtrujObiektyDruzyny,
  normalizujFiltrObiektow,
  podsumujDodawanieObiektu,
  posortujObiekty,
  rozwiazMiejsceWydarzenia,
  wpiszMiejsce,
  wybierzObiekt,
  wyczyscMiejsce,
} from './obiekty';
import {
  aktualizujTreningSchema,
  dodajTreningSchema,
  obiektDodajSchema,
  obiektSchema,
} from './schemas';

const czytaj = (...czesci: string[]) => readFileSync(join(process.cwd(), ...czesci), 'utf8');

// UUID-y w wersji 4 (wariant RFC 4122) — `z.string().uuid()` w Zod 4 odrzuca
// ciągi typu `11111111-1111-1111-…`, bo nie mają poprawnego wariantu.
const DRUZYNA = '11111111-1111-4111-8111-111111111111';
const OBIEKT = {
  id: '22222222-2222-4222-8222-222222222222',
  nazwa: 'Boisko Orlik',
  druzyna_id: DRUZYNA,
};

describe('obiektDodajSchema — drużyny akcji masowej', () => {
  it('wymaga co najmniej jednej drużyny', () => {
    expect(obiektDodajSchema.safeParse({ nazwa: 'Orlik', druzyna_ids: [] }).success).toBe(false);
    expect(
      obiektDodajSchema.safeParse({ nazwa: 'Orlik', druzyna_ids: [DRUZYNA] }).success,
    ).toBe(true);
    expect(obiektDodajSchema.safeParse({ nazwa: 'Orlik' }).success).toBe(false);
  });

  it('odrzuca śmieci w liście drużyn i usuwa powtórzenia', () => {
    expect(
      obiektDodajSchema.safeParse({ nazwa: 'Orlik', druzyna_ids: ['nie-uuid'] }).success,
    ).toBe(false);
    const wynik = obiektDodajSchema.parse({
      nazwa: 'Orlik',
      druzyna_ids: [DRUZYNA, DRUZYNA, OBIEKT.id],
    });
    expect(wynik.druzyna_ids).toEqual([DRUZYNA, OBIEKT.id]);
  });
});

describe('obiektSchema', () => {
  it('przycina nazwę i przyjmuje minimalny obiekt', () => {
    const wynik = obiektSchema.safeParse({ nazwa: '  Orlik  ' });
    expect(wynik.success).toBe(true);
    expect(wynik.data?.nazwa).toBe('Orlik');
    expect(wynik.data?.adres ?? null).toBeNull();
    expect(wynik.data?.maps_url ?? null).toBeNull();
    expect(wynik.data?.czy_domowy).toBe(false);
  });

  it('pilnuje długości nazwy (2–80 znaków po przycięciu spacji)', () => {
    expect(obiektSchema.safeParse({ nazwa: ' a ' }).success).toBe(false);
    expect(obiektSchema.safeParse({ nazwa: 'a'.repeat(80) }).success).toBe(true);
    expect(obiektSchema.safeParse({ nazwa: 'a'.repeat(81) }).success).toBe(false);
  });

  it('pilnuje limitów adresu i notatek', () => {
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', adres: 'a'.repeat(200) }).success).toBe(true);
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', adres: 'a'.repeat(201) }).success).toBe(false);
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', notatki: 'a'.repeat(500) }).success).toBe(true);
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', notatki: 'a'.repeat(501) }).success).toBe(false);
  });

  it('maps_url przyjmuje wyłącznie https://', () => {
    expect(
      obiektSchema.safeParse({ nazwa: 'Orlik', maps_url: 'https://maps.app.goo.gl/abc' }).success,
    ).toBe(true);
    expect(
      obiektSchema.safeParse({ nazwa: 'Orlik', maps_url: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      obiektSchema.safeParse({ nazwa: 'Orlik', maps_url: 'http://maps.google.com/?q=Orlik' })
        .success,
    ).toBe(false);
    // Pusty string z formularza = brak linku, nie błąd.
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', maps_url: '  ' }).success).toBe(true);
  });

  it('czy_domowy czyta też wartość z checkboxa („true”/„false”)', () => {
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', czy_domowy: 'true' }).data?.czy_domowy).toBe(
      true,
    );
    expect(obiektSchema.safeParse({ nazwa: 'Orlik', czy_domowy: 'false' }).data?.czy_domowy).toBe(
      false,
    );
  });
});

describe('rozwiazMiejsceWydarzenia — para (obiekt_id, miejsce)', () => {
  it('wybrany obiekt z tej drużyny zapisuje obiekt_id i kanoniczną nazwę', () => {
    const wynik = rozwiazMiejsceWydarzenia({
      obiektId: OBIEKT.id,
      obiekt: OBIEKT,
      // Tekst w polu mógł zostać nadpisany ręcznie — liczy się nazwa obiektu.
      miejsce: 'boisko orlik (stara nazwa)',
      druzynaId: DRUZYNA,
    });
    expect(wynik).toEqual({ ok: true, obiekt_id: OBIEKT.id, miejsce: 'Boisko Orlik' });
  });

  it('bez obiektu zapisuje własny tekst i obiekt_id = null', () => {
    const wynik = rozwiazMiejsceWydarzenia({
      obiektId: null,
      obiekt: null,
      miejsce: '  Boisko przy szkole  ',
      druzynaId: DRUZYNA,
    });
    expect(wynik).toEqual({ ok: true, obiekt_id: null, miejsce: 'Boisko przy szkole' });
  });

  it('puste miejsce bez obiektu daje null (a nie pusty string)', () => {
    expect(
      rozwiazMiejsceWydarzenia({ obiektId: '', miejsce: '   ', druzynaId: DRUZYNA }),
    ).toEqual({ ok: true, obiekt_id: null, miejsce: null });
  });

  it('odrzuca obiekt z innej drużyny', () => {
    const wynik = rozwiazMiejsceWydarzenia({
      obiektId: OBIEKT.id,
      obiekt: { ...OBIEKT, druzyna_id: '33333333-3333-3333-3333-333333333333' },
      miejsce: 'Boisko Orlik',
      druzynaId: DRUZYNA,
    });
    expect(wynik).toEqual({ ok: false, blad: 'Wybrany obiekt nie należy do tej drużyny.' });
  });

  it('odrzuca obiekt, którego nie ma w bazie (np. usunięty w międzyczasie)', () => {
    const wynik = rozwiazMiejsceWydarzenia({
      obiektId: OBIEKT.id,
      obiekt: null,
      miejsce: 'Boisko Orlik',
      druzynaId: DRUZYNA,
    });
    expect(wynik.ok).toBe(false);
  });
});

describe('stan pola „Miejsce” w formularzu', () => {
  it('wybór obiektu ustawia tekst i obiektId', () => {
    expect(wybierzObiekt({ id: 'abc', nazwa: 'Boisko Orlik' })).toEqual({
      tekst: 'Boisko Orlik',
      obiektId: 'abc',
    });
  });

  it('ręczna edycja choćby jednego znaku zeruje obiektId', () => {
    expect(wpiszMiejsce('Boisko Orlik 2').obiektId).toBeNull();
    expect(wpiszMiejsce('Boisko Orli')).toEqual({ tekst: 'Boisko Orli', obiektId: null });
  });

  it('„×” czyści tekst i powiązanie', () => {
    expect(wyczyscMiejsce()).toEqual({ tekst: '', obiektId: null });
  });
});

describe('sortowanie i filtrowanie obiektów', () => {
  const obiekty = [
    { id: '1', nazwa: 'Hala Sportowa', adres: 'ul. Żoliborska 3', czy_domowy: false },
    { id: '2', nazwa: 'Boisko Orlik', adres: 'ul. Sportowa 1', czy_domowy: true },
    { id: '3', nazwa: 'Boisko AWF', adres: null, czy_domowy: false },
  ];

  it('obiekt domowy idzie na górę, potem alfabetycznie', () => {
    expect(posortujObiekty(obiekty).map((o) => o.nazwa)).toEqual([
      'Boisko Orlik',
      'Boisko AWF',
      'Hala Sportowa',
    ]);
  });

  it('filtruje po nazwie i adresie, bez wielkości liter i polskich znaków', () => {
    expect(filtrujObiekty(obiekty, 'orlik').map((o) => o.id)).toEqual(['2']);
    expect(filtrujObiekty(obiekty, 'zoliborska').map((o) => o.id)).toEqual(['1']);
    expect(filtrujObiekty(obiekty, '').length).toBe(3);
    expect(filtrujObiekty(obiekty, 'mecz wyjazdowy').length).toBe(0);
  });
});

describe('obiekt_id w schematach wydarzenia', () => {
  const wydarzenie = {
    data: '2027-01-10',
    godzina: '18:00',
    typ: 'trening',
    miejsce: 'Boisko Orlik',
  };

  it('pusty string z formularza mapuje się na null (własny tekst)', () => {
    expect(dodajTreningSchema.parse({ ...wydarzenie, obiekt_id: '' }).obiekt_id).toBeNull();
    expect(dodajTreningSchema.parse(wydarzenie).obiekt_id).toBeNull();
    expect(aktualizujTreningSchema.parse({ ...wydarzenie, obiekt_id: '  ' }).obiekt_id).toBeNull();
  });

  it('poprawny UUID przechodzi, śmieć jest odrzucony', () => {
    expect(
      dodajTreningSchema.parse({ ...wydarzenie, obiekt_id: OBIEKT.id }).obiekt_id,
    ).toBe(OBIEKT.id);
    expect(
      aktualizujTreningSchema.safeParse({ ...wydarzenie, obiekt_id: 'nie-uuid' }).success,
    ).toBe(false);
  });
});

describe('uprawnienia i baza obiektów (strażnicy źródła)', () => {
  it('migracja: polityki zapisu tylko dla kierownika, odczyt także dla rodzica', () => {
    const sql = czytaj('supabase', 'migrations', '20270101140000_obiekty.sql');
    // Zapis: wyłącznie team_role_is_manager (właściciel + admin).
    expect(sql).toContain('obiekty_insert_kierownik');
    expect(sql).toContain('obiekty_update_kierownik');
    expect(sql).toContain('obiekty_delete_kierownik');
    expect(sql).toContain('WITH CHECK (public.team_role_is_manager(druzyna_id))');
    expect(sql).toContain('USING (public.team_role_is_manager(druzyna_id))');
    // Odczyt: kadra + rodzic (team_role_is_member NIE obejmuje roli 'rodzic').
    expect(sql).toContain('public.team_role_is_member(druzyna_id)');
    expect(sql).toContain('public.parent_has_team(druzyna_id)');
    // Unikalność nazwy bez wielkości liter i spacji.
    expect(sql).toContain('lower(trim(nazwa))');
    expect(sql).toContain('NOTIFY pgrst');
  });

  it('akcje obiektów wymagają roli admin w KAŻDEJ drużynie i mają rate limit', () => {
    const akcje = czytaj('lib', 'obiekty-akcje.ts');
    // Rola sprawdzana w pętli po wszystkich drużynach z `druzyna_ids` — trener
    // i rodzic nie mają prawa zapisu, a dopisanie obcej drużyny kończy akcję.
    expect(akcje).toContain('for (const druzynaId of druzyny)');
    expect(akcje).toContain("requireTeamRole(druzynaId, ['admin'])");
    expect(akcje).toContain('enforceRateLimit');
    expect(akcje).toContain("blad?.code === '23505'");
    expect(akcje).toContain("error?.code === '23505'");
    // Zdarzenia obiektów trafiają do dziennika zmian z `druzyna_id` w details.
    expect(akcje).toContain("p_action: action");
    expect(akcje).toContain("'create_obiekt'");
    expect(akcje).toContain("'update_obiekt'");
    expect(akcje).toContain("'delete_obiekt'");
  });

  it('formularz wydarzenia używa comboboxa, a trener nie widzi linku do obiektów', () => {
    const pole = czytaj('components', 'PoleMiejsca.tsx');
    expect(pole).not.toContain('<datalist');
    expect(pole).toContain('role="combobox"');
    expect(pole).toContain('name="obiekt_id"');
    expect(pole).toContain('Zarządzaj obiektami');
    expect(pole).toContain('text-base md:text-sm');

    const stronaNowy = czytaj('app', '(app)', 'kalendarz', 'nowy', 'page.tsx');
    expect(stronaNowy).toContain("rola === 'admin'");
    // Skrót prowadzi do zakładki „Obiekty” modułu Klub z filtrem drużyny.
    expect(stronaNowy).toContain('/klub?tab=obiekty&druzyna=');
    expect(stronaNowy).not.toContain('/druzyny/${druzynaId}/obiekty');

    const stronaEdycji = czytaj('app', '(app)', 'kalendarz', '[id]', 'edytuj', 'page.tsx');
    expect(stronaEdycji).toContain('/klub?tab=obiekty&druzyna=');
  });
});

describe('masowe dodawanie obiektu — podsumowanie (duplikaty per drużyna)', () => {
  it('jedna drużyna i duplikat nazwy → czytelny błąd', () => {
    expect(podsumujDodawanieObiektu({ dodano: 0, pominieto: 1 })).toEqual({
      ok: false,
      error: KOMUNIKAT_DUPLIKATU_OBIEKTU,
    });
  });

  it('wiele drużyn i same duplikaty → błąd „istnieje już we wszystkich”', () => {
    const wynik = podsumujDodawanieObiektu({ dodano: 0, pominieto: 3 });
    expect(wynik.ok).toBe(false);
    expect('error' in wynik && wynik.error).toContain('wszystkich wybranych drużynach (3)');
  });

  it('duplikat w jednej drużynie nie blokuje zapisu do pozostałych', () => {
    expect(podsumujDodawanieObiektu({ dodano: 1, pominieto: 1 })).toEqual({
      ok: true,
      message: 'Obiekt dodany do 1 drużyny, pominięto 1 (taka nazwa już istnieje).',
      dodano: 1,
      pominieto: 1,
    });
  });

  it('bez duplikatów zwraca samo potwierdzenie', () => {
    expect(podsumujDodawanieObiektu({ dodano: 1, pominieto: 0 })).toEqual({
      ok: true,
      message: 'Obiekt dodany.',
      dodano: 1,
      pominieto: 0,
    });
    expect(podsumujDodawanieObiektu({ dodano: 2, pominieto: 0 })).toEqual({
      ok: true,
      message: 'Obiekt dodany do 2 drużyn.',
      dodano: 2,
      pominieto: 0,
    });
  });
});

describe('lista obiektów w zakładce Klub — filtr drużyny', () => {
  const obiekty = [
    { id: 'a', nazwa: 'Boisko Orlik', druzyna_id: DRUZYNA, czy_domowy: true },
    { id: 'b', nazwa: 'Hala AWF', druzyna_id: DRUZYNA, czy_domowy: false },
    { id: 'c', nazwa: 'Boisko szkolne', druzyna_id: OBIEKT.id, czy_domowy: false },
  ];

  it('„wszystkie zarządzane” pokazuje obiekty każdej drużyny', () => {
    // Domowy na górze, dalej alfabetycznie: „Boisko szkolne” < „Hala AWF”.
    expect(filtrujObiektyDruzyny(obiekty, FILTR_OBIEKTOW_WSZYSTKIE).map((o) => o.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });

  it('filtr drużyny zawęża listę i zostawia sortowanie (domowy, potem alfabetycznie)', () => {
    expect(filtrujObiektyDruzyny(obiekty, DRUZYNA).map((o) => o.id)).toEqual(['a', 'b']);
    expect(filtrujObiektyDruzyny(obiekty, OBIEKT.id).map((o) => o.id)).toEqual(['c']);
  });

  it('?druzyna= z adresu: obca drużyna i śmieć wracają do „wszystkie”', () => {
    expect(normalizujFiltrObiektow(DRUZYNA, [DRUZYNA, OBIEKT.id])).toBe(DRUZYNA);
    expect(normalizujFiltrObiektow(OBIEKT.id, [DRUZYNA])).toBe(FILTR_OBIEKTOW_WSZYSTKIE);
    expect(normalizujFiltrObiektow('nie-uuid', [DRUZYNA])).toBe(FILTR_OBIEKTOW_WSZYSTKIE);
    expect(normalizujFiltrObiektow(undefined, [DRUZYNA])).toBe(FILTR_OBIEKTOW_WSZYSTKIE);
    expect(normalizujFiltrObiektow([DRUZYNA, OBIEKT.id], [DRUZYNA])).toBe(DRUZYNA);
  });
});

describe('zakładka „Obiekty” w module Klub — dostęp i brak osobnej podstrony', () => {
  it('trener bez roli kierownika i rodzic nie wchodzą do /klub (przekierowanie)', () => {
    const strona = czytaj('app', '(app)', 'klub', 'page.tsx');
    expect(strona).toContain('if (!czyKierownik)');
    expect(strona).toContain("redirect('/dashboard')");
    expect(strona).toContain("redirect('/rodzic')");
    // Lista obiektów jest zawężona do drużyn, którymi użytkownik zarządza.
    expect(strona).toContain('pobierzObiektyDruzyn(supabase, druzynaIds)');
    expect(strona).toContain(
      'normalizujFiltrObiektow(params.druzyna, druzynaIds)',
    );
  });

  it('zarządzanie obiektami mieszka w zakładce Klub, a nie na /druzyny/[id]/obiekty', () => {
    const zakladka = czytaj('app', '(app)', 'klub', 'ObiektyKlubu.tsx');
    expect(zakladka).toContain("dodajObiekt({ druzyna_ids: [...wybraneDruzyny], ...pola })");
    expect(zakladka).toContain('edytujObiekt({ id: String(formularz), ...pola })');
    expect(zakladka).toContain('usunObiekt(doUsuniecia.id)');
    // Pola formularza bez auto-zoomu na iOS (16 px) i bez poziomu przewijania.
    expect(zakladka).toContain('text-base md:text-sm');
    expect(zakladka).toContain('min-h-11');
    // Linki do map wyłącznie https + noopener.
    expect(zakladka).toContain('rel="noopener noreferrer"');
    expect(zakladka).toContain('^https:\\/\\/');

    const edycjaDruzyny = czytaj('app', '(app)', 'druzyny', '[id]', 'edytuj', 'page.tsx');
    expect(edycjaDruzyny).not.toContain('/obiekty');
  });
});
