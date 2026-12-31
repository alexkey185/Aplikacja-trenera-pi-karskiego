import { Ban } from 'lucide-react';

/**
 * Plakietka „ODWOŁANE” przy wydarzeniu, które trener odwołał.
 *
 * Wspólna dla wszystkich widoków (kalendarz i modal trenera, pulpit mobilny
 * i desktop, panel oraz kalendarz rodzica) — dziecko ma dostać ten sam,
 * jednoznaczny sygnał wszędzie, gdzie zobaczy ten termin. Kolory wyłącznie
 * z tokenów motywu (`danger-pill-*`), więc plakietka jest czytelna w obu
 * motywach.
 *
 * `uppercase` + `tracking-widest`: w polskim interfejsie to jedyny napis
 * krzyczany — i tak ma być, bo informuje, że zajęcia się nie odbędą.
 */
export function PlakietkaOdwolane({ className = '' }: { className?: string }) {
  return (
    <span
      data-testid="plakietka-odwolane"
      className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-danger-pill-line bg-danger-pill-bg px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-widest text-danger-strong ${className}`.trim()}
    >
      <Ban className="h-2.5 w-2.5" aria-hidden="true" />
      Odwołane
    </span>
  );
}
