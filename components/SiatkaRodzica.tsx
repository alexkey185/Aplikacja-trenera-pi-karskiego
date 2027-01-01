'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react';

import { ObecnoscSzybka } from '@/app/(rodzic)/rodzic/ObecnoscSzybka';
import { SiatkaMiesiaca } from '@/components/SiatkaMiesiaca';
import { NotatkaWydarzenia } from '@/components/NotatkaWydarzenia';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import {
  formatLiczbeWydarzen,
  getKolorBorder,
  odmienPoLiczbie,
} from '@/lib/dashboard-prezentacja';
import {
  DAYS_LONG,
  MONTHS_PL,
  MONTHS_PL_GENITIVE,
  isEventStartPassed,
  parseISO,
} from '@/lib/dates';
import { kropkiWydarzen, type MapaWydarzen, type KropkaWydarzenia } from '@/lib/kalendarz-miesiac';
import { linkDoMapy } from '@/lib/mapa';
import { okresDlaDnia, type OkresWolny } from '@/lib/okresy-wolne';
import { etykietaStatusu, statusyDnia, type ZapisDziecka } from '@/lib/rodzic-kalendarz';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { nazwaSwieta } from '@/lib/swieta';
import { stylTypu } from '@/lib/typ-wydarzenia-styl';
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';
import { useMounted } from '@/lib/use-mounted';
import type { RozstrzygniecieFrekwencji } from '@/lib/deklaracje';

/** Wydarzenie widziane w kalendarzu rodzica — tylko pola, które ekran czyta. */
export type WydarzenieDnia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  notatki?: string | null;
  druzynaId: string;
  druzynaNazwa: string;
  druzynaKolor: string;
  /** Trener odwołał zajęcia — kafelek dostaje plakietkę ODWOŁANE. */
  odwolany?: boolean;
  /** Powód odwołania podany przez trenera (opcjonalny). */
  powodOdwolania?: string | null;
  /** `null`/brak = sam czas startu; dodatnia wartość = przedział `17:00–18:30`. */
  czasTrwaniaMin?: number | null;
  statusy: readonly ZapisDziecka[];
  deklaracje: readonly ZapisDziecka[];
};

/** Dziecko opiekuna — panel dnia potrzebuje imienia i przypisania do drużyny. */
export type DzieckoDnia = {
  id: number;
  imie: string;
  druzynaId: string;
  rocznik?: number | null;
};

type FiltrDziecka = string | null;

/**
 * Kalendarz rodzica w układzie „Opcji C” (ten sam co u trenera):
 *
 *  • belka miesiąca z licznikiem (`X wydarzeń`) rozwijanym w podsumowanie
 *    4 kategorii — liczby przeliczają się lokalnie po filtrze dziecka,
 *  • siatka `SiatkaMiesiaca` (dzisiejszy dzień, święta, okresy wolne),
 *  • pod siatką WYŁĄCZNIE klikalne pigułki filtra (gdy >1 dziecko lub >1
 *    drużyna) — bez pozycji „okres wolny” i „święto”, bo te są już na kratkach,
 *  • na desktopie (`lg`) stały panel wybranego dnia po prawej, na telefonie
 *    ten sam dzień otwiera się w modalu (portal do `document.body`).
 *
 * Filtr dziecka działa po `druzynaId` — wydarzenia w bazie należą do drużyny,
 * a nie do zawodnika, więc rodzeństwo z jednej drużyny ma jedną pigułkę.
 */
