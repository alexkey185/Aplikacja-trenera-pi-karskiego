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
      className="group fixed bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))_+_68px)] right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-ok-solid text-on-ok shadow-[0_0_30px_var(--color-ok-glow)] transition-all hover:scale-110 hover:bg-ok-solid-hover active:scale-95 md:bottom-8 md:right-8"
      title="Dodaj nową drużynę"
      aria-label="Dodaj nową drużynę"
    >
      <Plus className="h-5 w-5 transition-transform group-hover:rotate-90" strokeWidth={2.5} />
    </Link>
  );
}
