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
      className="group fixed bottom-[calc(4.5rem_+_var(--safe-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ok-solid text-on-ok shadow-2xl shadow-green-500/50 transition-all hover:scale-110 hover:bg-ok-solid-hover hover:shadow-green-400/70 active:scale-95 md:bottom-8 md:right-8"
      title="Dodaj nową drużynę"
      aria-label="Dodaj nową drużynę"
    >
      <Plus className="h-7 w-7 transition-transform group-hover:rotate-90" strokeWidth={2.5} />
    </Link>
  );
}
