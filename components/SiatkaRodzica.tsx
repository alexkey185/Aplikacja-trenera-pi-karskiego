'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, X } from 'lucide-react';
import { SiatkaMiesiaca } from '@/components/SiatkaMiesiaca';
import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { getKolorDruzyny, formatLiczbeWydarzen } from '@/lib/dashboard-prezentacja';
import { formatDzienMiesiacPL } from '@/lib/dates';
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';
import { linkDoMapy } from '@/lib/mapa';
import { okresDlaDnia, type OkresWolny } from '@/lib/okresy-wolne';
import { etykietaStatusu, statusyDnia, type ZapisDziecka } from '@/lib/rodzic-kalendarz';
import { nazwaSwieta } from '@/lib/swieta';
import { stylTypu } from '@/lib/typ-wydarzenia-styl';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import { useMounted } from '@/lib/use-mounted';
import type { RozstrzygniecieFrekwencji } from '@/lib/deklaracje';
import type { KropkaWydarzenia, MapaWydarzen } from '@/lib/kalendarz-miesiac';

/**
 * Wydarzenie widziane w modalu dnia — tylko pola, które modal naprawdę czyta.
 *
 * Świadomie nie importujemy `WydarzenieKalendarza` z `lib/rodzic`: tamten moduł
 * jest serwerowy (Supabase, `cache`), a ten komponent trafia do bundla
 * przeglądarki. Ten sam zabieg co w `components/ModalDnia.tsx` — kształt danych
 * jest strukturalny, więc strona serwerowa podaje swoje obiekty bez rzutowań.
 */
export type WydarzenieDnia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  druzynaId: string;
  druzynaNazwa: string;
  druzynaKolor: string;
  /** Trener odwołał zajęcia — kafelek w modalu dostaje plakietkę ODWOŁANE. */
  odwolany?: boolean;
  /** Powód odwołania podany przez trenera (opcjonalny). */
  powodOdwolania?: string | null;
  /**
   * Opcjonalny czas trwania w minutach (`treningi.czas_trwania_min`).
   * `null`/brak = sam czas startu; dodatnia wartość = przedział `17:00–18:30`.
   */
  czasTrwaniaMin?: number | null;
  /** Wpisy trenera (`obecnosc`) dla tego wydarzenia. */
  statusy: readonly ZapisDziecka[];
  /** Deklaracje rodziców (`deklaracje_obecnosci`) dla tego wydarzenia. */
  deklaracje: readonly ZapisDziecka[];
};

/** Dziecko opiekuna — modal potrzebuje imienia i przypisania do drużyny. */
export type DzieckoDnia = { id: number; imie: string; druzynaId: string };

/**
 * Kalendarz rodzica: siatka miesiąca + modal dnia.
 *
 * Wcześniej siatka była tylko do odczytu (`onWybierz` pominięte), a jedynym
 * sposobem sprawdzenia dnia było przewinięcie listy „Wydarzenia w miesiącu”.
 * Na telefonie to kilkadziesiąt pozycji w dół. Teraz tap w dzień otwiera
 * podgląd: typ, godzina, drużyna, miejsce (link do Map) i status dziecka —
 * wystarczy jedno spojrzenie przed wyjściem na trening.
 *
 * Dzień bez wydarzeń też otwiera okno, bo wtedy odpowiada na pytanie „dlaczego
 * tu nic nie ma?” — pokazuje święto albo przerwę zaplanowaną przez kadrę.
 * Kratka, która nie reaguje, czyta się jak zepsuty ekran.
 */
