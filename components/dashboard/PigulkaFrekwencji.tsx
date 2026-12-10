import {
  etykietaLicznika,
  maFrekwencje,
  type PodsumowanieFrekwencji,
} from '@/lib/deklaracje';

/**
 * Pigułka frekwencji przy wydarzeniu: same liczby w trzech kolorach —
 * zielona ilu jest obecnych, czerwona ilu nieobecnych, szara ilu jeszcze nie
 * odpowiedziało („9 │ 2 │ 5”).
 *
 * Ikony (✓ ✗ 🕐) zniknęły na prośbę trenera: w wierszu mobilnym trzy znaki
 * plus trzy liczby nie mieściły się w jednej linii, a symbol powtarzał to, co
 * i tak mówi kolor. Kolory zostały te same co na ekranie obecności
 * (`PasekFrekwencji`), więc trener czyta je w całej aplikacji tak samo:
 * zielony = obecny, czerwony = nieobecny, szary = jeszcze bez odpowiedzi.
 * Kto nie odróżnia kolorów, dostaje odpowiedź w `aria-label` i w `title`
 * każdego segmentu — po to one zostały.
 *
 * Jedna pigułka na OBA źródła: odpowiedzi rodziców (`deklaracje_obecnosci`)
 * i odhaczenia trenera (`obecnosc`). Scala je `scalFrekwencje`, a wpis trenera
 * wygrywa z deklaracją — dziecko zgłoszone przez rodzica jako nieobecne,
 * a potem odhaczone na treningu, liczy się raz i na zielono. Wcześniej obok
 * stała osobna plakietka „9 │ 2” z listy obecności, więc przy jednym
 * wydarzeniu widniały dwa różne liczniki nieobecnych i wyglądało to jak błąd
 * zliczania.
 *
 * Wiersz bez żadnych danych nie renderuje nic (`maFrekwencje`) — „0 / 0”
 * sugerowałoby, że frekwencja jest zerowa, a to po prostu brak informacji.
 *
 * Cyfry bez kontekstu nic nie mówią czytnikowi ekranu, więc cała pigułka ma
 * `role="img"` i pełne zdanie w `aria-label`; kolorowe segmenty są
 * `aria-hidden`.
 *
 * Kontrast pod słońcem: na boisku ekran telefonu jest ledwo widoczny, a to
 * 11-pikselowe cyfry. Dlatego segmenty mają mocniejsze wypełnienie (15% zamiast
 * 10%), grubszy krój (`font-extrabold`) i tekst w wariancie `-soft`, który
 * w obu paletach jest najbardziej skrajnym odcieniem: w jasnym motywie
 * najciemniejszym (`#14532d`, `#7f1d1d`), w ciemnym najjaśniejszym
 * (`#bbf7d0`, `#fecaca`). Szara liczba idzie na `text-fg-soft` — `fg-muted`
 * przy 65% krycia gubiło się na jasnym tle. Przedzielniki są w `bg-line-strong`,
 * bo `bg-line` (10–12% krycia) znikał w słońcu razem z podziałem segmentów.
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
      className={`inline-flex flex-shrink-0 items-center overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[11px] font-extrabold leading-none tabular-nums ${className}`.trim()}
    >
      {obecni > 0 && (
        <span
          title={etykietaLicznika('obecny', obecni)}
          className="bg-green-500/15 px-2 py-[5px] text-ok-soft"
        >
          {obecni}
        </span>
      )}
      {obecni > 0 && (nieobecni > 0 || bezOdpowiedzi > 0) && (
        <span aria-hidden="true" className="h-3 w-px self-center bg-line-strong" />
      )}
      {nieobecni > 0 && (
        <span
          title={etykietaLicznika('nieobecny', nieobecni)}
          className="bg-red-500/15 px-2 py-[5px] text-danger-soft"
        >
          {nieobecni}
        </span>
      )}
      {nieobecni > 0 && bezOdpowiedzi > 0 && (
        <span aria-hidden="true" className="h-3 w-px self-center bg-line-strong" />
      )}
      {bezOdpowiedzi > 0 && (
        <span
          title={`${bezOdpowiedzi} bez odpowiedzi`}
          className="bg-overlay-2 px-2 py-[5px] text-fg-soft"
        >
          {bezOdpowiedzi}
        </span>
      )}
    </span>
  );
}
