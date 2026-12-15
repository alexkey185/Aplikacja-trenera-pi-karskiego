'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

/**
 * Zielony `+` na liście drużyn.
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
      className="group fixed bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)] right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-ok/40 bg-ok/60 backdrop-blur-md text-fg shadow-lg shadow-ok/25 ring-1 ring-inset ring-fg/20 transition-all hover:bg-ok/80 active:bg-ok/90 hover:scale-110 active:scale-95 md:bottom-8 md:right-8"
      title="Dodaj nową drużynę"
      aria-label="Dodaj nową drużynę"
    >
      <Plus
        className="h-5 w-5 opacity-100 transition-transform group-hover:rotate-90"
        strokeWidth={2.5}
      />
    </Link>
  );
}
