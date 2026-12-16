import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik podziału mobilnych widoków na Android i iOS.
 *
 * `proxy.ts` wykrywa platformę i zapisuje cookie `device` (`desktop|android|ios`).
 * `layout.tsx` przekazuje ją do `BottomNav`, a `dashboard/page.tsx` wybiera
 * osobny komponent pulpitu — dokładnie tak, jak wcześniej rozdzielono desktop
 * (`DashboardClient`) i mobile (`DashboardMobile`). Dzięki temu poprawka na
 * jednej platformie nie musi ruszać drugiej.
 */

const KORZEN = process.cwd();
const czytaj = (...czesci: string[]) => readFileSync(join(KORZEN, ...czesci), 'utf8');

const proxy = () => czytaj('proxy.ts');
const layout = () => czytaj('app', '(app)', 'layout.tsx');
const bottomNav = () => czytaj('components', 'BottomNav.tsx');
const nawigacjaAndroid = () =>
  czytaj('components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx');
const nawigacjaIos = () => czytaj('components', 'nawigacja', 'MobilnaNawigacjaIos.tsx');
const dashboardPage = () => czytaj('app', '(app)', 'dashboard', 'page.tsx');
const dashboardAndroid = () =>
  czytaj('app', '(app)', 'dashboard', 'mobile', 'DashboardAndroid.tsx');
const dashboardIos = () =>
  czytaj('app', '(app)', 'dashboard', 'mobile', 'DashboardIos.tsx');

describe('podział wersji mobilnych na Android i iOS', () => {
  it('proxy wykrywa trzy platformy i zapisuje je w cookie device', () => {
    const zrodlo = proxy();

    expect(zrodlo).toContain("from '@/lib/platforma'");
    expect(zrodlo).toContain('wykryjPlatforme(');
    expect(zrodlo).toContain('COOKIE_URZADZENIA');
    expect(zrodlo).not.toContain('detectDevice');
    expect(zrodlo).not.toMatch(/return isMobile \? 'mobile' : 'desktop'/);
  });

  it('layout czyta device i przekazuje platformę do BottomNav', () => {
    const zrodlo = layout();

    expect(zrodlo).toContain("from '@/lib/device'");
    expect(zrodlo).toContain('getDevice()');
    expect(zrodlo).toContain('platforma={device}');
  });

  it('BottomNav wybiera wariant nawigacji po platformie, a nie w CSS', () => {
    const zrodlo = bottomNav();

    expect(zrodlo).toContain('MobilnaNawigacjaAndroid');
    expect(zrodlo).toContain('MobilnaNawigacjaIos');
    expect(zrodlo).toContain("platforma === 'ios'");
    expect(zrodlo).toContain('platforma?: Platforma');
  });

  it('nawigacja ma osobne pliki dla Androida i iOS', () => {
    expect(nawigacjaAndroid()).toContain('data-platforma="android"');
    expect(nawigacjaIos()).toContain('data-platforma="ios"');
    expect(nawigacjaAndroid()).not.toContain('data-platforma="ios"');
    expect(nawigacjaIos()).not.toContain('data-platforma="android"');
  });

  it('pulpit wybiera DashboardAndroid albo DashboardIos po device', () => {
    const zrodlo = dashboardPage();

    expect(zrodlo).toContain("import { DashboardAndroid } from './mobile/DashboardAndroid'");
    expect(zrodlo).toContain("import { DashboardIos } from './mobile/DashboardIos'");
    expect(zrodlo).toMatch(/widokMobilny = device !== 'desktop'/);
    expect(zrodlo).toContain("device === 'ios'");
    expect(zrodlo).toMatch(/<DashboardAndroid[\s\S]*?dniISO=\{dniMobile\}/);
    expect(zrodlo).toMatch(/<DashboardIos[\s\S]*?dniISO=\{dniMobile\}/);
  });

  it('warianty pulpitu mają własne pliki, a stary DashboardMobile nie wrócił', () => {
    expect(dashboardAndroid()).toContain('data-wariant-pulpitu="android"');
    expect(dashboardIos()).toContain('data-wariant-pulpitu="ios"');
    expect(
      existsSync(join(KORZEN, 'app', '(app)', 'dashboard', 'DashboardMobile.tsx')),
    ).toBe(false);
  });
});
