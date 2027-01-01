import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

import { DrukujPlanPrzycisk } from '@/components/DrukujPlanPrzycisk';
import { PlanTygodniaDokument } from '@/components/PlanTygodniaDokument';
import { getAuthUserId } from '@/lib/auth';
import { linkPlanuTygodnia } from '@/lib/plan-tygodnia';
import { pobierzPlanTygodniaRodzica } from '@/lib/plan-tygodnia-serwer';

export const dynamic = 'force-dynamic';

const BAZA = '/rodzic/kalendarz/eksport';

/**
 * Plan tygodnia dla rodzica — ten sam arkusz A4 co u trenera, ale w trybie
 * `rodzic`: bez kolumny `Notatki trenera` i WYŁĄCZNIE z zajęciami drużyn
 * dzieci (zapytanie w `pobierzPlanTygodniaRodzica` ogranicza się do
 * `getDzieciRodzica()`, a RLS `players_select_parent` i tak nie odda obcej
 * drużyny).
 *
 * Poza layoutem `(rodzic)` (bez nagłówka i dolnej nawigacji), żeby wydruk był
 * czystym arkuszem — jak `/statystyki/druk`. Powrót prowadzi do
 * `/rodzic/kalendarz`.
 */
export default async function RodzicKalendarzEksportPage({
  searchParams,
}: {
  searchParams: Promise<{ tydzien?: string }>;
}) {
  const params = await searchParams;
  const userId = await getAuthUserId();
  if (!userId) redirect('/auth/login');

  const plan = await pobierzPlanTygodniaRodzica({ tydzien: params.tydzien });
  if (!plan) redirect('/rodzic/kalendarz');

  return (
    <div className="min-h-dvh overflow-x-clip bg-surface-0 px-4 py-5 text-fg print:p-0">
      <div className="druk-ukryj mx-auto mb-3 flex w-full max-w-[210mm] flex-wrap items-center gap-2">
        <Link
          href="/rodzic/kalendarz"
          className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2 sm:px-4"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
          Wróć do kalendarza
        </Link>

        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-overlay-1 p-1">
          <Link
            href={linkPlanuTygodnia({ baza: BAZA, tydzien: plan.poprzedni })}
            aria-label="Poprzedni tydzień"
            className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Link>
          <span className="min-w-0 truncate px-1 text-sm font-semibold text-fg">
            {plan.etykieta}
          </span>
          <Link
            href={linkPlanuTygodnia({ baza: BAZA, tydzien: plan.nastepny })}
            aria-label="Następny tydzień"
            className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <DrukujPlanPrzycisk />

        <span className="hidden text-xs text-fg-muted md:inline">
          W oknie druku: A4, orientacja pionowa, marginesy domyślne.
        </span>
      </div>

      <PlanTygodniaDokument plan={plan} tryb="rodzic" />
    </div>
  );
}
