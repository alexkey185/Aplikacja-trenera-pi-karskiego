import { test, expect } from '@playwright/test';
import {
  dodajWydarzenie,
  login,
  slotTestowy,
  unikalnaDataPrzyszla,
} from './helpers';

test.describe('Zarządzanie wydarzeniami (Treningi)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Trener może dodać nowy trening', async ({ page }) => {
    // Unikalna data w przyszłości: kalendarz blokuje drugie wydarzenie tej samej
    // drużyny o tej samej godzinie i tego samego dnia, więc praca na „dzisiaj”
    // rozbijałaby się o wydarzenia zostawione przez poprzednie uruchomienia.
    const dodane = await dodajWydarzenie(page, {
      data: unikalnaDataPrzyszla(),
      slot: slotTestowy(),
      miejsce: `Boisko Testowe ${Date.now()}`,
      typ: 'Mecz',
    });

    expect(dodane).toBe(true);
    // Toast nazywa typ wydarzenia, a nie zawsze „trening” — tu dodajemy mecz.
    await expect(page.locator('text=Mecz dodany').first()).toBeVisible();
  });

  test('ta sama drużyna nie dostanie dwóch wydarzeń o tej samej godzinie', async ({ page }) => {
    const data = unikalnaDataPrzyszla();
    const slot = slotTestowy();

    const pierwszeDodane = await dodajWydarzenie(page, {
      data,
      slot,
      miejsce: `Boisko Testowe ${Date.now()}`,
      typ: 'Mecz',
    });

    expect(pierwszeDodane).toBe(true);

    const drugieDodane = await dodajWydarzenie(page, {
      data,
      slot,
      miejsce: `Boisko Testowe ${Date.now()}b`,
      typ: 'Trening',
    });

    // Ten sam dzień i godzina, ta sama drużyna → odrzucenie komunikatem
    // w formularzu (nie ekranem błędu i nie przekierowaniem).
    expect(drugieDodane).toBe(false);
    expect(page.url()).toContain('/kalendarz/nowy');

    const alert = page.locator('form [role="alert"]').first();
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('ma już zaplanowany');
  });
});
