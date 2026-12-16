import { maFrekwencje, type PodsumowanieFrekwencji } from '@/lib/deklaracje';

/** Stały rozmiar każdego z trzech segmentów — 1- i 2-cyfrowe liczby nie zmieniają pigułki. */
const KLASA_SEGMENTU = 'flex h-5 w-6 shrink-0 items-center justify-center';

/**
 * Pigułka frekwencji przy wydarzeniu: same liczby w trzech równych kolumnach —
 * zielona ilu jest obecnych, czerwona ilu nieobecnych, szara ilu jeszcze nie
 * odpowiedziało („9 │ 2 │ 5”).
 *
 * Ikony zniknęły: w wierszu mobilnym trzy znaki plus trzy liczby nie
 * mieściły się w jednej linii, a kolor niesie tę informację sam. Kolory są
 * semantyczne i te same co na ekranie obecności (`PasekFrekwencji`):
 * zielony = obecny, czerwony = nieobecny, szary = jeszcze bez odpowiedzi.
 *
 * Trzy równe kolumny (`inline-grid grid-cols-3`) i stałe wymiary segmentów
 * sprawiają, że pigułka ma identyczną szerokość i wysokość w każdym wierszu —
 * niezależnie od tego, czy liczba ma jedną czy dwie cyfry. Dzięki temu
 * pigułki nie „skaczą” między wierszami, a strzałka po prawej ma stały odstęp.
 *
 * Jedna pigułka na OBA źródła: odpowiedzi rodziców (`deklaracje_obecnosci`)
 * i odhaczenia trenera (`obecnosc`). Scala je `scalFrekwencje`, a wpis trenera
 * wygrywa z deklaracją — dziecko zgłoszone przez rodzica jako nieobecne,
 * a potem odhaczone na treningu, liczy się raz i na zielono.
 *
 * Wiersz bez żadnych danych nie renderuje nic (`maFrekwencje`) — „0 │ 0 │ 0”
 * sugerowałoby, że frekwencja jest zerowa, a to po prostu brak informacji.
 *
 * Cyfry bez kontekstu nic nie mówią czytnikowi ekranu, więc cała pigułka ma
 * `role="img"` i pełne zdanie w `aria-label` („Obecni: 3, nieobecni: 1, brak
 * odpowiedzi: 7”); `title` każdego segmentu powtarza jego znaczenie.
 *
 * Kontrast pod słońcem: na boisku ekran telefonu jest ledwo widoczny, a to
 * 11-pikselowe cyfry. Dlatego segmenty mają mocniejsze wypełnienie (15%),
 * grubszy krój (`font-extrabold`) i tekst w wariancie `-soft`, czyli
 * najbardziej skrajnym odcieniu w obu paletach. Szara liczba idzie na
 * `text-fg-soft`, bo `fg-muted` gubiło się na jasnym tle. Przedzielniki
 * pochodzą z `divide-line-strong`, żeby podział był czytelny również w słońcu.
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

  const opis = `Obecni: ${obecni}, nieobecni: ${nieobecni}, brak odpowiedzi: ${bezOdpowiedzi}`;

  return (
    <span
      role="img"
      aria-label={opis}
      title={opis}
      className={`inline-grid shrink-0 grid-cols-3 divide-x divide-line-strong overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[11px] font-extrabold leading-none tabular-nums ${className}`.trim()}
    >
      <span
        title={`Obecni: ${obecni}`}
        className={`${KLASA_SEGMENTU} bg-ok/15 text-ok-soft`}
      >
        {obecni}
      </span>
      <span
        title={`Nieobecni: ${nieobecni}`}
        className={`${KLASA_SEGMENTU} bg-danger/15 text-danger-soft`}
      >
        {nieobecni}
      </span>
      <span
        title={`Brak odpowiedzi: ${bezOdpowiedzi}`}
        className={`${KLASA_SEGMENTU} bg-overlay-2 text-fg-soft`}
      >
        {bezOdpowiedzi}
      </span>
    </span>
  );
}
