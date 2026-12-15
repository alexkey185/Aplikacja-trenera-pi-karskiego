'use client';

import Link from 'next/link';

import {
  IkonaPlusFab,
  KLASA_FAB_SZKLO,
  POZYCJA_FAB_DESKTOP,
  POZYCJA_FAB_MOBILNA,
} from '@/components/FabPlus';

/**
 * Szklany `+` na liście drużyn.
 *
 * Wcześniej otwierał modal z `NowaDruzynaForm` obok przestarzałej karty
 * „+ Dodaj kolejną drużynę”, która linkowała do `/druzyny/nowa`. Po usunięciu
 * karty FAB jest jedyną akcją dodania na telefonie, więc prowadzi **prosto do
 * dedykowanej strony** `/druzyny/nowa` — ta sama trasa co w `TopBar` na
 * desktopie, bez dwóch równoległych ścieżek tworzenia drużyny.
 */
export function NewTeamFAB() {
  return (
    <Link
      href="/druzyny/nowa"
      className={`${KLASA_FAB_SZKLO} flex ${POZYCJA_FAB_MOBILNA} ${POZYCJA_FAB_DESKTOP}`}
      title="Dodaj nową drużynę"
      aria-label="Dodaj nową drużynę"
    >
      <IkonaPlusFab />
    </Link>
  );
}