export function SiatkaRodzica({
  rok,
  miesiacIdx,
  dzis,
  okresyWolne,
  wydarzenia,
  dzieci,
  linkPoprzedni,
  linkNastepny,
  etykietaMiesiaca,
}: {
  rok: number;
  miesiacIdx: number;
  dzis: string;
  okresyWolne: readonly OkresWolny[];
  wydarzenia: readonly WydarzenieDnia[];
  dzieci: readonly DzieckoDnia[];
  linkPoprzedni: string;
  linkNastepny: string;
  etykietaMiesiaca: string;
}) {
  const miesiacParam = `${rok}-${String(miesiacIdx + 1).padStart(2, '0')}`;
  const [filtr, setFiltr] = useState<FiltrDziecka>(null);
  const [podsumowanieOtwarte, setPodsumowanieOtwarte] = useState(false);
  const [wybrany, setWybrany] = useState<string | null>(
    dzis.slice(0, 7) === miesiacParam ? dzis : null,
  );
  const [szeroki, setSzeroki] = useState(false);

  // Panel dnia po prawej jest wyłącznie desktopowy — na telefonie ten sam
  // dzień otwiera modal (portal), więc musi go ktoś „domknąć” na `< lg`.
  useEffect(() => {
    const zapytanie = window.matchMedia('(min-width: 1024px)');
    const odczyt = () => setSzeroki(zapytanie.matches);
    odczyt();
    zapytanie.addEventListener('change', odczyt);
    return () => zapytanie.removeEventListener('change', odczyt);
  }, []);

  const widoczne = filtr
    ? wydarzenia.filter((wydarzenie) => wydarzenie.druzynaId === filtr)
    : wydarzenia;

  const poDniach: Record<string, WydarzenieDnia[]> = {};
  widoczne.forEach((wydarzenie) => {
    (poDniach[wydarzenie.data] ??= []).push(wydarzenie);
  });
  const dni = kropkiWydarzen<WydarzenieDnia>(poDniach, (wydarzenie) => wydarzenie.druzynaKolor);

  const liczba = widoczne.length;
  const kategorie = [
    {
      label: 'Treningi',
      ile: widoczne.filter((w) => w.typ === 'trening' || w.typ === 'trening_motoryczny').length,
      formy: ['trening', 'treningi', 'treningów'] as const,
    },
    {
      label: 'Mecze',
      ile: widoczne.filter((w) => w.typ === 'mecz').length,
      formy: ['mecz', 'mecze', 'meczów'] as const,
    },
    {
      label: 'Sparingi',
      ile: widoczne.filter((w) => w.typ === 'sparing').length,
      formy: ['sparing', 'sparingi', 'sparingów'] as const,
    },
    {
      label: 'Turnieje',
      ile: widoczne.filter((w) => w.typ === 'turniej').length,
      formy: ['turniej', 'turnieje', 'turniejów'] as const,
    },
  ];

  const druzynyDzieci = [...new Map(dzieci.map((dziecko) => [dziecko.druzynaId, dziecko])).values()];
  const pokazFiltr = dzieci.length > 1 || druzynyDzieci.length > 1;

  const pasekFiltra = pokazFiltr && (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
      <button
        type="button"
        onClick={() => setFiltr(null)}
        aria-pressed={filtr === null}
        className={`min-h-[36px] rounded-full border px-3 text-[11px] font-semibold transition-colors ${
          filtr === null
            ? 'border-ok-pill-line bg-ok-pill-bg text-ok-strong'
            : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
        }`}
      >
        Wszystkie
      </button>
      {druzynyDzieci.map((dziecko) => (
        <button
          key={dziecko.druzynaId}
          type="button"
          onClick={() => setFiltr(dziecko.druzynaId)}
          aria-pressed={filtr === dziecko.druzynaId}
          className={`min-h-[36px] rounded-full border px-3 text-[11px] font-semibold transition-colors ${
            filtr === dziecko.druzynaId
              ? 'border-ok-pill-line bg-ok-pill-bg text-ok-strong'
              : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
          }`}
        >
          {dziecko.rocznik ? `${dziecko.rocznik} · ` : ''}
          {dziecko.imie}
        </button>
      ))}
    </div>
  );

  const trescDnia = wybrany && (
    <TrescDnia
      data={wybrany}
      wydarzenia={poDniach[wybrany] ?? []}
      dzieci={dzieci}
      okresyWolne={okresyWolne}
    />
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
      <section
        className="-mx-1 rounded-3xl border border-line bg-surface-1/80 p-1 shadow-2xl shadow-black/60 animate-fadeIn sm:mx-0 sm:p-3 md:p-4"
        aria-label="Kalendarz miesiąca"
      >
        <div className="mb-2 flex items-center gap-2">
          <Link
            href={linkPoprzedni}
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg sm:h-9 sm:w-9"
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span className="min-w-0 truncate text-[13px] font-bold capitalize leading-tight text-fg sm:text-sm">
              {etykietaMiesiaca}
            </span>
            <button
              type="button"
              onClick={() => setPodsumowanieOtwarte((otwarte) => !otwarte)}
              aria-expanded={podsumowanieOtwarte}
              className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-full border border-line bg-overlay-1 px-2 text-[11px] font-semibold tabular-nums text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
            >
              {liczba} {formatLiczbeWydarzen(liczba)}
              <ChevronRight
                className={`h-3 w-3 transition-transform ${podsumowanieOtwarte ? 'rotate-90' : ''}`}
                aria-hidden="true"
              />
            </button>
            {(dzis.slice(0, 7) !== miesiacParam || wybrany !== dzis) && (
              <Link
                href="/rodzic/kalendarz"
                className="inline-flex min-h-[32px] items-center whitespace-nowrap rounded-full border border-ok-pill-line bg-ok-pill-bg px-2 text-[11px] font-bold text-ok-strong transition-colors hover:bg-ok-pill-line"
              >
                Dziś
              </Link>
            )}
          </div>
          <Link
            href={linkNastepny}
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg sm:h-9 sm:w-9"
            aria-label="Następny miesiąc"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {podsumowanieOtwarte && (
          <section
            aria-label="Podsumowanie miesiąca"
            className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {kategorie.map((kategoria) => (
              <div
                key={kategoria.label}
                className="rounded-xl border border-line bg-overlay-1 px-2.5 py-2"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                  {kategoria.label}
                </div>
                <div className="text-sm font-bold tabular-nums text-fg">
                  {kategoria.ile}{' '}
                  <span className="text-[11px] font-medium text-fg-muted">
                    {odmienPoLiczbie(kategoria.ile, kategoria.formy)}
                  </span>
                </div>
              </div>
            ))}
          </section>
        )}

        <SiatkaMiesiaca
          rok={rok}
          miesiacIdx={miesiacIdx}
          dni={dni as MapaWydarzen<KropkaWydarzenia>}
          wybrany={wybrany}
          dzis={dzis}
          okresyWolne={okresyWolne}
          onWybierz={setWybrany}
        />

        {pasekFiltra}
      </section>

      {szeroki && (
        <aside className="hidden lg:sticky lg:top-6 lg:block" aria-label="Wybrany dzień">
          {trescDnia || <PustyDzien />}
        </aside>
      )}

      {!szeroki && wybrany && (
        <OknoDnia data={wybrany} onZamknij={() => setWybrany(null)}>
          {trescDnia}
        </OknoDnia>
      )}
    </div>
  );
}

