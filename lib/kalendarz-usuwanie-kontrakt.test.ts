import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Kontrakt przepływu „usuń wydarzenie w Planie”.
 *
 * Zgłoszenie: po potwierdzeniu usunięcia w modalu dnia pojawiał się toast
 * „Wydarzenie usunięte”, ale modal zostawał otwarty, a usunięte wydarzenie
 * nadal w nim widniało (do ręcznego zamknięcia albo odświeżenia). Przyczyna
 * była w podziale na komponenty: `DeleteEventButton` wołał tylko
 * `router.refresh()`, więc ani modal, ani lokalna lista nie wiedziały o
 * usunięciu.
 *
 * Ten test czyta źródła i pilnuje całego łańcucha:
 *   `DeleteEventButton` → `EventCard` → `ModalDnia` → `KalendarzKlient`,
 * żaden przegniot nie może po cichu wypaść.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(process.cwd(), ...czesci), 'utf8').replace(/\r\n/g, '\n');

const przyciskUsuwania = () => czytaj('app', '(app)', 'kalendarz', 'DeleteEventButton.tsx');
const kafelekWydarzenia = () => czytaj('components', 'EventCard.tsx');
const modalDnia = () => czytaj('components', 'ModalDnia.tsx');
const kalendarzKlient = () => czytaj('app', '(app)', 'kalendarz', 'KalendarzKlient.tsx');

describe('usuwanie wydarzenia w Planie — powrót do siatki miesiąca', () => {
  it('przycisk usuwania woła `onUsunieto` przed toastem i odświeżeniem', () => {
    const zrodlo = przyciskUsuwania();

    expect(zrodlo).toContain('onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;');
    // Nie wolno zgubić zakresu: seria idzie po `cykl_id`, pojedynczy dzień po `id`.
    expect(zrodlo).toContain('cyklId: finalScope === \'all\' ? cyklId ?? null : null,');
    // Kolejność: najpierw sprzątamy widok, potem toast — ma być nad Planem.
    const pozycjaWywolania = zrodlo.indexOf('onUsunieto?.({');
    const pozycjaToasta = zrodlo.indexOf("toast.success('Wydarzenie usunięte')");
    expect(pozycjaWywolania).toBeGreaterThan(-1);
    expect(pozycjaToasta).toBeGreaterThan(pozycjaWywolania);
    // Świeże dane z serwera domykają optymistyczne chowanie.
    expect(zrodlo).toContain('router.refresh();');
  });

  it('błąd usuwania nie zamyka okna i nie chowa wydarzenia', () => {
    const zrodlo = przyciskUsuwania();

    // Gałąź błędu kończy się `return` PRZED `setOpen(false)` i `onUsunieto`.
    const bladStart = zrodlo.indexOf("if ('error' in result)");
    const bladKoniec = zrodlo.indexOf('return;', bladStart);
    const zamkniecie = zrodlo.indexOf('setOpen(false);');
    const wywolanie = zrodlo.indexOf('onUsunieto?.({');

    expect(bladStart).toBeGreaterThan(-1);
    expect(bladKoniec).toBeGreaterThan(bladStart);
    expect(bladKoniec).toBeLessThan(zamkniecie);
    expect(bladKoniec).toBeLessThan(wywolanie);
    expect(zrodlo.slice(bladStart, bladKoniec)).toContain("toast.error('Nie udało się usunąć'");
  });

  it('okno potwierdzenia blokuje przycisk w trakcie żądania', () => {
    const zrodlo = przyciskUsuwania();

    expect(zrodlo).toContain('loading={isPending}');
    expect(zrodlo).toContain('if (isPending) return;');
  });

  it('modal dnia przekazuje `onUsunieto` do kafelka wydarzenia', () => {
    const zrodlo = modalDnia();

    expect(zrodlo).toContain('onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;');
    expect(zrodlo).toContain('function OknoWydarzen({ dataISO, wydarzenia, onZamknij, onUsunieto }');
    expect(zrodlo).toContain('onUsunieto={onUsunieto}');
  });

  it('kafelek wydarzenia przekazuje `onUsunieto` do przycisku usuwania', () => {
    const zrodlo = kafelekWydarzenia();

    expect(zrodlo).toContain('onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;');
    expect(zrodlo).toContain('onUsunieto={onUsunieto}');
  });

  it('kalendarz chowa usunięte wydarzenia lokalnie i zamyka modal dnia', () => {
    const zrodlo = kalendarzKlient();

    expect(zrodlo).toContain('filtrujUsuniete(wydarzenia, usuniete)');
    expect(zrodlo).toContain('onUsunieto={poUsunieciuWydarzenia}');
    // Handler: dokłada usunięcie i zeruje otwarty modal (powrót do Planu).
    expect(zrodlo).toContain('function poUsunieciuWydarzenia(usuniety: UsunieteWydarzenie)');
    expect(zrodlo).toContain('setUsuniete((poprzednie) => [...poprzednie, usuniety]);');
    expect(zrodlo).toContain('setModalWydarzenie(null);');
    // Siatka, liczniki i panel dnia liczą się z odfiltrowanej listy.
    expect(zrodlo).toContain('grupujPoDniach(wydarzeniaWidoczne)');
  });
});
