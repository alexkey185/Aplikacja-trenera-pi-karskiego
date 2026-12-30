'use client';

import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Palmtree,
  Plus,
} from 'lucide-react';
import {
  IkonaPlusFab,
  KLASA_FAB_SZKLO,
  POZYCJA_FAB_DESKTOP,
  POZYCJA_FAB_MOBILNA,
} from '@/components/FabPlus';
import { ModalDnia } from '@/components/ModalDnia';
import { SiatkaMiesiaca } from '@/components/SiatkaMiesiaca';
import {
  etykietaDruzyny,
  formatLiczbeWydarzen,
  getKolorDruzyny,
  odmienPoLiczbie,
} from '@/lib/dashboard-prezentacja';
import { MONTHS_PL } from '@/lib/dates';
import { filtrujUsuniete, type UsunieteWydarzenie } from '@/lib/kalendarz-usuwanie';
import {
  domyslnyDzienWMiesiacu,
  filtrujMapeDruzyny,
  kropkiWydarzen,
  liczbaWydarzenWRoku,
  miesiacKlucz,
  wydarzeniaDruzyny,
} from '@/lib/kalendarz-miesiac';
import { useModalBack } from '@/lib/modal-back';
import {
  grupujOkresy,
  okresDlaDnia,
  okresyDruzyny,
  type DruzynaSkrot,
  type OkresWolny,
} from '@/lib/okresy-wolne';
import { nazwaSwieta } from '@/lib/swieta';
import { MIESIACE_SKROT } from './constants';
import { OkresyWolneDrawer } from './OkresyWolneDrawer';
import { PanelDnia } from './PanelDnia';
import type { WydarzenieKalendarza } from './types';
import { grupujPoDniach } from './utils';

/**
 * Cztery kategorie podsumowania miesiąca — zawsze wszystkie, także z zerami.
 * Formy odmiany: 1 / 2–4 / reszta („1 trening”, „4 treningi”, „0 treningów”).
 *
 * `trening_motoryczny` wchodzi do „Treningi” (z dopiskiem „w tym N motor.”),
 * żeby suma czterech kategorii równała się pigułce „X wydarzeń”.
 */
const POZYCJE_MIESIACA = [
  { typ: 'trening', typy: ['trening', 'trening_motoryczny'], etykieta: 'Treningi', formy: ['trening', 'treningi', 'treningów'] },
  { typ: 'mecz', typy: ['mecz'], etykieta: 'Mecze', formy: ['mecz', 'mecze', 'meczów'] },
  { typ: 'sparing', typy: ['sparing'], etykieta: 'Sparingi', formy: ['sparing', 'sparingi', 'sparingów'] },
  { typ: 'turniej', typy: ['turniej'], etykieta: 'Turnieje', formy: ['turniej', 'turnieje', 'turniejów'] },
] as const;

const ZAPYTANIE_DESKTOP = '(min-width: 768px)';