/** Prawa kolumna na desktopie, zanim rodzic wybierze dzień. */
function PustyDzien() {
  return (
    <p className="rounded-3xl border border-line bg-surface-1/80 px-4 py-6 text-sm leading-relaxed text-fg-muted">
      Kliknij dzień w kalendarzu — zobaczysz tu zajęcia, miejsce i status obecności.
    </p>
  );
}

/** Nagłówek dnia: plakietka `STY / 01` + „Piątek, 1 stycznia”. */
function NaglowekDnia({ data, liczba }: { data: string; liczba: number }) {
  const iso = parseISO(data);
  const dzien = DAYS_LONG[iso.getDay()];
  const miesiac = MONTHS_PL_GENITIVE[iso.getMonth()];
  const znacznik = znacznikDnia(data, '00:00');

  return (
    <header className="flex items-center gap-3">
      <div className="flex h-12 w-12 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1">
        <span className="text-[9px] font-bold uppercase tracking-wider text-fg-muted">
          {MONTHS_PL[iso.getMonth()].slice(0, 3)}
        </span>
        <span className="text-base font-extrabold leading-none tabular-nums text-fg">
          {String(iso.getDate()).padStart(2, '0')}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-bold leading-tight text-fg sm:text-base">
          {dzien.charAt(0).toUpperCase()}
          {dzien.slice(1)}, {iso.getDate()} {miesiac}
        </h2>
        <p className="mt-0.5 text-[11px] text-fg-muted">
          {liczba === 0 ? 'Brak zaplanowanych wydarzeń' : `${liczba} ${formatLiczbeWydarzen(liczba)}`}
          {znacznik?.pilny ? ' · dziś' : ''}
        </p>
      </div>
    </header>
  );
}

/**
 * Treść wybranego dnia — ta sama w panelu po prawej i w modalu na telefonie.
 */
