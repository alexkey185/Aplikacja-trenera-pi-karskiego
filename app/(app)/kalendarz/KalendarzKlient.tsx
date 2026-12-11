'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, Palmtree, Plus, Printer } from 'lucide-react';
import { ModalDnia } from '@/components/ModalDnia';
import { SiatkaMiesiaca } from '@/components/SiatkaMiesiaca';
import { StatystykiMiesiaca } from '@/components/StatystykiMiesiaca';
import { etykietaDruzyny, getKolorBadge, getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { MONTHS_PL } from '@/lib/dates';
import {
  domyslnyDzienWMiesiacu,
  filtrujMapePoDruzynach,
  filtrujPoDruzynach,
  kropkiWydarzen,
  liczbaWydarzenWRoku,
  miesiacKlucz,
} from '@/lib/kalendarz-miesiac';
import { grupujOkresy, okresDlaDnia, type OkresWolny } from '@/lib/okresy-wolne';
import { nazwaSwieta } from '@/lib/swieta';
import { MIESIACE_SKROT } from './constants';
import { PanelDnia } from './PanelDnia';
import type { WydarzenieKalendarza } from './types';
import { grupujPoDniach } from './utils';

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
 * telefonu, i w większości pokazywał zera. Podsumowanie miesiąca też się
 * przeniosło: z prawej kolumny (na telefonie pod siatką, czyli poza pierwszym
 * ekranem) do karty kalendarza, tuż nad siatkę.
 *
 * Kalendarz pokazuje wydarzenia **wszystkich** drużyn trenera (przełącznik
 * w nagłówku wybiera tylko tę, do której trafią nowe wydarzenia), więc przy
 * liczniku stoi dopisek „wszystkie drużyny”, a w legendzie pod siatką każda
 * drużyna jest pigułką-włącznikiem: dotknięcie zawęża siatkę, licznik i panel
 * dnia do wybranych drużyn. Filtr nie potrzebuje osobnego paska wysokości.
 *
 * Okresy wolne mają własną trasę (`/kalendarz/okresy-wolne`) i przycisk w pasku
 * miesiąca. Wcześniej karta z listą i formularzem stała pod panelem dnia: prawa
 * kolumna rosła w dół (a na telefonie lista przerw lądowała pod siatką, czyli
 * poza pierwszym ekranem), żółty baner przerwy pojawiał się w dwóch miejscach
 * naraz, a przy dwóch–trzech wydarzeniach w dniu panel dnia wypychał kartę
 * okresów jeszcze niżej. Teraz baner jest wyłącznie w panelu klikniętego dnia.
 */
export function KalendarzKlient({
  wydarzenia,
  okresyWolne,
  aktywnaDruzynaId,
  dzis,
  rokBiezacy,
}: {
  wydarzenia: readonly WydarzenieKalendarza[];
  /**
   * Przerwy WSZYSTKICH drużyn trenera — kalendarz maluje tylko aktywne
   * (z przełącznika w nagłówku), a przycisk „Okresy wolne” pokazuje, ile przerw
   * jest wpisanych w ogóle, i prowadzi do ich listy.
   */
  okresyWolne: readonly OkresWolny[];
  /** Drużyna z przełącznika w nagłówku — jej przerwy maluje siatka i panel dnia. */
  aktywnaDruzynaId: string;
  /** Dzisiejsza data `YYYY-MM-DD` (liczona na serwerze, w strefie Warszawy). */
  dzis: string;
  rokBiezacy: number;
}) {
  const rokMin = rokBiezacy - 1;
  const rokMax = rokBiezacy + 1;
  const biezacyMiesiacIdx = Number(dzis.slice(5, 7)) - 1;

  const mapa = useMemo(() => grupujPoDniach(wydarzenia), [wydarzenia]);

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
   * Drużyny wyłączone pigułkami w legendzie. Pusty zbiór = cały grafik, więc
   * domyślnie trener widzi dokładnie to, co wcześniej i nic nie musi klikać.
   */
  const [ukryteDruzyny, setUkryteDruzyny] = useState<ReadonlySet<string>>(() => new Set());

  /** Mapa po filtrze — z niej rysują się kropki w siatce i liczby w miesiącach. */
  const mapaWidoczne = useMemo(
    () => filtrujMapePoDruzynach(mapa, ukryteDruzyny),
    [mapa, ukryteDruzyny],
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
   * Przerwy do MALOWANIA kalendarza — tylko aktywnej drużyny: siatka i panel
   * dnia muszą odpowiadać drużynie z przełącznika w nagłówku.
   */
  const okresyAktywne = useMemo(
    () => okresyWolne.filter((okres) => okres.druzyna_id === aktywnaDruzynaId),
    [okresyWolne, aktywnaDruzynaId],
  );

  /**
   * Liczba na przycisku w pasku miesiąca. Liczymy GRUPY, nie wiersze: przerwa
   * „dla wszystkich drużyn” to w bazie po wierszu na drużynę, a trener myśli
   * o niej jak o jednej przerwie — inaczej przycisk pokazywałby „(3)” dla
   * jednych ferii w trzyzespołowym klubie.
   */
  const liczbaPrzerw = useMemo(() => grupujOkresy(okresyWolne).length, [okresyWolne]);

  const licznikiMiesiecy = useMemo(
    () => liczbaWydarzenWRoku(mapaWidoczne, rok),
    [mapaWidoczne, rok],
  );

  const wydarzeniaDnia = mapaWidoczne[wybrany] ?? [];
  const swieto = nazwaSwieta(wybrany);
  const okresWolnyDnia = okresDlaDnia(wybrany, okresyAktywne);

  const wydarzeniaMiesiaca = useMemo(() => {
    const prefiks = miesiacKlucz(rok, miesiacIdx);
    return Object.values(mapa)
      .flat()
      .filter((wydarzenie) => wydarzenie.data.startsWith(prefiks));
  }, [mapa, rok, miesiacIdx]);

  /** Wydarzenia miesiąca po filtrze — z nich liczą się statystyki nad siatką. */
  const wydarzeniaMiesiacaWidoczne = useMemo(
    () => filtrujPoDruzynach(wydarzeniaMiesiaca, ukryteDruzyny),
    [wydarzeniaMiesiaca, ukryteDruzyny],
  );

  /**
   * Drużyny miesiąca liczone z **pełnego** zbioru, a nie z przefiltrowanego —
   * inaczej wyłączona drużyna zniknęłaby razem ze swoją pigułką i nie dałoby
   * się jej włączyć z powrotem.
   */
  const druzynyMiesiaca = useMemo(() => zbierzDruzyny(wydarzeniaMiesiaca), [wydarzeniaMiesiaca]);

  function przelaczDruzyne(id: string) {
    setUkryteDruzyny((poprzednie) => {
      const nastepne = new Set(poprzednie);
      if (nastepne.has(id)) nastepne.delete(id);
      else nastepne.add(id);
      return nastepne;
    });
  }

  function pokazMiesiac(rokDocelowy: number, idxDocelowy: number) {
    if (rokDocelowy < rokMin || rokDocelowy > rokMax) return;
    setWyborOtwarty(false);
    setRok(rokDocelowy);
    setMiesiacIdx(idxDocelowy);
    // Po zmianie miesiąca zaznaczamy dzień, który ma treść — inaczej panel
    // dnia pokazywałby pusty 1. dzień miesiąca mimo zaplanowanych zajęć.
    setWybrany(domyslnyDzienWMiesiacu(mapa, rokDocelowy, idxDocelowy, dzis));
  }

  const przesun = (delta: number) => {
    const suma = rok * 12 + miesiacIdx + delta;
    pokazMiesiac(Math.floor(suma / 12), ((suma % 12) + 12) % 12);
  };

  const wBiezacymMiesiacu = rok === rokBiezacy && miesiacIdx === biezacyMiesiacIdx;

  return (
    // Siatka obejmuje cały ekran, bo belka miesiąca ma się kończyć tam, gdzie
    // karta kalendarza — wcześniej stała nad siatką na całą szerokość strony
    // (razem z prawą kolumną panelu dnia) i wyglądała jak osobny pasek.
    <div className="grid w-full grid-cols-1 items-start gap-3 pb-24 md:gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:pb-8">
      <section
        className="rounded-2xl border border-line bg-surface-1/80 p-2 xl:col-start-1 xl:row-start-1"
        aria-label="Wybór miesiąca"
      >
        {/* `gap-1.5` i mniejszy tytuł na telefonie: po dodaniu przycisku
            okresów wolnych pełne „Grudzień 2026” nie mieściło się w 360 px
            (na prodzie ucinało się do „Grudzień 20…”). Telefon dostaje 13 px
            i ciaśniejsze odstępy, od `sm` wraca `text-sm` i `gap-2`. */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => przesun(-1)}
            disabled={rok === rokMin && miesiacIdx === 0}
            aria-label="Poprzedni miesiąc"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 justify-center">
            <button
              type="button"
              onClick={() => setWyborOtwarty((otwarty) => !otwarty)}
              onKeyDown={(zdarzenie) => {
                if (zdarzenie.key === 'Escape') setWyborOtwarty(false);
              }}
              aria-expanded={wyborOtwarty}
              aria-label={`Wybór miesiąca: ${MONTHS_PL[miesiacIdx]} ${rok}`}
              className={`flex h-9 w-full max-w-[420px] min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1 text-[13px] font-bold capitalize transition-colors sm:px-2 sm:text-sm ${
                wyborOtwarty
                  ? 'border-green-500/50 bg-green-500/15 text-fg'
                  : 'border-line bg-surface-2/70 text-fg hover:bg-surface-2'
              }`}
            >
              <span className="truncate">
                {MONTHS_PL[miesiacIdx]} {rok}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 flex-shrink-0 text-fg-muted transition-transform ${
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
              className="flex-shrink-0 px-1 text-[11px] font-semibold text-ok transition-colors hover:text-green-400"
            >
              Dziś
            </button>
          )}

          <button
            type="button"
            onClick={() => przesun(1)}
            disabled={rok === rokMax && miesiacIdx === 11}
            aria-label="Następny miesiąc"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Wejście do okresów wolnych. Wcześniej stała tu karta z pełną listą
              i formularzem, ale prawa kolumna przez nią rosła w dół, a na
              telefonie wypadała pod siatką — czyli poza pierwszym ekranem.
              Na telefonie przycisk jest kwadratem 36 px (jak strzałki miesiąca
              i drukarka), a liczbę przerw nosi plakietka w rogu: pełny podpis
              zwężał tytuł miesiąca do „Grudzień…”. Od `sm` dochodzi podpis
              z liczbą w nawiasie. Liczymy GRUPY przerw, nie wiersze — przerwa
              „dla wszystkich drużyn” to w bazie po wierszu na drużynę. */}
          <Link
            href="/kalendarz/okresy-wolne"
            aria-label={
              liczbaPrzerw > 0
                ? `Okresy wolne — ${liczbaPrzerw} ${liczbaPrzerw === 1 ? 'przerwa' : 'przerwy'}`
                : 'Okresy wolne — brak wpisanych przerw'
            }
            className="relative flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 hover:text-fg sm:w-auto sm:justify-start sm:gap-1.5 sm:px-2"
          >
            <Palmtree className="h-4 w-4 flex-shrink-0 text-warn" aria-hidden="true" />
            <span className="hidden text-[11px] font-semibold sm:inline">Okresy wolne</span>
            {liczbaPrzerw > 0 && (
              <>
                {/* Liczba jak złoty badge numeru w kadrze: bursztynowe tło
                    z `text-slate-900` czyta się w obu motywach (ten sam wyjątek
                    od tokenów w `lib/theme-literals.test.ts`). */}
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold tabular-nums text-slate-900 sm:hidden">
                  {liczbaPrzerw}
                </span>
                <span className="hidden text-[11px] font-semibold tabular-nums sm:inline">
                  ({liczbaPrzerw})
                </span>
              </>
            )}
          </Link>

          {/* Ekran `/kalendarz/eksport` istniał, ale nie prowadził do niego żaden
              link — trener musiał znać adres z pamięci, choć „eksport planu
              tygodnia do PDF” obiecuje Regulamin i landing. Na telefonie
              zostaje sama ikona (36 px, jak strzałki miesiąca), od `sm` dochodzi
              podpis. */}
          <Link
            href="/kalendarz/eksport"
            aria-label="Eksport planu tygodnia do PDF"
            className="flex h-9 flex-shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-2/70 px-2 text-[11px] font-semibold text-fg-soft transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <Printer className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Eksport PDF</span>
          </Link>
        </div>

        {wyborOtwarty && (
          <div className="mx-auto mt-2 grid max-w-[520px] grid-cols-3 gap-1.5 md:grid-cols-4">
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
                  className={`flex items-baseline justify-between gap-2 rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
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
      </section>

      <section
        aria-label="Kalendarz miesiąca"
        className="rounded-2xl border border-line bg-surface-1/90 p-2.5 shadow-lg md:p-4 xl:col-start-1 xl:row-start-2"
      >
        <StatystykiMiesiaca
          wydarzenia={wydarzeniaMiesiacaWidoczne}
          wszystkieDruzyny={ukryteDruzyny.size === 0 && druzynyMiesiaca.length > 1}
        />

        <SiatkaMiesiaca
          rok={rok}
          miesiacIdx={miesiacIdx}
          dni={mapaKropek}
          wybrany={wybrany}
          dzis={dzis}
          okresyWolne={okresyAktywne}
          onWybierz={setWybrany}
        />

        <Legenda
          druzyny={druzynyMiesiaca}
          ukryte={ukryteDruzyny}
          onPrzelacz={przelaczDruzyne}
          onPokazWszystkie={() => setUkryteDruzyny(new Set())}
        />
      </section>

      {/* Prawa kolumna ma tylko panel dnia: karta „Okresy wolne” przeniosła się
          na własną trasę, więc kolumna nie rośnie w dół, gdy w dniu są 2–3
          wydarzenia, a na telefonie nic nie ląduje pod siatką. */}
      <div className="xl:col-start-2 xl:row-start-2">
        <PanelDnia
          iso={wybrany}
          wydarzenia={wydarzeniaDnia}
          dzis={dzis}
          swieto={swieto}
          okresWolny={okresWolnyDnia}
          onOtworzWydarzenie={setModalWydarzenie}
        />
      </div>

      {modalWydarzenie && (
        <ModalDnia
          dataISO={modalWydarzenie.data}
          wydarzenia={[modalWydarzenie]}
          onZamknij={() => setModalWydarzenie(null)}
        />
      )}

      <Link
        href={`/kalendarz/nowy?data=${wybrany}`}
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-fg shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-all hover:bg-green-400 hover:scale-105 active:scale-95 md:right-8 xl:bottom-8"
      >
        <Plus className="h-6 w-6" strokeWidth={3} />
      </Link>
    </div>
  );
}

/** Drużyna w legendzie: id (klucz filtra), etykieta (rocznik) i kolor kropki. */
type DruzynaLegendy = { id: string; etykieta: string; kolor: string | null };

/**
 * Drużyny obecne w wydarzeniach miesiąca.
 *
 * Bierzemy je z wydarzeń, a nie z listy wszystkich drużyn klubu — legenda
 * pokazuje tylko to, co da się zobaczyć w tej siatce, więc nie ma w niej
 * kolorów, których nigdzie nie ma.
 */
function zbierzDruzyny(wydarzenia: readonly WydarzenieKalendarza[]): DruzynaLegendy[] {
  const znalezione = new Map<string, DruzynaLegendy>();

  for (const wydarzenie of wydarzenia) {
    if (znalezione.has(wydarzenie.druzyna_id)) continue;

    znalezione.set(wydarzenie.druzyna_id, {
      id: wydarzenie.druzyna_id,
      etykieta: etykietaDruzyny(wydarzenie) ?? wydarzenie.druzyna_nazwa ?? 'Drużyna',
      kolor: wydarzenie.druzyna_kolor,
    });
  }

  return [...znalezione.values()].sort((a, b) => a.etykieta.localeCompare(b.etykieta, 'pl'));
}

/**
 * Legenda pod siatką — jednocześnie filtr drużyn.
 *
 * Wcześniej był to sam opis kolorów („DRUŻYNY ● 2014 ● 2019 ● okres wolny
 * święto”), a okres wolny miał żółtą kropkę identyczną z kropką drużyny, choć
 * w siatce jest jasnym kafelkiem. Teraz każda drużyna jest pigułką: dotknięcie
 * wyłącza ją z siatki, licznika i panelu dnia, a „Wszystkie” przywraca cały
 * grafik. Filtr siedzi w legendzie, więc nie zabiera ani jednego piksela
 * wysokości na dodatkowy pasek ani dropdown — a pigułka (min. 28 px) jest
 * wygodniejsza w dotyku niż kropka 6 px z podpisem.
 *
 * Etykiety „Drużyny” nie ma, bo w tym samym wierszu stoją też okres wolny
 * i święto, które drużynami nie są.
 */
function Legenda({
  druzyny,
  ukryte,
  onPrzelacz,
  onPokazWszystkie,
}: {
  druzyny: readonly DruzynaLegendy[];
  /** Id drużyn wyłączonych z widoku. */
  ukryte: ReadonlySet<string>;
  onPrzelacz: (id: string) => void;
  onPokazWszystkie: () => void;
}) {
  const wszystkieWidoczne = ukryte.size === 0;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-[10px] text-fg-muted">
      {druzyny.length > 1 && (
        <button
          type="button"
          onClick={onPokazWszystkie}
          aria-pressed={wszystkieWidoczne}
          className={`inline-flex min-h-7 select-none items-center rounded-full border px-2.5 py-1 font-semibold transition-colors ${
            wszystkieWidoczne
              ? 'border-green-500/40 bg-green-500/10 text-ok'
              : 'border-line bg-surface-2/60 text-fg-soft hover:bg-surface-2'
          }`}
        >
          Wszystkie
        </button>
      )}

      {druzyny.map((druzyna) => {
        const widoczna = !ukryte.has(druzyna.id);

        return (
          <button
            key={druzyna.id}
            type="button"
            onClick={() => onPrzelacz(druzyna.id)}
            aria-pressed={widoczna}
            aria-label={`${widoczna ? 'Ukryj' : 'Pokaż'} drużynę ${druzyna.etykieta}`}
            className={`inline-flex min-h-7 select-none items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition-colors ${
              widoczna
                ? getKolorBadge(druzyna.kolor)
                : 'border-line bg-transparent text-fg-faint hover:bg-surface-2/60'
            }`}
          >
            <span
              className={`h-2 w-2 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)} ${
                widoczna ? '' : 'opacity-40'
              }`}
              aria-hidden="true"
            />
            {druzyna.etykieta}
          </button>
        );
      })}

      {/* Znacznik okresu wolnego to ten sam jasny kafelek z ramką, który trener
          widzi w siatce — kropka w kolorze drużyny myliła dwie rzeczy. */}
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-[4px] border border-amber-500/40 bg-amber-500/15"
          aria-hidden="true"
        />
        okres wolny
      </span>
      <span className="font-semibold text-danger">święto</span>
    </div>
  );
}


