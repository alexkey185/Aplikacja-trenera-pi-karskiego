import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Strażnik reguły Next.js: plik z `'use server'` może eksportować wyłącznie
 * funkcje `async` (plus `export type` / `export interface`). Każdy inny eksport
 * runtime — obiekt, tablica, stała, `enum`, `export default`, `export { … }`,
 * `export * from …` — kompiluje się lokalnie, a wywala dopiero build
 * produkcyjny błędem `invalid-use-server-value`:
 *
 *   Error: A "use server" file can only export async functions, found object.
 *
 * Tak wrócił `PRESETY_INFORMACJI` z `app/(app)/kalendarz/actions.ts` (2027-01-01):
 * sam plik akcji build przechodził, błąd pojawił się na trasie
 * `/kalendarz/[id]/edytuj`, bo dopiero tam graf importów sięgał po ten moduł.
 */
const KORZEN = fileURLToPath(new URL('../', import.meta.url));
const KATALOGI = ['app', 'components', 'lib'] as const;

const DYREKTYWA_USE_SERVER = /^\s*['"]use server['"];?\s*$/;
const KOMENTARZ = /^\s*(\/\/|\/\*|\*)/;
/** Dozwolone eksporty: `export type …`, `export interface …`, `export async function …`. */
const EKSPORT_DOZWOLONY = /^export\s+(type|interface)\b|^export\s+async\s+function\b/;

function plikiKatalogu(katalog: string): string[] {
  return readdirSync(join(KORZEN, katalog), { recursive: true, encoding: 'utf8' })
    .filter((sciezka) => /\.(ts|tsx)$/.test(sciezka))
    .map((sciezka) => join(KORZEN, katalog, sciezka));
}

/** Dyrektywa liczy się tylko na początku pliku (pierwsza niepusta linia po komentarzach). */
function czyUseServer(zrodlo: string): boolean {
  for (const linia of zrodlo.split(/\r?\n/)) {
    if (linia.trim() === '' || KOMENTARZ.test(linia)) continue;
    return DYREKTYWA_USE_SERVER.test(linia);
  }
  return false;
}

/** Zwraca `numer: treść` dla każdego eksportu, który nie jest `async function` ani typem. */
function niezgodneEksporty(zrodlo: string): string[] {
  return zrodlo
    .split(/\r?\n/)
    .map((linia, indeks) => ({ numer: indeks + 1, linia: linia.trim() }))
    .filter(({ linia }) => /^export\b/.test(linia))
    .filter(({ linia }) => !EKSPORT_DOZWOLONY.test(linia))
    .map(({ numer, linia }) => `${numer}: ${linia}`);
}

function plikiUseServer(): { plik: string; zrodlo: string }[] {
  return KATALOGI.flatMap(plikiKatalogu)
    .map((plik) => ({ plik, zrodlo: readFileSync(plik, 'utf8') }))
    .filter(({ zrodlo }) => czyUseServer(zrodlo));
}

describe('pliki `use server` eksportują tylko async funkcje', () => {
  it('skanuje pliki z dyrektywą w app/, components/ i lib/', () => {
    // Gdyby refaktor przeniósł akcje do innego katalogu, pusty wynik
    // zamaskowałby właściwy test — dlatego pilnujemy też zbioru plików.
    expect(plikiUseServer().length).toBeGreaterThanOrEqual(20);
  });

  it('nie eksportuje niczego poza async funkcjami i typami', () => {
    const naruszenia = plikiUseServer().flatMap(({ plik, zrodlo }) =>
      niezgodneEksporty(zrodlo).map((wpis) => `${plik}: ${wpis}`),
    );

    expect(naruszenia).toEqual([]);
  });

  it('klasyfikator łapie eksport wartości i przepuszcza async funkcje oraz typy', () => {
    const zle = [
      'export const PRESETY_INFORMACJI = { hala: "x" } as const;',
      'export default function akcja() {}',
      'export function nieAsync() {}',
      'export enum Tryb { A, B }',
      'export { ukrytaStala };',
      'export * from "./gdzies";',
    ];
    const zzle = [
      "export async function zapisz(id: number) {",
      'export type Wynik = { ok: true } | { error: string };',
      'export interface Kontrakt { id: number }',
      'export async function* strumien() {',
    ];

    expect(niezgodneEksporty(zle.join('\n'))).toEqual(zle.map((_, i) => `${i + 1}: ${zle[i]}`));
    expect(niezgodneEksporty(zzle.join('\n'))).toEqual([]);
  });

  it('dyrektywę rozpoznaje tylko na początku pliku', () => {
    expect(czyUseServer("'use server';\n\nexport async function a() {}")).toBe(true);
    expect(czyUseServer('// komentarz\n"use server";\nexport async function a() {}')).toBe(true);
    expect(czyUseServer("'use client';\nexport function a() {}")).toBe(false);
    expect(czyUseServer("import x from './use server';\nexport async function a() {}")).toBe(false);
  });
});