function TrescDnia({
  data,
  wydarzenia,
  dzieci,
  okresyWolne,
}: {
  data: string;
  wydarzenia: readonly WydarzenieDnia[];
  dzieci: readonly DzieckoDnia[];
  okresyWolne: readonly OkresWolny[];
}) {
  const swieto = nazwaSwieta(data);
  const wolne = okresDlaDnia(data, okresyWolne);
  const wieleDruzyn = new Set(dzieci.map((dziecko) => dziecko.druzynaId)).size > 1;

  return (
    <div className="rounded-3xl border border-line bg-surface-1/80 p-3 shadow-2xl shadow-black/60 animate-fadeIn sm:p-4">
      <NaglowekDnia data={data} liczba={wydarzenia.length} />

      {/* JEDEN baner przerwy (bez osobnej karty „Okresy wolne” pod panelem). */}
      {wolne && (
        <p className="mt-3 rounded-2xl border border-warn/40 bg-warn/10 px-3 py-2 text-[11px] leading-snug text-warn-strong">
          Przerwa: <span className="font-semibold">{wolne.nazwa}</span> ({wolne.od} – {wolne.do_dnia})
        </p>
      )}
      {swieto && (
        <p className="mt-3 rounded-2xl border border-danger/40 bg-danger/10 px-3 py-2 text-[11px] font-semibold text-danger-soft">
          Święto: {swieto}
        </p>
      )}

      {wydarzenia.length === 0 ? (
        <p className="mt-3 text-[11px] leading-relaxed text-fg-muted">
          {swieto || wolne
            ? 'Kadra nie planuje w tym dniu zajęć.'
            : 'Tego dnia nie ma zaplanowanych zajęć drużyn Twoich dzieci.'}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {wydarzenia.map((wydarzenie) => {
            const styl = stylTypu(wydarzenie.typ);
            const linkMapy = linkDoMapy(wydarzenie.miejsce);
            const rozpoczete = isEventStartPassed(wydarzenie.data, wydarzenie.godzina);
            const statusy = statusyDnia({
              dzieci: dzieci.filter((dziecko) => dziecko.druzynaId === wydarzenie.druzynaId),
              statusy: wydarzenie.statusy,
              deklaracje: wydarzenie.deklaracje,
            });

            return (
              <li
                key={wydarzenie.id}
                className={`rounded-2xl border border-l-4 border-line bg-surface-2/60 py-2.5 pl-2 pr-3 ${getKolorBorder(wydarzenie.druzynaKolor)}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="flex h-10 min-w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1 px-1.5">
                    <span className="whitespace-nowrap text-[10px] font-bold tabular-nums text-fg">
                      {formatujPrzedzialGodzin(wydarzenie.godzina, wydarzenie.czasTrwaniaMin)}
                    </span>
                    <span className={`mt-1 h-1.5 w-1.5 rounded-full ${styl.kropka}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          wydarzenie.odwolany ? `${styl.badge} line-through` : styl.badge
                        }`}
                      >
                        {styl.label}
                        {wydarzenie.przeciwnik ? ` vs ${wydarzenie.przeciwnik}` : ''}
                      </span>
                      {wydarzenie.odwolany && <PlakietkaOdwolane />}
                      {wieleDruzyn && (
                        <span className="truncate text-[11px] text-fg-muted">
                          {wydarzenie.druzynaNazwa}
                        </span>
                      )}
                    </div>

                    {wydarzenie.odwolany && (
                      <p className="mt-1 text-[11px] leading-tight text-danger">
                        {wydarzenie.powodOdwolania
                          ? `Powód odwołania: ${wydarzenie.powodOdwolania}`
                          : 'Zajęcia odwołane przez trenera.'}
                      </p>
                    )}

                    {linkMapy ? (
                      <a
                        href={linkMapy}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex min-w-0 max-w-full items-center gap-1 text-[11px] text-fg-muted underline decoration-fg-faint decoration-dotted underline-offset-2 transition-colors hover:text-fg"
                        title="Otwórz miejsce w Mapach Google"
                      >
                        <MapPin aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                        <span className="truncate">{wydarzenie.miejsce}</span>
                        <span className="sr-only">(otwiera Mapy Google)</span>
                      </a>
                    ) : (
                      wydarzenie.miejsce && (
                        <p className="mt-1 flex min-w-0 items-center gap-1 text-[11px] text-fg-muted">
                          <MapPin aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{wydarzenie.miejsce}</span>
                        </p>
                      )
                    )}

                    <NotatkaWydarzenia notatki={wydarzenie.notatki ?? null} className="mt-1.5" />

                    {/* Zajęcia, które jeszcze się nie zaczęły → deklaracja tym
                        samym komponentem co w panelu (wspólne akcje, więc
                        zmiana tutaj od razu widać w `/rodzic`). */}
                    {!wydarzenie.odwolany &&
                      !rozpoczete &&
                      statusy.map((wpis) => (
                        <div key={wpis.zawodnikId} className="mt-2">
                          {statusy.length > 1 && (
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                              {wpis.imie}
                            </span>
                          )}
                          <ObecnoscSzybka
                            zawodnikId={wpis.zawodnikId}
                            treningId={wydarzenie.id}
                            imie={wpis.imie}
                            status={
                              wpis.widoczny?.zrodlo === 'rodzic' ? wpis.widoczny.status : null
                            }
                            powod={null}
                            moznaZglosic
                            widoczny={wpis.widoczny}
                          />
                        </div>
                      ))}

                    {(rozpoczete || wydarzenie.odwolany) && statusy.length > 0 && (
                      <ul className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {statusy.map((wpis) => (
                          <li
                            key={wpis.zawodnikId}
                            className="inline-flex items-center gap-1 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-[10px]"
                          >
                            <span className="font-semibold text-fg-soft">{wpis.imie}</span>
                            <span className={`font-semibold ${klasaStatusu(wpis.widoczny)}`}>
                              {etykietaStatusu(wpis.widoczny)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-fg-muted">
        Status to ostatni zapis — wpis trenera z listy obecności albo Twoja deklaracja, jeśli była
        później.
      </p>
    </div>
  );
}


/**
 * Kolor etykiety statusu: wpis trenera to fakt (mocny kolor), deklaracja
 * rodzica — zapowiedź (kolor pastelowy, jak na liście wydarzeń miesiąca).
 */
function klasaStatusu(widoczny: RozstrzygniecieFrekwencji | null): string {
  if (!widoczny) return 'text-fg-muted';
  if (widoczny.zrodlo === 'trener') {
    return widoczny.status === 'obecny' ? 'text-ok' : 'text-danger';
  }
  return widoczny.status === 'obecny' ? 'text-ok-soft' : 'text-danger-soft';
}

/**
 * Modal dnia na telefonie (`< lg`).
 *
 * `useMounted` trzyma portal po stronie klienta (na serwerze nie ma
 * `document.body`), a treść mieszka w osobnym komponencie, bo refy panelu
 * i przycisku „Zamknij” muszą trafić w elementy w tym samym montowaniu,
 * w którym `useModalA11y` ustawia fokus.
 */
function OknoDnia({
  data,
  onZamknij,
  children,
}: {
  data: string;
  onZamknij: () => void;
  children: React.ReactNode;
}) {
  const zamontowany = useMounted();
  if (!zamontowany) return null;
  return (
    <OknoDniaTresc data={data} onZamknij={onZamknij}>
      {children}
    </OknoDniaTresc>
  );
}

function OknoDniaTresc({
  data,
  onZamknij,
  children,
}: {
  data: string;
  onZamknij: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);
  const zamknij = useModalBack({ otwarty: true, onZamknij });
  useModalA11y({ panelRef, fokusStartowyRef: zamknijRef, onZamknij: zamknij });

  // Portal do `document.body`, bo modal leży w `<main className="relative z-10">`,
  // a dolna nawigacja (`RodzicBottomNav`) jest rodzeństwem `main` z `z-40`.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-surface-0/80 backdrop-blur-md"
        onClick={zamknij}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-dnia-rodzica-tytul"
        className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-black/60 sm:max-w-xl sm:rounded-3xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <h2 id="modal-dnia-rodzica-tytul" className="min-w-0 truncate text-base font-bold text-fg">
            {data}
          </h2>
          <button
            ref={zamknijRef}
            type="button"
            onClick={zamknij}
            aria-label="Zamknij okno dnia"
            className="-mr-1 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-[calc(1.5rem_+_var(--safe-bottom))] sm:p-4">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