export function SiatkaRodzica({
  rok,
  miesiacIdx,
  dni,
  dzis,
  okresyWolne,
  wydarzenia,
  dzieci,
}: {
  rok: number;
  miesiacIdx: number;
  /** Mapa `data ISO -> kropki wydarzeń` — siatka rysuje tylko kolory drużyn. */
  dni: MapaWydarzen<KropkaWydarzenia>;
  dzis: string;
  okresyWolne: readonly OkresWolny[];
  wydarzenia: readonly WydarzenieDnia[];
  dzieci: readonly DzieckoDnia[];
}) {
  const [wybrany, setWybrany] = useState<string | null>(null);

  return (
    <>
      <SiatkaMiesiaca
        rok={rok}
        miesiacIdx={miesiacIdx}
        dni={dni}
        wybrany={wybrany}
        dzis={dzis}
        okresyWolne={okresyWolne}
        onWybierz={setWybrany}
      />

      {wybrany && (
        <OknoDnia
          data={wybrany}
          wydarzenia={wydarzenia.filter((wydarzenie) => wydarzenie.data === wybrany)}
          dzieci={dzieci}
          okresyWolne={okresyWolne}
          onZamknij={() => setWybrany(null)}
        />
      )}
    </>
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

/** Właściwości okna dnia — potrzebne dwóm funkcjom niżej (bramce portalu i treści). */
type WlasciwosciOkna = {
  data: string;
  wydarzenia: readonly WydarzenieDnia[];
  dzieci: readonly DzieckoDnia[];
  okresyWolne: readonly OkresWolny[];
  onZamknij: () => void;
};

/**
 * Modal dnia — montowany tylko wtedy, gdy dzień jest wybrany (hook a11y gra raz).
 *
 * `useMounted` trzyma portal po stronie klienta: na serwerze nie ma
 * `document.body`. Treść mieszka w `OknoDniaTresc`, bo refy panelu i przycisku
 * „Zamknij” muszą trafić w elementy **w tym samym montowaniu**, w którym
 * `useModalA11y` ustawia fokus. Jedna funkcja z bramką `if (!zamontowany)` przed
 * `createPortal` zwracałaby `null` na pierwszej klatce — efekt zdążyłby
 * wystartować z pustymi refami i fokus zostałby na kratce siatki.
 */
function OknoDnia(wlasciwosci: WlasciwosciOkna) {
  const zamontowany = useMounted();
  if (!zamontowany) return null;
  return <OknoDniaTresc {...wlasciwosci} />;
}

function OknoDniaTresc({ data, wydarzenia, dzieci, okresyWolne, onZamknij }: WlasciwosciOkna) {
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);
  const zamknij = useModalBack({ otwarty: true, onZamknij });
  useModalA11y({ panelRef, fokusStartowyRef: zamknijRef, onZamknij: zamknij });

  const swieto = nazwaSwieta(data);
  const wolne = okresDlaDnia(data, okresyWolne);
  const liczba = wydarzenia.length;

  // Portal do `document.body`, bo modal leży w `<main className="relative z-10">`,
  // a dolna nawigacja (`RodzicBottomNav`) jest rodzeństwem `main` z `z-40`.
  // Bez portalu `z-[100]` zostaje uwięzione w kontekście `z-10`: na iPhonie
  // pasek nawigacji i treść strony malowały się NAD oknem dnia.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      {/* Tło: klik zamyka okno — drugi, obok X i Escape, sposób wyjścia. */}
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
        aria-describedby="modal-dnia-rodzica-opis"
        className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-black/60 sm:max-w-xl sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id="modal-dnia-rodzica-tytul"
              className="text-base font-bold leading-tight text-fg sm:text-lg"
            >
              {formatDzienMiesiacPL(data)}
            </h2>
            <p id="modal-dnia-rodzica-opis" className="mt-0.5 text-[11px] text-fg-muted">
              {liczba === 0
                ? 'Brak zaplanowanych wydarzeń'
                : `${liczba} ${formatLiczbeWydarzen(liczba)}`}
            </p>
          </div>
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

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-[calc(1.5rem_+_var(--safe-bottom))] sm:px-5 sm:py-4">
          {(swieto || wolne) && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {swieto && (
                <span className="rounded-full border border-red-400/40 bg-red-500/20 px-1.5 py-0.5 text-[9px] font-bold text-danger-soft">
                  {swieto}
                </span>
              )}
              {wolne && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-warn">
                  Przerwa: {wolne.nazwa}
                </span>
              )}
            </div>
          )}

          {liczba === 0 ? (
            <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-5 text-sm leading-relaxed text-fg-muted">
              {swieto
                ? `W tym dniu jest święto (${swieto}) — kadra nie planuje zajęć.`
                : wolne
                  ? `W tym dniu trwa przerwa „${wolne.nazwa}” — kadra nie planuje zajęć.`
                  : 'Tego dnia nie ma zaplanowanych zajęć drużyn Twoich dzieci.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {wydarzenia.map((wydarzenie) => {
                const styl = stylTypu(wydarzenie.typ);
                const linkMapy = linkDoMapy(wydarzenie.miejsce);
                const statusy = statusyDnia({
                  dzieci: dzieci.filter((dziecko) => dziecko.druzynaId === wydarzenie.druzynaId),
                  statusy: wydarzenie.statusy,
                  deklaracje: wydarzenie.deklaracje,
                });

                return (
                  <li
                    key={wydarzenie.id}
                    className="rounded-2xl border border-line bg-surface-2/60 px-3 py-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-11 min-w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1 px-1.5">
                        <span className="whitespace-nowrap text-[10px] font-bold tabular-nums text-fg">
                          {formatujPrzedzialGodzin(
                            wydarzenie.godzina,
                            wydarzenie.czasTrwaniaMin,
                          )}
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
                          </span>
                          {wydarzenie.odwolany && <PlakietkaOdwolane />}
                          <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] text-fg-muted">
                            <span
                              className={`inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full ${getKolorDruzyny(wydarzenie.druzynaKolor)}`}
                              aria-hidden="true"
                            />
                            {wydarzenie.druzynaNazwa}
                          </span>
                        </div>

                        {wydarzenie.odwolany && (
                          <p className="mt-1 text-[11px] leading-tight text-danger">
                            {wydarzenie.powodOdwolania
                              ? `Powód odwołania: ${wydarzenie.powodOdwolania}`
                              : 'Zajęcia odwołane przez trenera.'}
                          </p>
                        )}

                        {wydarzenie.przeciwnik && (
                          <div className="mt-0.5 truncate text-sm font-semibold text-fg">
                            vs {wydarzenie.przeciwnik}
                          </div>
                        )}

                        {linkMapy ? (
                          <a
                            href={linkMapy}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex min-w-0 items-center gap-1 text-[11px] text-fg-muted underline decoration-fg-faint decoration-dotted underline-offset-2 transition-colors hover:text-fg"
                            title="Otwórz miejsce w Mapach Google"
                          >
                            <MapPin aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{wydarzenie.miejsce}</span>
                            <span className="sr-only">(otwiera Mapy Google)</span>
                          </a>
                        ) : (
                          wydarzenie.miejsce && (
                            <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-fg-muted">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{wydarzenie.miejsce}</span>
                            </div>
                          )
                        )}

                        {statusy.length > 0 && (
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
            Status to ostatni zapis — wpis trenera z listy obecności albo Twoja deklaracja, jeśli
            była później.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
