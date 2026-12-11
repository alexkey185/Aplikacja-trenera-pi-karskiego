import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik pulpitu rodzica — uwagi z testów z trenerem:
 *
 *  1. powitanie BEZ imienia: konta rodziców często mają w profilu „tata” czy
 *     „mama” i pulpit witał „Cześć, tata!”, co brzmiało jak pomyłka,
 *  2. powody nieobecności są widoczne tylko przy widocznej nieobecności — po
 *     kliknięciu „Obecny” (przez rodzica albo przez trenera) panel powodów
 *     musi zniknąć razem z powodem,
 *  3. przełączenie „Obecny” ↔ „Nieobecny” to JEDNO kliknięcie: „Nieobecny”
 *     zapisuje status od razu, a powód jest opcjonalny (wcześniej przycisk
 *     tylko rozwijał listę powodów i bez wyboru nic się nie zapisywało).
 *
 * Statyczne czytanie źródeł, bo vitest chodzi bez DOM — jak w
 * `lib/obecnosc-naglowek.test.ts`.
 */

const rodzic = join('app', '(rodzic)', 'rodzic');
const pulpit = readFileSync(join(rodzic, 'page.tsx'), 'utf8');
const szybka = readFileSync(join(rodzic, 'ObecnoscSzybka.tsx'), 'utf8');
const akcjeRodzica = readFileSync(join(rodzic, 'actions.ts'), 'utf8');

describe('pulpit rodzica', () => {
  it('wita samym „Cześć!”, bez imienia z profilu', () => {
    expect(pulpit).toMatch(/>\s*Cześć!\s*<\/h1>/);
    // Żadnego doklejania imienia ani czytania metadanych na tym ekranie.
    expect(pulpit).not.toMatch(/Cześć\{/);
    expect(pulpit).not.toContain('daneProfilu');
  });

  it('powody widoczne tylko przy widocznej nieobecności', () => {
    // Panel powodów jest przywiązany do WŁASNEJ nieobecności rodzica
    // (`zgloszonaNieobecnosc`) ORAZ do widocznego statusu
    // (`widocznaNieobecnosc`), a nie do osobnego stanu „otwarte”. Gdy trener
    // poprawi zgłoszenie na „obecny” (dziecko przyszło), panel i „Wyczyść”
    // znikają razem z powodem — wcześniej zostawał podświetlony powód
    // „Sprawy rodzinne” mimo zielonego „Obecny”.
    expect(szybka).toMatch(/\{widocznaNieobecnosc && \(\s*<div/);
    expect(szybka).toContain("const zgloszonaNieobecnosc = status === 'nieobecny';");
    expect(szybka).toContain(
      "const widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny';",
    );
    // Etykieta powodu z jednego helpera — bez fallbacku „Inne” na nieznaną
    // wartość, bo taki powód nie istnieje (CHECK w bazie).
    expect(szybka).toContain('etykietaPowoduNieobecnosci(biezacy, powod)');
    expect(szybka).not.toContain("POWOD_LABEL[powod]");
    expect(szybka).not.toContain('powodyOtwarte');
  });

  it('przełączenie w obie strony to jedno kliknięcie', () => {
    // „Nieobecny” musi być przyciskiem `submit` z ukrytym statusem — gdy był
    // `type="button"` z rozwijaniem powodów, rodzic musiał klikać dwa razy
    // i wybrać powód, żeby zmienić zdanie z „Obecny” na „Nieobecny”.
    expect(szybka).toMatch(/name="status" value="nieobecny"/);
    expect(szybka).not.toMatch(/type="button"[\s\S]{0,200}setPowodyOtwarte/);
    // Powód zostaje jako OPCJA przy nieobecności.
    expect(szybka).toContain('POWODY_NIEOBECNOSCI.map');
    expect(szybka).toMatch(/name="powod"/);
  });

  it('powód nie jest wymagany przy nieobecności', () => {
    // Wymuszony powód blokował jedno-kliknięciowe przełączenie.
    expect(akcjeRodzica).toContain('powodNieobecnosci(');
    expect(akcjeRodzica).not.toContain("'Wybierz powód nieobecności.'");
  });
});