/** Subskrypcja `matchMedia` dla `useSyncExternalStore` (bez `useEffect`). */
function subskrybujDesktop(callback: () => void): () => void {
  const mql = window.matchMedia(ZAPYTANIE_DESKTOP);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function czyDesktop(): boolean {
  return window.matchMedia(ZAPYTANIE_DESKTOP).matches;
}

function czyDesktopSerwer(): boolean {
  return false;
}

/**
 * Kalendarz trenera — jeden widok na telefon i komputer.
 *
 * Wcześniej telefon dostawał osobną listę tygodni, a komputer siatkę miesiąca;
 * wyglądały jak dwa różne ekrany i tylko desktop pokazywał liczby wydarzeń.
 * Teraz oba widoki rysują tę samą siatkę miesiąca, a cała logika (podział na
 * dni, liczenie miesięcy) jest w `lib/kalendarz-miesiac.ts`.
 *
 * Dane przychodzą z serwera jednym zapytaniem na okno ±1 rok, więc zmiana
 * miesiąca i kliknięcie dnia są natychmiastowe — bez kolejnych zapytań.
 *
 * Nagłówek to jeden wiersz: strzałki i tytuł, który po dotknięciu rozwija
 * siatkę 12 miesięcy z liczbami wydarzeń. Wcześniej pod tytułem wisiał pasek
 * dwunastu podpisanych kafelków — zajmował ~96 px, czyli piątą część wysokości
 * telefonu, i w większości pokazywał zera.
 *
 * Podsumowanie miesiąca to teraz pigułka `13 wydarzeń` w belce miesiąca
 * (Opcja C): kliknięcie rozwija pod belką cztery kategorie (Treningi / Mecze /
 * Sparingi / Turnieje). Na telefonie panel startuje zwinięty, więc karta
 * kalendarza zaczyna się od dni tygodnia, a panel dnia jest od razu widoczny
 * bez przewijania; od `md` podsumowanie jest rozwinięte. Pasek
 * `StatystykiMiesiaca` nad siatką zniknął, a z legendy pod siatką zostały
 * wyłącznie pigułki filtrowania drużyn.
 *
 * Od `md` belka miesiąca jest JEDNYM wierszem: nawigacja miesięcy po lewej,
 * a po prawej pigułka podsumowania, okresy wolne i skrót „+ Dodaj” do nowego
 * wydarzenia. Wcześniej podsumowanie wisiało w osobnym, pełnoszerokościowym
 * wierszu między belką a siatką — na komputerze zabierało ~60 px wysokości
 * i wyglądało jak druga belka nad kalendarzem. Telefon (`< md`) zostaje przy
 * dotychczasowym układzie: osobnym wierszu pod belką i przycisku okresów
 * wolnych z ikoną palmy. Dwie wersje belki są rozłączne (`desktop` czyta
 * `matchMedia`), więc `data-testid="pasek-miesiaca"` i
 * `data-testid="pasek-podsumowania"` zostają unikalne w drzewie.
 *
 * Kalendarz pokazuje wydarzenia **wszystkich** drużyn trenera (przełącznik
 * w nagłówku wybiera tylko tę, do której trafią nowe wydarzenia), więc przy
 * liczniku stoi dopisek „wszystkie drużyny”, a w legendzie pod siatką każda
 * drużyna jest pigułką-włącznikiem: dotknięcie zawęża siatkę, licznik i panel
 * dnia do wybranych drużyn. Filtr nie potrzebuje osobnego paska wysokości.
 *
 * Okresy wolne mają przycisk w pasku miesiąca, który otwiera panel zarządzania
 * w portalu (drawer na telefonie, okno od `sm`). Ta sama lista i formularz są
 * też dostępne pod bezpośrednią trasą `/kalendarz/okresy-wolne`. Wcześniej karta
 * z listą i formularzem stała pod panelem dnia: prawa kolumna rosła w dół
 * (a na telefonie lista przerw lądowała pod siatką, czyli poza pierwszym
 * ekranem), żółty baner przerwy pojawiał się w dwóch miejscach naraz, a przy
 * dwóch–trzech wydarzeniach w dniu panel dnia wypychał kartę okresów jeszcze
 * niżej. Teraz baner jest wyłącznie w panelu klikniętego dnia.
 */
export function KalendarzKlient({
  wydarzenia,
  okresyWolne,
  druzyny,
  aktywnaDruzynaId,
  dzis,
  rokBiezacy,
}: {
  wydarzenia: readonly WydarzenieKalendarza[];
  /**
   * Przerwy WSZYSTKICH drużyn trenera — kalendarz maluje tylko aktywne
   * (z przełącznika w nagłówku), a przycisk „Okresy wolne” pokazuje, ile przerw
   * jest wpisanych w ogóle, i otwiera panel ich zarządzania.
   */
  okresyWolne: readonly OkresWolny[];
  /** Wszystkie drużyny trenera — panel okresów pozwala wybrać, kogo dotyczą. */
  druzyny: readonly DruzynaSkrot[];
  /** Drużyna z przełącznika w nagłówku — jej przerwy maluje siatka i panel dnia. */
  aktywnaDruzynaId: string;
  /** Dzisiejsza data `YYYY-MM-DD` (liczona na serwerze, w strefie Warszawy). */
  dzis: string;
  rokBiezacy: number;
}) {
  const rokMin = rokBiezacy - 1;
  const rokMax = rokBiezacy + 1;
  const biezacyMiesiacIdx = Number(dzis.slice(5, 7)) - 1;

  /**
   * Wydarzenia usunięte w tej sesji — chowamy je od razu, zanim
   * `router.refresh()` przyniesie świeże propsy z serwera. Dzięki temu po
   * potwierdzeniu usunięcia znikają z kropki dnia, licznika miesiąca i panelu
   * dnia (zero „widmowych” wydarzeń po ponownym otwarciu tego samego dnia).
   */
  const [usuniete, setUsuniete] = useState<readonly UsunieteWydarzenie[]>([]);
  const wydarzeniaWidoczne = useMemo(
    () => filtrujUsuniete(wydarzenia, usuniete),
    [wydarzenia, usuniete],
  );

  const mapa = useMemo(() => grupujPoDniach(wydarzeniaWidoczne), [wydarzeniaWidoczne]);

  const [rok, setRok] = useState(rokBiezacy);
  const [miesiacIdx, setMiesiacIdx] = useState(biezacyMiesiacIdx);
  const [wybrany, setWybrany] = useState(() =>
    domyslnyDzienWMiesiacu(grupujPoDniach(wydarzenia), rokBiezacy, biezacyMiesiacIdx, dzis),
  );
  /** Czy pod tytułem rozwinięty jest wybór miesiąca. */
  const [wyborOtwarty, setWyborOtwarty] = useState(false);
  /** Wydarzenie z panelu dnia, dla którego otwarty jest modal (jak na pulpicie). */
  const [modalWydarzenie, setModalWydarzenie] = useState<WydarzenieKalendarza | null>(null);
  /**
   * Filtr drużyny z pigułek pod siatką. `null` = wszystkie drużyny przypisane
   * trenerowi — tak wygląda Plan po wejściu w zakładkę. Tapnięcie pigułki
   * `2014` zawęża CAŁY widok (siatka, liczniki, okresy wolne, panel dnia) do
   * tej jednej drużyny; ponowne tapnięcie albo „Wszystkie” wraca do `null`.
   *
   * Filtr jest lokalny: nie dotyka przełącznika aktywnej drużyny w górnym
   * pasku ani ciasteczka sesyjnego i nie znika przy zmianie miesiąca.
   */
  const [filtrDruzyny, setFiltrDruzyny] = useState<string | null>(null);
  /**
   * Podsumowanie miesiąca (Opcja C): pigułka w belce miesiąca rozwija panel
   * z czterema kategoriami. Domyślnie ZWINIĘTE na telefonie (`< md`) — panel
   * dnia ma być widoczny od razu, bez przewijania; od `md` startuje otwarte.
   * `useSyncExternalStore` czyta `matchMedia` bez `useEffect` (SSR i pierwszy
   * render klienta zwracają `false`), a kliknięcie użytkownika ma pierwszeństwo.
   */
  const desktop = useSyncExternalStore(subskrybujDesktop, czyDesktop, czyDesktopSerwer);
  const [wyborPodsumowania, setWyborPodsumowania] = useState<boolean | null>(null);
  const podsumowanieOtwarte = wyborPodsumowania ?? desktop;

  /** Mapa po filtrze — z niej rysują się kropki w siatce i liczby w miesiącach. */
  const mapaWidoczne = useMemo(
    () => filtrujMapeDruzyny(mapa, filtrDruzyny),
    [mapa, filtrDruzyny],
  );

  /**
   * Siatka potrzebuje tylko koloru kropki i klucza wydarzenia — reszta pól
   * (typ, rywal, wyniki) jest zbędna w kratce, a przez granicę komponentów
   * przechodzi wtedy jeden mały kształt, wspólny z kalendarzem rodzica.
   */
  const mapaKropek = useMemo(
    () => kropkiWydarzen(mapaWidoczne, (wydarzenie) => wydarzenie.druzyna_kolor),
    [mapaWidoczne],
  );

  /**
   * Przerwy do MALOWANIA kalendarza — z tego samego filtra co wydarzenia.
   * Wcześniej szły z przełącznika aktywnej drużyny w nagłówku, więc tapnięcie
   * pigułki `2014` nie zmieniało pomarańczowych zaznaczeń w ogóle.
   */
  const okresyWidoczne = useMemo(
    () => okresyDruzyny(okresyWolne, filtrDruzyny),
    [okresyWolne, filtrDruzyny],
  );

  /**
   * Liczba na przycisku w pasku miesiąca. Liczymy GRUPY, nie wiersze: przerwa
   * „dla wszystkich drużyn” to w bazie po wierszu na drużynę, a trener myśli
   * o niej jak o jednej przerwie — inaczej przycisk pokazywałby „(3)” dla
   * jednych ferii w trzyzespołowym klubie. Po filtrze liczymy tylko przerwy
   * wybranej drużyny (albo wszystkie, gdy filtr stoi na „Wszystkie”).
   */
  const liczbaPrzerw = useMemo(() => grupujOkresy(okresyWidoczne).length, [okresyWidoczne]);

  const licznikiMiesiecy = useMemo(
    () => liczbaWydarzenWRoku(mapaWidoczne, rok),
    [mapaWidoczne, rok],
  );

  const wydarzeniaDnia = mapaWidoczne[wybrany] ?? [];
  const swieto = nazwaSwieta(wybrany);
  const okresWolnyDnia = okresDlaDnia(wybrany, okresyWidoczne);

  const wydarzeniaMiesiaca = useMemo(() => {
    const prefiks = miesiacKlucz(rok, miesiacIdx);
    return Object.values(mapa)
      .flat()
      .filter((wydarzenie) => wydarzenie.data.startsWith(prefiks));
  }, [mapa, rok, miesiacIdx]);

  /** Wydarzenia miesiąca po filtrze — z nich liczy się pigułka i panel podsumowania. */
  const wydarzeniaMiesiacaWidoczne = useMemo(
    () => wydarzeniaDruzyny(wydarzeniaMiesiaca, filtrDruzyny),
    [wydarzeniaMiesiaca, filtrDruzyny],
  );

  /**
   * Liczniki kategorii w wybranym miesiącu — z jednego, już przefiltrowanego
   * zbioru (`licznikiMiesiaca`), więc pigułka `X wydarzeń` i cztery kategorie po
   * rozwinięciu zawsze się zgadzają. Wszystko lokalnie, bez zapytań do bazy.
   */
  const licznikiMiesiaca = useMemo(() => {
    return POZYCJE_MIESIACA.map(({ typ, typy, etykieta, formy }) => ({
      typ,
      etykieta,
      formy,
      ile: wydarzeniaMiesiacaWidoczne.filter((w) =>
        (typy as readonly string[]).includes(w.typ),
      ).length,
      motor:
        typ === 'trening'
          ? wydarzeniaMiesiacaWidoczne.filter((w) => w.typ === 'trening_motoryczny').length
          : 0,
    }));
  }, [wydarzeniaMiesiacaWidoczne]);
  const liczbaWydarzenMiesiaca = wydarzeniaMiesiacaWidoczne.length;

  /**
   * Pigułki drużyn liczone z PEŁNEGO okna (±1 rok) plus wszystkie drużyny
   * trenera z propsów — gdyby liczyć je z przefiltrowanego zbioru, wybrana
   * drużyna zniknęłaby razem ze swoją pigułką i nie dałoby się wrócić do
   * „Wszystkie”. Dzięki temu lista pigułek nie skacze też przy zmianie miesiąca.
   */
  const druzynyLegendy = useMemo(
    () => zbierzDruzyny(wydarzeniaWidoczne, druzyny),
    [wydarzeniaWidoczne, druzyny],
  );

  /**
   * Jedno tapnięcie w pigułkę: nieaktywna zawęża widok do tej drużyny,
   * a ponowne tapnięcie w już aktywną wraca do `null` (wszystkie drużyny).
   */
  function wybierzDruzyne(id: string) {
    setFiltrDruzyny((poprzedni) => (poprzedni === id ? null : id));
  }

  function pokazMiesiac(rokDocelowy: number, idxDocelowy: number) {
    if (rokDocelowy < rokMin || rokDocelowy > rokMax) return;
    setWyborOtwarty(false);
    setRok(rokDocelowy);
    setMiesiacIdx(idxDocelowy);
    // Po zmianie miesiąca zaznaczamy dzień, który ma treść — inaczej panel
    // dnia pokazywałby pusty 1. dzień miesiąca mimo zaplanowanych zajęć.
    // Liczymy po przefiltrowanej mapie, żeby przy aktywnym filtrze drużyny
    // zaznaczyć dzień z JEJ wydarzeniami, a nie z wydarzeniami innej drużyny.
    setWybrany(domyslnyDzienWMiesiacu(mapaWidoczne, rokDocelowy, idxDocelowy, dzis));
  }

  const przesun = (delta: number) => {
    const suma = rok * 12 + miesiacIdx + delta;
    pokazMiesiac(Math.floor(suma / 12), ((suma % 12) + 12) % 12);
  };

  const wBiezacymMiesiacu = rok === rokBiezacy && miesiacIdx === biezacyMiesiacIdx;
  /** Panel (drawer) okresów wolnych otwierany jednym tapnięciem z paska miesiąca. */
  const [okresyOtwarte, setOkresyOtwarte] = useState(false);
  const panelDniaRef = useRef<HTMLDivElement>(null);

  /**
   * Po udanym usunięciu (pojedynczego wydarzenia albo całej serii) wracamy
   * od razu do widoku Planu: modal dnia znika razem z oknem potwierdzenia,
   * a toast „Wydarzenie usunięte” widać już nad siatką miesiąca. Wydarzenie
   * (albo cała seria po `cykl_id`) chowa się lokalnie od razu, żeby kropka
   * dnia i liczniki miesiąca przeliczyły się bez czekania na `router.refresh()`
   * — ten domyka stan z serwera.
   */
  function poUsunieciuWydarzenia(usuniety: UsunieteWydarzenie) {
    setUsuniete((poprzednie) => [...poprzednie, usuniety]);
    setModalWydarzenie(null);
  }

  /**
   * Wybór dnia w siatce: najpierw panel dnia, a jeśli przy 360 px wystaje
   * poniżej dolnej krawędzi ekranu (siatka + belka + podsumowanie), delikatnie
   * domykamy przewinięcie do panelu. `block: 'nearest'` nie rusza strony,
   * gdy panel już widać, a `prefers-reduced-motion` wyłącza animację.
   */
  function wybierzDzien(iso: string) {
    setWybrany(iso);
    requestAnimationFrame(() => {
      const panel = panelDniaRef.current;
      if (!panel) return;
      const ramka = panel.getBoundingClientRect();
      if (ramka.bottom <= window.innerHeight) return;
      const ograniczonyRuch = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({
        behavior: ograniczonyRuch ? 'auto' : 'smooth',
        block: 'nearest',
      });
    });
  }

  // Wybór miesiąca jest warstwą historii: na Androidzie „wstecz” zamyka
  // otwarte menu, zamiast wychodzić z kalendarza. Drawer okresów wolnych ma
  // własną obsługę historii w `OkresyWolneDrawer`.
  useModalBack({ otwarty: wyborOtwarty, onZamknij: () => setWyborOtwarty(false) });

  /** Etykieta wybranej drużyny (np. `2014`) — do stanów pustych i opisu filtra. */
  const etykietaFiltruDruzyny = filtrDruzyny
    ? (druzynyLegendy.find((druzyna) => druzyna.id === filtrDruzyny)?.etykieta ?? null)
    : null;

  return (
    // Siatka obejmuje cały ekran, bo belka miesiąca ma się kończyć tam, gdzie
    // karta kalendarza — wcześniej stała nad siatką na całą szerokość strony
    // (razem z prawą kolumną panelu dnia) i wyglądała jak osobny pasek.
    <div className="grid w-full grid-cols-1 items-start gap-2 pb-2 md:gap-4 md:pb-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:pb-8">
      <section
        className="rounded-2xl border border-line bg-surface-1/80 p-[6px] sm:p-2 xl:col-start-1 xl:row-start-1"
        aria-label="Wybór miesiąca"
      >
        {/* Pasek miesiąca ma dwie wersje, rozłączne przez `matchMedia`.
            Telefon (`< md`): stałe wymiary w `px`, bo przy root font 24 px
            (150% tekstu) rem-owe `h-9`, `gap-1.5` i padding rozdymały pasek,
            a tytuł ucinał rok. Zostają cztery elementy w jednym rzędzie
            (poprzedni, tytuł, następny, przycisk okresów wolnych z ikoną
            palmy i licznikiem). Od `sm` wraca pełny układ z podpisem przycisku
            i skrótem „Dziś”. Desktop (`>= md`): jeden wiersz z nawigacją
            miesięcy po lewej i akcjami miesiąca po prawej. */}
        {desktop ? (
          <div data-testid="pasek-miesiaca" className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => przesun(-1)}
              disabled={rok === rokMin && miesiacIdx === 0}
              aria-label="Poprzedni miesiąc"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setWyborOtwarty((otwarty) => !otwarty)}
              onKeyDown={(zdarzenie) => {
                if (zdarzenie.key === 'Escape') {
                  setWyborOtwarty(false);
                }
              }}
              aria-expanded={wyborOtwarty}
              aria-label={`Wybór miesiąca: ${MONTHS_PL[miesiacIdx]} ${rok}`}
              className={`flex h-9 min-w-0 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-bold capitalize transition-colors ${
                wyborOtwarty
                  ? 'border-green-500/50 bg-green-500/15 text-fg'
                  : 'border-transparent text-fg hover:bg-surface-2'
              }`}
            >
              <span className="whitespace-nowrap">{MONTHS_PL[miesiacIdx]}</span>
              <span className="whitespace-nowrap tabular-nums">{rok}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform ${
                  wyborOtwarty ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => przesun(1)}
              disabled={rok === rokMax && miesiacIdx === 11}
              aria-label="Następny miesiąc"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {!wBiezacymMiesiacu && (
              <button
                type="button"
                onClick={() => pokazMiesiac(rokBiezacy, biezacyMiesiacIdx)}
                className="h-9 flex-shrink-0 rounded-full px-2 text-[11px] font-semibold text-ok transition-colors hover:text-green-400"
              >
                Dziś
              </button>
            )}

            {/* Prawa strona belki: pigułka podsumowania (rozwija cztery
                kategorie pod belką), panel okresów wolnych i skrót do nowego
                wydarzenia. Podpis „Dodaj” jest krótki, żeby przy 768 px
                zmieścił się w jednym rzędzie z nawigacją miesięcy — nazwę
                dostępną niesie `aria-label`, więc czytnik nie słyszy skrótu. */}
            <div className="ml-auto flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                data-testid="pasek-podsumowania"
                onClick={() => setWyborPodsumowania(!podsumowanieOtwarte)}
                aria-expanded={podsumowanieOtwarte}
                aria-controls="podsumowanie-miesiaca"
                aria-label={`Podsumowanie miesiąca: ${liczbaWydarzenMiesiaca} ${formatLiczbeWydarzen(liczbaWydarzenMiesiaca)}`}
                className={`inline-flex h-9 flex-shrink-0 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                  podsumowanieOtwarte
                    ? 'border-green-500/40 bg-green-500/10 text-ok'
                    : 'border-line bg-surface-2/70 text-fg-soft hover:bg-surface-2 hover:text-fg'
                }`}
              >
                <span className="tabular-nums">
                  {liczbaWydarzenMiesiaca} {formatLiczbeWydarzen(liczbaWydarzenMiesiaca)}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform ${
                    podsumowanieOtwarte ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => setOkresyOtwarte(true)}
                aria-label={
                  liczbaPrzerw > 0
                    ? `Okresy wolne — ${liczbaPrzerw} ${liczbaPrzerw === 1 ? 'przerwa' : 'przerwy'}`
                    : 'Okresy wolne — brak wpisanych przerw'
                }
                aria-haspopup="dialog"
                data-testid="przycisk-okresy-wolne"
                className="inline-flex h-9 flex-shrink-0 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2/70 px-3 text-[12px] font-semibold text-fg-soft transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <Palmtree className="h-4 w-4 flex-shrink-0 text-warn" aria-hidden="true" />
                Okresy wolne
                <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-warn/15 px-1 text-[10px] font-bold leading-[18px] text-warn tabular-nums">
                  {liczbaPrzerw}
                </span>
              </button>

              <Link
                href={`/kalendarz/nowy?data=${wybrany}`}
                aria-label="Nowe wydarzenie"
                className="inline-flex h-9 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-ok-solid px-3.5 text-[12px] font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Dodaj
              </Link>
            </div>
          </div>
        ) : (
        <div
          data-testid="pasek-miesiaca"
          className="relative flex items-center gap-0.5 sm:gap-2"
        >
          <button
            type="button"
            onClick={() => przesun(-1)}
            disabled={rok === rokMin && miesiacIdx === 0}
            aria-label="Poprzedni miesiąc"
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30 sm:h-9 sm:w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {/* Nazwa miesiąca i rok w JEDNEJ linii (`whitespace-nowrap`) — po
              wydzieleniu podsumowania do osobnego wiersza między belką a
              siatką „Grudzień 2026” mieści się przy 360 px między strzałkami
              i przyciskiem okresów wolnych. Chevron wyboru miesiąca chowa się
              na telefonie, od `sm` wraca razem z pełnym układem. */}
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => setWyborOtwarty((otwarty) => !otwarty)}
              onKeyDown={(zdarzenie) => {
                if (zdarzenie.key === 'Escape') {
                  setWyborOtwarty(false);
                }
              }}
              aria-expanded={wyborOtwarty}
              aria-label={`Wybór miesiąca: ${MONTHS_PL[miesiacIdx]} ${rok}`}
              className={`flex h-[44px] min-h-[44px] min-w-0 touch-manipulation items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 text-[13px] font-bold capitalize transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 sm:text-sm ${
                wyborOtwarty
                  ? 'border-green-500/50 bg-green-500/15 text-fg'
                  : 'border-line bg-surface-2/70 text-fg hover:bg-surface-2'
              }`}
            >
              <span className="whitespace-nowrap">{MONTHS_PL[miesiacIdx]}</span>
              <span className="whitespace-nowrap tabular-nums">{rok}</span>
              <ChevronDown
                className={`hidden h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform sm:block ${
                  wyborOtwarty ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {!wBiezacymMiesiacu && (
            <button
              type="button"
              onClick={() => pokazMiesiac(rokBiezacy, biezacyMiesiacIdx)}
              className="hidden flex-shrink-0 px-1 text-[11px] font-semibold text-ok transition-colors hover:text-green-400 sm:inline-flex"
            >
              Dziś
            </button>
          )}

          <button
            type="button"
            onClick={() => przesun(1)}
            disabled={rok === rokMax && miesiacIdx === 11}
            aria-label="Następny miesiąc"
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30 sm:h-9 sm:w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Wejście do okresów wolnych. To teraz jedyna akcja w tym miejscu,
              więc zamiast menu „…” jest bezpośredni przycisk otwierający panel
              (drawer) jednym tapnięciem. Na telefonie pokazuje ikonę palmy
              i licznik przerw, a od `sm` dochodzi podpis „Okresy wolne”.
              Liczymy GRUPY przerw, nie wiersze — przerwa „dla wszystkich
              drużyn” to w bazie po wierszu na drużynę. */}
          <button
            type="button"
            onClick={() => setOkresyOtwarte(true)}
            aria-label={
              liczbaPrzerw > 0
                ? `Okresy wolne — ${liczbaPrzerw} ${liczbaPrzerw === 1 ? 'przerwa' : 'przerwy'}`
                : 'Okresy wolne — brak wpisanych przerw'
            }
            aria-haspopup="dialog"
            data-testid="przycisk-okresy-wolne"
            className="relative flex h-[44px] min-w-[44px] flex-shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2/70 px-2 text-fg-soft transition-colors hover:bg-surface-2 hover:text-fg sm:h-9 sm:w-auto sm:justify-start"
          >
            <Palmtree className="h-4 w-4 flex-shrink-0 text-warn" aria-hidden="true" />
            <span className="hidden text-[11px] font-semibold sm:inline">Okresy wolne</span>
            <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-warn/15 px-1 text-[10px] font-bold leading-[18px] text-warn tabular-nums sm:min-w-0 sm:bg-transparent sm:px-0 sm:text-[11px] sm:font-semibold sm:leading-none sm:text-fg-soft">
              {liczbaPrzerw}
            </span>
          </button>
        </div>
        )}

        {wyborOtwarty && (
          <div className="mx-auto mt-2 grid max-w-[520px] grid-cols-3 gap-1.5 md:max-w-[680px] md:grid-cols-6">
            {MIESIACE_SKROT.map((skrot, idx) => {
              const aktywny = idx === miesiacIdx;
              const ile = licznikiMiesiecy[idx];

              return (
                <button
                  key={skrot}
                  type="button"
                  onClick={() => pokazMiesiac(rok, idx)}
                  aria-pressed={aktywny}
                  aria-label={`${MONTHS_PL[idx]} — ${ile} wydarzeń`}
                  className={`flex min-h-11 touch-manipulation items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                    aktywny
                      ? 'border-green-500/50 bg-green-500/15 font-bold text-fg'
                      : 'border-transparent text-fg-muted hover:bg-surface-2/70'
                  }`}
                >
                  <span>{skrot}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      aktywny ? 'text-ok' : ile === 0 ? 'text-fg-faint' : 'text-fg-soft'
                    }`}
                  >
                    {ile}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Na desktopie kategorie rozwijają się pod belką, wewnątrz karty
            wyboru miesiąca — osobny wiersz podsumowania jest tylko na
            telefonie (`< md`). */}
        {desktop && podsumowanieOtwarte && (
          <PodsumowanieKategorii liczniki={licznikiMiesiaca} />
        )}
      </section>

      {/* Osobny, pełnoszerokościowy wiersz podsumowania — WYŁĄCZNIE na
          telefonie (`< md`). Nagłówek i cztery kategorie liczą się z
          przefiltrowanych wydarzeń miesiąca (pigułki drużyn w legendzie), więc
          przełączanie drużyn przelicza wszystko lokalnie. Na telefonie
          startuje zwinięty i otwiera się pod belką; od `md` pigułka siedzi
          w belce miesiąca (patrz `desktop` wyżej), a kategorie rozwijają się
          pod nią — kliknięcie użytkownika ma pierwszeństwo
          (`wyborPodsumowania`). */}
      {!desktop && (
      <div className="-mx-1 sm:mx-0 xl:col-start-1 xl:row-start-2">
        <button
          type="button"
          data-testid="pasek-podsumowania"
          onClick={() => setWyborPodsumowania(!podsumowanieOtwarte)}
          aria-expanded={podsumowanieOtwarte}
          aria-controls="podsumowanie-miesiaca"
          aria-label={`Podsumowanie miesiąca: ${liczbaWydarzenMiesiaca} ${formatLiczbeWydarzen(liczbaWydarzenMiesiaca)}`}
          className={`flex min-h-[44px] w-full touch-manipulation items-center justify-between gap-2 rounded-xl border bg-surface-1/80 px-3 py-2 text-left text-[13px] font-semibold transition-colors ${
            podsumowanieOtwarte
              ? 'border-green-500/40 text-ok'
              : 'border-line text-fg-soft hover:bg-surface-1 hover:text-fg'
          }`}
        >
          <span className="whitespace-nowrap tabular-nums">
            {liczbaWydarzenMiesiaca} {formatLiczbeWydarzen(liczbaWydarzenMiesiaca)}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-fg-muted transition-transform ${
              podsumowanieOtwarte ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {podsumowanieOtwarte && <PodsumowanieKategorii liczniki={licznikiMiesiaca} />}
      </div>
      )}

      <section
        aria-label="Kalendarz miesiąca"
        className="-mx-1 rounded-2xl border border-line bg-surface-1/90 p-1 shadow-lg sm:mx-0 sm:p-2.5 md:p-4 xl:col-start-1 xl:row-start-3"
      >
        {/* Karta zaczyna się bezpośrednio od dni tygodnia — podsumowanie
            miesiąca mieszka w belce miesiąca (pigułka + rozwijany panel). */}
        <SiatkaMiesiaca
          rok={rok}
          miesiacIdx={miesiacIdx}
          dni={mapaKropek}
          wybrany={wybrany}
          dzis={dzis}
          okresyWolne={okresyWidoczne}
          onWybierz={wybierzDzien}
        />

        <Legenda
          druzyny={druzynyLegendy}
          filtr={filtrDruzyny}
          onWybierz={wybierzDruzyne}
          onWszystkie={() => setFiltrDruzyny(null)}
        />
      </section>

      {/* Prawa kolumna ma tylko panel dnia: karta „Okresy wolne” przeniosła się
          na własną trasę, więc kolumna nie rośnie w dół, gdy w dniu są 2–3
          wydarzenia, a na telefonie nic nie ląduje pod siatką. */}
      <div ref={panelDniaRef} className="xl:col-start-2 xl:row-start-3">
        <PanelDnia
          iso={wybrany}
          wydarzenia={wydarzeniaDnia}
          dzis={dzis}
          swieto={swieto}
          okresWolny={okresWolnyDnia}
          etykietaFiltru={etykietaFiltruDruzyny}
          onOtworzWydarzenie={setModalWydarzenie}
        />
      </div>

      {modalWydarzenie && (
        <ModalDnia
          dataISO={modalWydarzenie.data}
          wydarzenia={[modalWydarzenie]}
          onZamknij={() => setModalWydarzenie(null)}
          onUsunieto={poUsunieciuWydarzenia}
        />
      )}

      <OkresyWolneDrawer
        otwarty={okresyOtwarte}
        onZamknij={() => setOkresyOtwarte(false)}
        okresy={okresyWidoczne}
        druzyny={druzyny}
        aktywnaDruzynaId={aktywnaDruzynaId}
        filtrDruzyny={etykietaFiltruDruzyny}
      />

      <Link
        href={`/kalendarz/nowy?data=${wybrany}`}
        aria-label="Dodaj wydarzenie"
        className={`${KLASA_FAB_SZKLO} flex ${POZYCJA_FAB_MOBILNA} ${POZYCJA_FAB_DESKTOP}`}
      >
        <IkonaPlusFab />
      </Link>
    </div>
  );
}

