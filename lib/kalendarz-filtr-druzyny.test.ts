import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik filtra drużyn w Planie (`/kalendarz`).
 *
 * Zgłoszenie: tapnięcie pigułki `2014` pod siatką nie zawężało widoku —
 * pigułka UKRYWAŁA swoją drużynę (zbiór `ukryte`), a okresy wolne i tak
 * szły z przełącznika aktywnej drużyny w nagłówku. Test pilnuje kontraktu:
 *
 *  1. stan to `filtrDruzyny: string | null` startujący z `null` (Wszystkie),
 *  2. jedno źródło filtra dla siatki, liczników, okresów i panelu dnia,
 *  3. pigułki mają `aria-pressed`, `touch-manipulation` i `active:scale`.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const klient = () => czytaj('app', '(app)', 'kalendarz', 'KalendarzKlient.tsx');
const panelDnia = () => czytaj('app', '(app)', 'kalendarz', 'PanelDnia.tsx');

describe('filtr drużyn w kalendarzu trenera', () => {
  it('startuje z `null` (Wszystkie drużyny przypisane trenerowi)', () => {
    const kod = bezKomentarzy(klient());
    expect(kod).toContain('useState<string | null>(null)');
    expect(kod).toContain('const [filtrDruzyny, setFiltrDruzyny]');
  });

  it('jedno źródło filtra dla siatki, liczników miesiąca i okresów wolnych', () => {
    const kod = bezKomentarzy(klient());

    expect(kod).toContain('filtrujMapeDruzyny(mapa, filtrDruzyny)');
    expect(kod).toContain('wydarzeniaDruzyny(wydarzeniaMiesiaca, filtrDruzyny)');
    expect(kod).toContain('okresyDruzyny(okresyWolne, filtrDruzyny)');
    expect(kod).toContain('okresyWolne={okresyWidoczne}');
    expect(kod).toContain('okresy={okresyWidoczne}');
    // Stary model „ukrytych drużyn” nie może wrócić.
    expect(kod).not.toContain('ukryteDruzyny');
    expect(kod).not.toContain('filtrujPoDruzynach');
    expect(kod).not.toContain('filtrujMapePoDruzynach');
  });

  it('okresy wolne nie idą już z aktywnej drużyny w nagłówku', () => {
    const kod = bezKomentarzy(klient());
    expect(kod).not.toContain('okres.druzyna_id === aktywnaDruzynaId');
    // Przełącznik w nagłówku nadal jest tylko domyślną drużyną formularza.
    expect(kod).toContain('aktywnaDruzynaId={aktywnaDruzynaId}');
  });

  it('ponowne tapnięcie aktywnej pigułki wraca do `null`', () => {
    const kod = bezKomentarzy(klient());
    expect(kod).toContain("setFiltrDruzyny((poprzedni) => (poprzedni === id ? null : id))");
    expect(kod).toContain('onWszystkie={() => setFiltrDruzyny(null)}');
  });

  it('pigułki mają stan aktywny/nieaktywny, 44 px celu i sygnał dotyku', () => {
    const kod = bezKomentarzy(klient());
    expect(kod).toContain('aria-pressed={aktywna}');
    expect(kod).toContain('aria-pressed={wszystkie}');
    expect(kod).toContain('min-h-11 touch-manipulation');
    expect(kod).toContain('active:scale-[0.97]');
    expect(kod).toContain('transition-colors transition-transform');
    expect(kod).not.toContain('transition-all');
  });

  it('panel dnia pokazuje pusty stan „Brak wydarzeń dla tej drużyny”', () => {
    const kod = bezKomentarzy(panelDnia());
    expect(kod).toContain('Brak wydarzeń dla tej drużyny');
    expect(kod).toContain('etykietaFiltru');
    // Wiersze wydarzeń mają natychmiastowy sygnał dotyku na telefonie.
    expect(kod).toContain('touch-manipulation');
    expect(kod).toContain('active:bg-surface-2');
  });

  it('modal dnia zachowuje portal i obsługę dostępności', () => {
    const modal = czytaj('components', 'ModalDnia.tsx');
    expect(modal).toContain('createPortal');
    expect(modal).toContain('useModalA11y');
    expect(modal).toContain('document.body');
  });
});
