import { maFrekwencje, type PodsumowanieFrekwencji } from '@/lib/deklaracje';

/** Wspólna baza kółka: pełne zaokrąglenie, cieńsza krawędź i wyśrodkowana cyfra. */
const KOLO_BAZA =
  'inline-flex shrink-0 items-center justify-center rounded-full border font-extrabold tabular-nums leading-none';

/**
 * Średnice kółek i odstęp między nimi. Wartości w pikselach, nie w `rem`:
 * przy powiększonym tekście (`html { font-size: 24px }`) cyfra 11 px nadal
 * musi zmieścić się w kółku, a średnica nie może rosnąć razem z nią.
 */
const ROZMIARY = {
  sm: { kolo: 'h-[18px] w-[18px] text-[10px]', odstep: 'gap-0.5' },
  md: { kolo: 'h-5 w-5 text-[11px]', odstep: 'gap-1' },
} as const;

export type RozmiarPigulkiFrekwencji = keyof typeof ROZMIARY;

/**
 * Frekwencja przy wydarzeniu: trzy osobne, równe kółka z samymi liczbami —
 * zielone ilu jest obecnych, czerwone ilu nieobecnych, szare ilu jeszcze nie
 * odpowiedziało.
 *
 * Ikony zniknęły: w wierszu mobilnym trzy znaki plus trzy liczby nie mieściły
 * się w jednej linii, a kolor niesie tę informację sam. Kolory są semantyczne
 * i te same co na ekranie obecności (`PasekFrekwencji`): zielony = obecny,
 * czerwony = nieobecny, szary = jeszcze bez odpowiedzi.
 *
 * Wcześniej była to jedna pigułka z trzech sklejonych segmentów (`inline-grid
 * grid-cols-3`). Sklejone pola czytały się jak „9│2│5” — jedna liczba z
 * kreskami, a nie trzy niezależne odpowiedzi. Teraz każde kółko jest osobne
 * (`rounded-full`) i oddzielone odstępem, więc wzrok rozdziela je bez kresek,
 * a cyfra nie może „przeciec” do sąsiada.
 *
 * Stała średnica (`h-5 w-5` w rozmiarze `md`, `h-[18px] w-[18px]` w `sm`)
 * sprawia, że kółko z „9” i z „16” ma dokładnie ten sam wymiar — wiersze nie
 * „skaczą”, a strzałka po prawej ma stały odstęp. Domyślny `md` obsługuje
 * listy i karty pulpitu; `sm` jest dla wąskich kolumn, gdzie `md` zjadałby
 * miejsce na tytuł wydarzenia.
 *
 * Jedna pigułka na OBA źródła: odpowiedzi rodziców (`deklaracje_obecnosci`)
 * i odhaczenia trenera (`obecnosc`). Scala je `scalFrekwencje`, a wpis trenera
 * wygrywa z deklaracją — dziecko zgłoszone przez rodzica jako nieobecne,
 * a potem odhaczone na treningu, liczy się raz i na zielono.
 *
 * Wiersz bez żadnych danych nie renderuje nic (`maFrekwencje`) — trzy zera
 * sugerowałyby, że frekwencja jest zerowa, a to po prostu brak informacji.
 *
 * Cyfry bez kontekstu nic nie mówią czytnikowi ekranu, więc całość ma
 * `role="img"` i pełne zdanie w `aria-label` („Obecni: 3, nieobecni: 1, brak
 * odpowiedzi: 7”); `title` każdego kółka powtarza jego znaczenie.
 *
 * Kontrast pod słońcem: na boisku ekran telefonu jest ledwo widoczny, a to
 * 10–11-pikselowe cyfry. Zamiast pełnego, przygniatającego bloku koloru
 * kółka mają średnio nasycony tint (`bg-ok-pill-bg`, 22% w jasnym i 28%
 * w ciemnym motywie) z ciemnymi lub jasnymi cyframi `text-ok-strong`, a
 * czerwone analogicznie `bg-danger-pill-bg` z `text-danger-strong`. Obie pary
 * mają kontrast AA na tintowym tle (pilnuje tego `lib/theme-tokens.test.ts`).
 * Trzecie kółko zostaje neutralne (`bg-surface-2` z `text-fg-muted`) i ma
 * mocniejszą krawędź `border-line-strong`, żeby na ciemnej karcie nie
 * zlewało się z tłem.
 */
export function PigulkaFrekwencji({
  podsumowanie,
  size = 'md',
  className = '',
}: {
  podsumowanie?: PodsumowanieFrekwencji;
  /** `sm` dla wąskich kolumn, `md` (domyślny) dla list i kart. */
  size?: RozmiarPigulkiFrekwencji;
  /** Dodatkowe klasy układu, gdy wiersz gospodarza potrzebuje innego ułożenia. */
  className?: string;
}) {
  const obecni = podsumowanie?.obecni ?? 0;
  const nieobecni = podsumowanie?.nieobecni ?? 0;
  const bezOdpowiedzi = Math.max(podsumowanie?.bezOdpowiedzi ?? 0, 0);

  if (!maFrekwencje(podsumowanie)) return null;

  const opis = `Obecni: ${obecni}, nieobecni: ${nieobecni}, brak odpowiedzi: ${bezOdpowiedzi}`;
  const { kolo, odstep } = ROZMIARY[size];

  return (
    <span
      role="img"
      aria-label={opis}
      title={opis}
      className={`inline-flex shrink-0 items-center whitespace-nowrap ${odstep} ${className}`.trim()}
    >
      <span
        title={`Obecni: ${obecni}`}
        className={`${KOLO_BAZA} ${kolo} border-ok-pill-line bg-ok-pill-bg text-ok-strong`}
      >
        {obecni}
      </span>
      <span
        title={`Nieobecni: ${nieobecni}`}
        className={`${KOLO_BAZA} ${kolo} border-danger-pill-line bg-danger-pill-bg text-danger-strong`}
      >
        {nieobecni}
      </span>
      <span
        title={`Brak odpowiedzi: ${bezOdpowiedzi}`}
        className={`${KOLO_BAZA} ${kolo} border-line-strong bg-surface-2 text-fg-muted`}
      >
        {bezOdpowiedzi}
      </span>
    </span>
  );
}