/** Drużyna w legendzie: id (klucz filtra), etykieta (rocznik) i kolor kropki. */
type DruzynaLegendy = { id: string; etykieta: string; kolor: string | null };

/**
 * Pigułki drużyn pod siatką.
 *
 * Źródła są dwa: wydarzenia z PEŁNEGO okna (±1 rok — dają rocznik i kolor
 * kropki) oraz lista wszystkich drużyn trenera z propsów (drużyna bez
 * wydarzeń też musi mieć pigułkę, inaczej nie da się jej wybrać). Dzięki temu
 * lista pigułek nie znika po przefiltrowaniu ani nie skacze przy zmianie
 * miesiąca — wybrana drużyna zawsze zostaje na ekranie i można ją odklikać.
 */
function zbierzDruzyny(
  wydarzenia: readonly WydarzenieKalendarza[],
  druzyny: readonly DruzynaSkrot[],
): DruzynaLegendy[] {
  const znalezione = new Map<string, DruzynaLegendy>();

  for (const wydarzenie of wydarzenia) {
    if (znalezione.has(wydarzenie.druzyna_id)) continue;

    znalezione.set(wydarzenie.druzyna_id, {
      id: wydarzenie.druzyna_id,
      etykieta: etykietaDruzyny(wydarzenie) ?? wydarzenie.druzyna_nazwa ?? 'Drużyna',
      kolor: wydarzenie.druzyna_kolor,
    });
  }

  for (const druzyna of druzyny) {
    if (znalezione.has(druzyna.id)) continue;
    znalezione.set(druzyna.id, { id: druzyna.id, etykieta: druzyna.nazwa, kolor: null });
  }

  return [...znalezione.values()].sort((a, b) => a.etykieta.localeCompare(b.etykieta, 'pl'));
}

