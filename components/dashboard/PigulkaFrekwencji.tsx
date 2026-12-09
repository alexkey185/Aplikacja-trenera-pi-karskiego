import { Check, Clock, X } from 'lucide-react';
import {
  etykietaLicznika,
  maFrekwencje,
  type PodsumowanieFrekwencji,
} from '@/lib/deklaracje';

/**
 * Pigułka frekwencji przy wydarzeniu: zielona fajka + ilu jest obecnych,
 * czerwony krzyżyk + ilu nieobecnych, szary zegar + ilu jeszcze nie
 * odpowiedziało („✓ 7 │ ✗ 1 │ 🕐 7”).
 *
 * Jedna pigułka na OBA źródła: odpowiedzi rodziców (`deklaracje_obecnosci`)
 * i odhaczenia trenera (`obecnosc`). Scala je `scalFrekwencje`, a wpis trenera
 * wygrywa z deklaracją — dziecko zgłoszone przez rodzica jako nieobecne,
 * a potem odhaczone na treningu, liczy się raz i na zielono. Wcześniej obok
 * stała osobna plakietka „✓ 9 │ ✗ 2” z listy obecności, więc przy jednym
 * wydarzeniu widniały dwa różne liczniki nieobecnych i wyglądało to jak błąd
 * zliczania.
 *
 * Ten sam język wizualny co nagłówek ekranu `/kalendarz/[id]/obecnosc`
 * (`PasekFrekwencji`), więc trener czyta kolory tak samo w całej aplikacji:
 * zielony = obecny, czerwony = nieobecny, szary = jeszcze bez odpowiedzi.
 *
 * Wiersz bez żadnych danych nie renderuje nic (`maFrekwencje`) — „0 / 0”
 * sugerowałoby, że frekwencja jest zerowa, a to po prostu brak informacji.
 *
 * Cyfry bez kontekstu nic nie mówią czytnikowi ekranu, więc cała pigułka ma
 * `role="img"` i pełne zdanie w `aria-label`; kolorowe segmenty są
 * `aria-hidden`.
 */
export function PigulkaFrekwencji({
  podsumowanie,
  className = '',
}: {
  podsumowanie?: PodsumowanieFrekwencji;
  /** Dodatkowe klasy układu, gdy wiersz gospodarza potrzebuje innego ułożenia. */
  className?: string;
}) {
  const obecni = podsumowanie?.obecni ?? 0;
  const nieobecni = podsumowanie?.nieobecni ?? 0;
  const bezOdpowiedzi = Math.max(podsumowanie?.bezOdpowiedzi ?? 0, 0);

  if (!maFrekwencje(podsumowanie)) return null;

  const opis = [
    obecni > 0 ? etykietaLicznika('obecny', obecni) : null,
    nieobecni > 0 ? etykietaLicznika('nieobecny', nieobecni) : null,
    bezOdpowiedzi > 0 ? `${bezOdpowiedzi} bez odpowiedzi` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <span
      role="img"
      aria-label={`Frekwencja: ${opis}`}
      className={`inline-flex flex-shrink-0 items-center overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[11px] font-bold leading-none tabular-nums ${className}`.trim()}
    >
      {obecni > 0 && (
        <span className="inline-flex items-center gap-1 bg-green-500/10 px-1.5 py-[3px] text-ok-strong">
          <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3.5} />
          {obecni}
        </span>
      )}
      {obecni > 0 && (nieobecni > 0 || bezOdpowiedzi > 0) && (
        <span aria-hidden="true" className="h-3 w-px self-center bg-line" />
      )}
      {nieobecni > 0 && (
        <span className="inline-flex items-center gap-1 bg-red-500/10 px-1.5 py-[3px] text-danger-soft">
          <X aria-hidden="true" className="h-3 w-3" strokeWidth={3.5} />
          {nieobecni}
        </span>
      )}
      {nieobecni > 0 && bezOdpowiedzi > 0 && (
        <span aria-hidden="true" className="h-3 w-px self-center bg-line" />
      )}
      {bezOdpowiedzi > 0 && (
        <span
          title={`${bezOdpowiedzi} bez odpowiedzi`}
          className="inline-flex items-center gap-1 bg-overlay-2 px-1.5 py-[3px] text-fg-muted"
        >
          <Clock aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
          {bezOdpowiedzi}
        </span>
      )}
    </span>
  );
}
