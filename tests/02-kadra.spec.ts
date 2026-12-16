import { test, expect } from '@playwright/test';
import { dodajZawodnika, login, waitForPage } from './helpers';

test.describe('Kadra', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('lista zawodników się ładuje', async ({ page }) => {
    await page.goto('/kadra');
    await waitForPage(page);

    // Nagłówek strony to <h1>Kadra</h1> z PageHeader (widoczny od breakpointu md)
    await expect(
      page.locator('h1', { hasText: 'Kadra' }).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('można dodać zawodnika', async ({ page }) => {
    const unikalneNazwisko = await dodajZawodnika(page);

    // Toast „Zawodnik dodany"
    await expect(page.locator('text=Zawodnik dodany')).toBeVisible({
      timeout: 8000,
    });

    // Zawodnik pojawił się na liście
    await expect(page.locator(`text=${unikalneNazwisko}`).first()).toBeVisible({
      timeout: 8000,
    });
  });

  test('wyszukiwarka filtruje zawodników', async ({ page }) => {
    // Wyszukiwarka filtruje po stronie klienta i renderuje się tylko wtedy,
    // gdy kadra nie jest pusta — dlatego najpierw dodajemy zawodnika.
    await dodajZawodnika(page);
    await page.goto('/kadra');
    await waitForPage(page);

    const wyszukiwarka = page.getByPlaceholder('Szukaj...');
    await expect(wyszukiwarka).toBeVisible();

    // Zapytanie bez trafień pokazuje komunikat o braku wyników
    await wyszukiwarka.fill('nie-ma-takiego-zawodnika-xyz');
    await expect(page.locator('#kadra-empty-search')).toBeVisible({
      timeout: 5000,
    });

    // Filtr nie zmienia URL-a (działa lokalnie)
    await expect(page).toHaveURL(/\/kadra/);

    // Wyczyszczenie filtra przywraca listę
    await wyszukiwarka.fill('');
    await expect(page.locator('#kadra-empty-search')).toBeHidden();
  });

  test('domyślnie aktywuje Frekwencję i sortuje malejąco', async ({ page }) => {
    await page.goto('/kadra');
    await waitForPage(page);

    const frekwencja = page.getByRole('button', { name: 'Frekwencja', exact: true });
    const rocznik = page.getByRole('button', { name: 'Rocznik', exact: true });
    await expect(frekwencja).toHaveAttribute('aria-pressed', 'true');
    await expect(rocznik).toHaveAttribute('aria-pressed', 'false');

    const pozycje = page.locator('li[data-search]');
    if ((await pozycje.count()) < 2) {
      test.skip(true, 'Za mało zawodników w bazie, żeby sprawdzić sortowanie');
    }

    const proporcje = await pozycje.evaluateAll((els) =>
      els.map((el) => {
        const d = (el as HTMLElement).dataset;
        return Number(d.obecni ?? 0) / Math.max(1, Number(d.total ?? 0));
      }),
    );
    const oczekiwane = [...proporcje].sort((a, b) => b - a);

    await expect
      .poll(
        async () =>
          await pozycje.evaluateAll((els) =>
            els.map((el) => {
              const d = (el as HTMLElement).dataset;
              return Number(d.obecni ?? 0) / Math.max(1, Number(d.total ?? 0));
            }),
          ),
        { timeout: 5000 },
      )
      .toEqual(oczekiwane);
  });

  test('sortowanie działa', async ({ page }) => {
    await page.goto('/kadra');
    await waitForPage(page);

    const pozycje = page.locator('li[data-search]');
    if ((await pozycje.count()) < 2) {
      test.skip(true, 'Za mało zawodników w bazie, żeby sprawdzić sortowanie');
    }

    // Sortowanie jest przyciskami w toolbarze (bez zmiany URL-a)
    await page.getByRole('button', { name: 'Rocznik', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Rocznik', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Po sortowaniu po roczniku lista jest uporządkowana malejąco
    await expect
      .poll(
        async () =>
          await pozycje.evaluateAll((els) =>
            els.map((el) => Number((el as HTMLElement).dataset.rocznik ?? 0)),
          ),
        { timeout: 5000 },
      )
      .toEqual(
        await pozycje.evaluateAll((els) =>
          els
            .map((el) => Number((el as HTMLElement).dataset.rocznik ?? 0))
            .sort((a, b) => b - a),
        ),
      );

    // Dla pewności: pierwszy zawodnik ma najwyższy rocznik z listy
    const roczniki = await pozycje.evaluateAll((els) =>
      els.map((el) => Number((el as HTMLElement).dataset.rocznik ?? 0)),
    );
    expect(roczniki[0]).toBe(Math.max(...roczniki));
  });
});