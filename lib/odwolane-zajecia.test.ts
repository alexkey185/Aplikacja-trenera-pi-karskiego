import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy etapu 2 Sprintu B (odwołane zajęcia + push do rodziców).
 *
 * Komponentów i server actions nie da się tu wyrenderować (vitest w Node, bez
 * DOM), a regresja byłaby cicha: brak `odwolany` w zapytaniu albo brak blokady
 * deklaracji oznacza, że rodzic zgłasza obecność na zajęcia, które się nie
 * odbędą. Testy czytają źródła — tak jak `lib/push-rodzica.test.ts`.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(process.cwd(), ...czesci), 'utf8').replace(/\r\n/g, '\n');

describe('migracja Sprintu B', () => {
  const pliki = readdirSync(join(process.cwd(), 'supabase', 'migrations'));
  const plik = pliki.find((nazwa) => nazwa.endsWith('_sprint_b_push_rodzic_odwolane.sql'));

  it('istnieje jedna migracja z kolumnami odwołania i przypomnienia', () => {
    expect(plik).toBeTruthy();
    const sql = czytaj('supabase', 'migrations', plik!);

    // Idempotencja: każda kolumna przez `ADD COLUMN IF NOT EXISTS`.
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS odwolany boolean NOT NULL DEFAULT false');
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS odwolany_at timestamptz NULL');
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS powod_odwolania text NULL');
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS przypomnienie_wyslane_at timestamptz NULL');
  });

  it('statystyki i frekwencja pomijają odwołane wydarzenia', () => {
    const sql = czytaj('supabase', 'migrations', plik!);

    // Dwa miejsca w get_statystyki_druzyny (zakres + miesiące wykresu) i jedno
    // w get_frekwencja_zawodnikow.
    expect(sql.match(/AND odwolany = false/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(sql).toContain('and t.odwolany = false');
  });

  it('harmonogram dostaje flagę i powód odwołania', () => {
    const sql = czytaj('supabase', 'migrations', plik!);

    expect(sql).toContain('t.odwolany,');
    expect(sql).toContain('t.powod_odwolania');
    expect(sql).toContain(
      'DROP FUNCTION IF EXISTS public.get_treningi_z_frekwencja(uuid[], date, date)',
    );
  });
});

describe('akcje odwołania wydarzenia', () => {
  const zrodlo = czytaj('app', '(app)', 'kalendarz', 'actions.ts');

  it('oba wejścia (odwołanie i przywrócenie) są akcjami serwerowymi', () => {
    expect(zrodlo).toContain('export async function odwolajWydarzenie');
    expect(zrodlo).toContain('export async function przywrocWydarzenie');
  });

  it('rola jest sprawdzana wspólnym strażnikiem, nie ręcznie', () => {
    expect(zrodlo).toContain('requireTeamRole(');
    expect(zrodlo).toContain("['admin', 'trener']");
  });

  it('push leci w `after()` z wykluczeniem wykonawcy i tagiem odwołania', () => {
    expect(zrodlo).toContain('after(async () =>');
    expect(zrodlo).toContain('rodziceDruzyny(trening.druzyna_id, ');
    expect(zrodlo).toContain('tag: tagOdwolania(id)');
    expect(zrodlo).toContain('url: URL_PANELU_RODZICA');
  });

  it('zapis ustawia flagę, czas i powód odwołania', () => {
    expect(zrodlo).toContain('odwolany: true');
    expect(zrodlo).toContain('odwolany_at: new Date().toISOString()');
    expect(zrodlo).toContain('powod_odwolania: parsed.data.powod ?? null');
  });
});

describe('deklaracja obecności na odwołanych zajęciach', () => {
  const zrodlo = czytaj('app', '(rodzic)', 'rodzic', 'actions.ts');

  it('akcja czyta flagę `odwolany` i odrzuca zapis polskim komunikatem', () => {
    expect(zrodlo).toContain("select('id, data, godzina, druzyna_id, odwolany')");
    expect(zrodlo).toContain('if (trening.odwolany)');
    expect(zrodlo).toContain('Zajęcia zostały odwołane');
  });
});

describe('edycja wydarzenia — push tylko przy istotnej zmianie', () => {
  const zrodlo = czytaj('app', '(app)', 'kalendarz', '[id]', 'edytuj', 'actions.ts');

  it('istotność liczy wspólna funkcja, a nie porównanie w akcji', () => {
    expect(zrodlo).toContain('czyIstotnaZmianaPlanu(');
    expect(zrodlo).toContain('if (powiadom && istotnaZmiana)');
  });

  it('seria dostaje JEDEN alert z tagiem `seria-{cyklId}`', () => {
    expect(zrodlo).toContain('tagZmianySerii(cyklId)');
    expect(zrodlo).toContain('trescZmianySerii(');
    expect(zrodlo).toContain('tagZmianyPlanu(id)');
  });

  it('push idzie w `after()` do rodziców bez wykonawcy', () => {
    expect(zrodlo).toContain('after(async () =>');
    expect(zrodlo).toContain('rodziceDruzyny(trening.druzyna_id, wykonawcaId)');
  });
});

describe('formularz edycji', () => {
  it('ma checkbox „Powiadom rodziców” domyślnie zaznaczony', () => {
    const zrodlo = czytaj('app', '(app)', 'kalendarz', '[id]', 'edytuj', 'EdytujForm.tsx');

    expect(zrodlo).toContain('name="powiadom"');
    expect(zrodlo).toContain('defaultChecked');
    expect(zrodlo).toContain('Powiadom rodziców');
  });

  it('panel odwołania ma trzy presety powodu i akcję przywrócenia', () => {
    const zrodlo = czytaj('app', '(app)', 'kalendarz', '[id]', 'edytuj', 'OdwolajZajecia.tsx');

    expect(zrodlo).toContain("'Pogoda'");
    expect(zrodlo).toContain("'Brak boiska / sali'");
    expect(zrodlo).toContain("'Sprawy organizacyjne'");
    expect(zrodlo).toContain('Przywróć zajęcia');
    expect(zrodlo).toContain('maxLength={POWOD_ODWOLANIA_MAX}');
  });
});

describe('widoki pokazują plakietkę ODWOŁANE', () => {
  it('kalendarz trenera, pulpit i panel rodzica korzystają ze wspólnej plakietki', () => {
    const plakietka = czytaj('components', 'PlakietkaOdwolane.tsx');
    expect(plakietka).toContain('Odwołane');

    const widoki = [
      ['app', '(app)', 'kalendarz', 'PanelDnia.tsx'],
      ['components', 'EventCard.tsx'],
      ['app', '(app)', 'dashboard', 'mobile', 'WydarzenieMobile.tsx'],
      ['app', '(rodzic)', 'rodzic', 'page.tsx'],
      ['app', '(rodzic)', 'rodzic', 'kalendarz', 'page.tsx'],
      ['components', 'SiatkaRodzica.tsx'],
    ];

    for (const sciezka of widoki) {
      expect(existsSync(join(process.cwd(), ...sciezka)), sciezka.join('/')).toBe(true);
      expect(czytaj(...sciezka), sciezka.join('/')).toContain('PlakietkaOdwolane');
    }
  });

  it('panel rodzica ukrywa przyciski deklaracji na odwołanych zajęciach', () => {
    const zrodlo = czytaj('app', '(rodzic)', 'rodzic', 'page.tsx');

    expect(zrodlo).toContain('!wydarzenie.odwolany');
    expect(zrodlo).toContain('wydarzenie.dzieci.length > 0 && !wydarzenie.odwolany');
  });
});