/**
 * Legenda pod siatką — jednocześnie JEDYNY przełącznik filtra Planu.
 *
 * Domyślnie zaznaczone jest „Wszystkie” (`filtr === null`) i widać wszystkie
 * drużyny trenera. Tapnięcie pigułki `2014` zawęża cały widok (siatka, kropki,
 * okresy wolne, liczniki, panel dnia) do tej jednej drużyny — jedna pigułka
 * aktywna, reszta stonowana z małą kolorową kropką identyfikującą drużynę.
 * Ponowne tapnięcie aktywnej pigułki (albo „Wszystkie”) wraca do `null`.
 *
 * Wcześniej pigułka UKRYWAŁA drużynę (zbiór `ukryte`), więc tapnięcie `2014`
 * pokazywało `2019` — dokładnie odwrotnie, niż trener się spodziewał — a
 * okresy wolne i tak szły z przełącznika w nagłówku.
 *
 * Minimalna wysokość 44 px (`min-h-11`) i `touch-manipulation` dają pewny cel
 * dotyku na telefonie; `active:scale-[0.97]` to natychmiastowy sygnał
 * przyjęcia dotyku (bez `transition-all`).
 */
function Legenda({
  druzyny,
  filtr,
  onWybierz,
  onWszystkie,
}: {
  druzyny: readonly DruzynaLegendy[];
  /** Id wybranej drużyny albo `null` = wszystkie drużyny trenera. */
  filtr: string | null;
  onWybierz: (id: string) => void;
  onWszystkie: () => void;
}) {
  const wszystkie = filtr === null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-[10px] text-fg-muted md:gap-2 md:text-[11px]">
      {/* Podpis „Drużyny” tylko od `md`: na telefonie pigułki z nazwami
          roczników mówią same, co robią, a słowo zabierało miejsce w wierszu. */}
      <span className="hidden font-bold uppercase tracking-wider md:inline">Drużyny</span>

      {druzyny.length > 0 && (
        <button
          type="button"
          onClick={onWszystkie}
          aria-pressed={wszystkie}
          className={`inline-flex min-h-11 touch-manipulation select-none items-center rounded-full border px-3 py-1 transition-colors transition-transform active:scale-[0.97] md:min-h-0 ${
            wszystkie
              ? 'border-ok/60 bg-ok/15 font-bold text-ok'
              : 'border-line bg-transparent font-semibold text-fg-muted hover:bg-surface-2/60'
          }`}
        >
          Wszystkie
        </button>
      )}

      {druzyny.map((druzyna) => {
        const aktywna = filtr === druzyna.id;

        return (
          <button
            key={druzyna.id}
            type="button"
            onClick={() => onWybierz(druzyna.id)}
            aria-pressed={aktywna}
            aria-label={
              aktywna
                ? `Pokaż wszystkie drużyny (teraz filtr: ${druzyna.etykieta})`
                : `Pokaż tylko drużynę ${druzyna.etykieta}`
            }
            className={`inline-flex min-h-11 touch-manipulation select-none items-center gap-1.5 rounded-full border px-3 py-1 transition-colors transition-transform active:scale-[0.97] md:min-h-0 ${
              aktywna
                ? 'border-ok/60 bg-ok/15 font-bold text-fg'
                : 'border-line bg-transparent font-semibold text-fg-muted hover:bg-surface-2/60'
            }`}
          >
            <span
              className={`h-2 w-2 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)} ${
                aktywna ? '' : 'opacity-70'
              }`}
              aria-hidden="true"
            />
            {druzyna.etykieta}
          </button>
        );
      })}

      {/* Legenda pod siatką to wyłącznie filtr drużyn — „okres wolny” i „święto”
          zostają oznaczone na samych kafelkach dni (bursztyn / czerwony numer),
          a legenda z ich opisem zajmowała wiersz i mieszała filtr z opisem. */}
    </div>
  );
}

