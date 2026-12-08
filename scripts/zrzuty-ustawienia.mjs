/**
 * Jednorazowy skrypt: zrzuty ekranu /ustawienia w dwĂłch wariantach.
 * A = stan obecny (ikona cykliczna w TopBarze zaznaczona na czerwono)
 * B = po ukryciu ikony na tej stronie (punkt 8 z checklisty)
 *
 * Uruchomienie: node scripts/zrzuty-ustawienia.mjs  (wymaga `npm run dev`)
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = path.resolve('screenshots');
const EMAIL = 'test@test.pl';
const HASLO = 'Testowe123!';

const ZNACZNIK = 'punkt 8: ta ikona';

/** Obrysowuje ikonÄ™ motywu i dokleja podpis, ĹĽeby byĹ‚o widaÄ‡, co znika. */
function oznaczIkone() {
  const el = document.querySelector('[data-testid="theme-toggle-cycle"]');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.setAttribute(
    'style',
    `${el.getAttribute('style') ?? ''}; outline: 2px dashed #ef4444; outline-offset: 3px;`
  );
  const opis = document.createElement('div');
  opis.textContent = 'punkt 8: ta ikona';
  opis.setAttribute(
    'style',
    `position: fixed; top: ${Math.max(r.top - 24, 2)}px; left: ${Math.max(r.left - 78, 2)}px; z-index: 2147483647; font: 600 11px/1.4 system-ui, sans-serif; color: #ef4444; background: #fff; border: 1px solid #ef4444; border-radius: 6px; padding: 2px 6px; pointer-events: none;`
  );
  document.body.appendChild(opis);
}

/** Zachowuje siÄ™ jak `pokazPrzelacznikMotywu={false}` â€” usuwa ikonÄ™ z DOM. */
function ukryjIkone(znacznik) {
  document.querySelector('[data-testid="theme-toggle-cycle"]')?.remove();
  document.querySelectorAll('body > div').forEach((d) => {
    if (d.textContent === znacznik) d.remove();
  });
}

async function zaloguj(page) {
  // Formularz logowania jest w peĹ‚ni kliencki (supabase-js w przeglÄ…darce),
  // wiÄ™c klik przed hydratacjÄ… nic nie robi â€” czekamy na spokojnÄ… sieÄ‡
  // i dopiero potem wypeĹ‚niamy. Retry na wypadek wolnego pierwszego kompilatu.
  await page.goto(`${BASE}/auth/login`, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 20000 });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', HASLO);

  const submit = page.locator('button[type="submit"]');
  await submit.click();
  try {
    await page.waitForURL(/dashboard/, { timeout: 20000 });
  } catch {
    await submit.click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
  }
}

async function ustawienia(page) {
  await page.goto(`${BASE}/ustawienia`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="theme-option-system"]', { timeout: 30000 });
  await page.waitForTimeout(500);
}

await mkdir(OUT, { recursive: true });

const przegladarka = await chromium.launch();
const MOTYWY = ['light', 'dark'];

for (const motyw of MOTYWY) {
  const przyrostek = motyw === 'dark' ? 'ciemny' : 'jasny';

  // --- Desktop ---
  const desktop = await przegladarka.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    locale: 'pl-PL',
    colorScheme: motyw,
  });
  const stronaDesktop = await desktop.newPage();
  await zaloguj(stronaDesktop);
  await ustawienia(stronaDesktop);

  await stronaDesktop.evaluate(oznaczIkone);
  await stronaDesktop.waitForTimeout(300);
  await stronaDesktop.screenshot({
    path: path.join(OUT, `ustawienia-A-obecnie-${przyrostek}.png`),
  });

  await stronaDesktop.evaluate(ukryjIkone, ZNACZNIK);
  await stronaDesktop.waitForTimeout(300);
  await stronaDesktop.screenshot({
    path: path.join(OUT, `ustawienia-B-po-zmianie-${przyrostek}.png`),
  });

  // --- Telefon (ta sama sesja) ---
  const mobilny = await przegladarka.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'pl-PL',
    colorScheme: motyw,
    storageState: await desktop.storageState(),
  });
  const stronaMobile = await mobilny.newPage();
  await ustawienia(stronaMobile);

  await stronaMobile.evaluate(oznaczIkone);
  await stronaMobile.waitForTimeout(300);
  await stronaMobile.screenshot({
    path: path.join(OUT, `ustawienia-A-telefon-${przyrostek}.png`),
  });

  await stronaMobile.evaluate(ukryjIkone, ZNACZNIK);
  await stronaMobile.waitForTimeout(300);
  await stronaMobile.screenshot({
    path: path.join(OUT, `ustawienia-B-telefon-${przyrostek}.png`),
  });

  await mobilny.close();
  await desktop.close();
}

await przegladarka.close();
console.log(`Zapisano zrzuty w: ${OUT}`);

