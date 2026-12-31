import { test, expect } from '@playwright/test';
import { login, waitForPage } from './helpers';

test.describe('Dane', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('widok danych ładuje się domyślnie w trybie kwartału', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    // Nagłówek celowo mówi „Dane” (wcześniej „Statystyki”) — trasa bez zmian.
    await expect(page.locator('h1:has-text("Dane")')).toBeVisible({ timeout: 10000 });

    // Domyślny tryb okresu to kwartał kalendarzowy z 4 przełącznikami I–IV.
    const okres = page.getByTestId('statystyki-okres');
    await expect(okres).toBeVisible();
    for (const label of ['30 dni', 'Miesiąc', 'Kwartał', 'Cały rok']) {
      await expect(okres.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await expect(page.getByTestId('statystyki-kwartaly').getByRole('link')).toHaveCount(4);

    // Kafle KPI widoku trenera / pojedynczej drużyny.
    await expect(page.locator('text="Odbyte zajęcia"').first()).toBeVisible();
    await expect(page.locator('text="Frekwencja"').first()).toBeVisible();
    await expect(page.locator('text="Poniżej 70%"').first()).toBeVisible();

    // Wykres trendu i ranking są widoczne (kwartał = 3 słupki miesięcy).
    await expect(page.getByTestId('statystyki-wykres')).toBeVisible();
    await expect(page.getByTestId('statystyki-miesiace').locator('div')).toHaveCount(3);
    await expect(page.locator('text="Ranking zawodników"').first()).toBeVisible();
  });

  test('zmiana okresu działa i nie wyrzuca błędu', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    const okres = page.getByTestId('statystyki-okres');
    await okres.getByRole('link', { name: '30 dni', exact: true }).click();
    await waitForPage(page);
    await expect(page).toHaveURL(/okres=30dni/);
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
    // 30 dni → wykres pokazuje 6 ostatnich miesięcy.
    await expect(page.getByTestId('statystyki-miesiace').locator('div')).toHaveCount(6);

    await page.getByTestId('statystyki-okres').getByRole('link', { name: 'Cały rok', exact: true }).click();
    await waitForPage(page);
    await expect(page).toHaveURL(/okres=rok/);
    // Cały rok → 4 słupki kwartałów (Q I–Q IV).
    await expect(page.getByTestId('statystyki-miesiace').locator('div')).toHaveCount(4);
    await expect(page.getByTestId('statystyki-miesiace')).toContainText('Q I');
  });

  test('filtr typu zajęć przełącza Wszystkie / Treningi / Mecze', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    const filtr = page.getByTestId('statystyki-filtr-typu');
    await expect(filtr).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Wszystkie', exact: true })).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Treningi', exact: true })).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Mecze', exact: true })).toBeVisible();

    // Treningi: filtr trafia do adresu (odświeżenie i „wstecz” go zachowują).
    await filtr.getByRole('link', { name: 'Treningi', exact: true }).click();
    await waitForPage(page);
    await expect(page).toHaveURL(/typ=treningi(&|$)/);
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();

    // Mecze: przelicza ekran bez błędu i bez surowego klucza z bazy.
    await page
      .getByTestId('statystyki-filtr-typu')
      .getByRole('link', { name: 'Mecze', exact: true })
      .click();
    await waitForPage(page);
    await expect(page).toHaveURL(/typ=mecze(&|$)/);
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
    await expect(page.locator('body')).not.toContainText('NaN');

    // Powrót do Wszystkie czyści parametr z adresu.
    await page
      .getByTestId('statystyki-filtr-typu')
      .getByRole('link', { name: 'Wszystkie', exact: true })
      .click();
    await waitForPage(page);
    await expect(page).not.toHaveURL(/typ=/);
  });

  test('pusty stan w okresie bez zajęć nie pokazuje NaN', async ({ page }) => {
    // Deterministycznie pusty miesiąc (styczeń 2000) — niezależnie od danych
    // w bazie. Pusty stan musi być czytelny, a procent nie może dać NaN.
    await page.goto('/statystyki?okres=miesiac&m=2000-01&typ=mecze');
    await waitForPage(page);

    await expect(page.getByTestId('statystyki-pusty-stan')).toBeVisible();
    await expect(page.getByTestId('statystyki-pusty-stan')).toContainText('Brak meczów');
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
  });

  test('modal „Porównaj kwartały” pokazuje I–IV i przełącza widok na kwartał', async ({ page }) => {
    await page.goto('/statystyki?okres=kwartal&rok=2026&q=4');
    await waitForPage(page);

    await page.getByRole('button', { name: 'Porównaj kwartały' }).click();
    const dialog = page.getByRole('dialog', { name: /Porównanie kwartałów/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('porownanie-kwartaly').locator('li')).toHaveCount(4);
    await expect(dialog).toContainText('I kwartał');
    await expect(dialog).toContainText('IV kwartał');

    await dialog.getByRole('link', { name: /Otwórz I kwartał/ }).click();
    await waitForPage(page);
    await expect(page).toHaveURL(/q=1/);
    await expect(page.getByRole('dialog', { name: /Porównanie kwartałów/ })).toHaveCount(0);
  });

  test('podgląd PDF (A4) prowadzi do arkusza wydruku, a CSV ma przycisk eksportu', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    await expect(page.getByRole('link', { name: 'Podgląd PDF (A4)' })).toHaveAttribute(
      'href',
      /^\/statystyki\/druk\?okres=/,
    );
    await expect(page.getByRole('button', { name: 'Eksport CSV' })).toBeVisible();
  });
});