/** Jedna kategoria podsumowania miesiąca — nazwa, odmiana i policzone wydarzenia. */
type LicznikKategorii = {
  typ: string;
  etykieta: string;
  formy: readonly [string, string, string];
  ile: number;
  /** Ile z `ile` to zajęcia motoryczne (tylko kategoria „Treningi”). */
  motor?: number;
};

/**
 * Cztery kategorie podsumowania miesiąca — panel rozwijany pigułką w belce.
 *
 * Jeden komponent dla obu wersji belki: na telefonie (`< md`) panel otwiera się
 * w osobnym wierszu pod belką, na desktopie pod belką wewnątrz karty wyboru
 * miesiąca. Dzięki temu `id="podsumowanie-miesiaca"` i `aria-controls` pigułki
 * wskazują ten sam węzeł w obu układach, a kategorie nie mają dwóch różnych
 * implementacji, które z czasem rozjechałyby się wizualnie.
 */
function PodsumowanieKategorii({ liczniki }: { liczniki: readonly LicznikKategorii[] }) {
  return (
    <div
      id="podsumowanie-miesiaca"
      className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
      aria-label="Wydarzenia miesiąca w podziale na kategorie"
    >
      {liczniki.map(({ typ, etykieta, formy, ile, motor = 0 }) => (
        <div key={typ} className="rounded-xl border border-line bg-surface-2/50 px-2.5 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            {etykieta}
          </div>
          <div className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-fg">
            {ile} {odmienPoLiczbie(ile, formy)}
          </div>
          {motor > 0 && (
            <div className="whitespace-nowrap text-[10px] text-fg-muted">w tym {motor} motor.</div>
          )}
        </div>
      ))}
    </div>
  );
}


