// app/(app)/kalendarz/utils.ts
import type { MapaDni, WydarzenieKalendarza } from './types';

/**
 * Grupuje wydarzenia po dniu — siatka i panel dnia pracują na mapie
 * `YYYY-MM-DD -> wydarzenia`, więc robimy to raz po pobraniu danych.
 *
 * Wydarzenia w obrębie dnia sortujemy po godzinie, bo w bazie kolejność
 * jest niegwarantowana (a dzień z treningiem 18:00 i meczem 10:00 ma
 * pokazać mecz najpierw).
 */
export function grupujPoDniach(wydarzenia: readonly WydarzenieKalendarza[]): MapaDni {
  const mapa: MapaDni = {};

  for (const wydarzenie of wydarzenia) {
    const dzien = wydarzenie.data.slice(0, 10);
    (mapa[dzien] ??= []).push(wydarzenie);
  }

  for (const dzien of Object.keys(mapa)) {
    mapa[dzien].sort((a, b) => a.godzina.localeCompare(b.godzina) || a.id - b.id);
  }

  return mapa;
}
