'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { OPCJE_FILTRU_TYPU, type FiltrTypu } from '@/lib/statystyki-filtr';
import {
  KWARTALY,
  TRYBY_OKRESU,
  etykietaMiesiacaPelna,
  linkStatystyk,
  przesunMiesiac,
  type WyborOkresu,
} from '@/lib/statystyki-okres';

/**
 * Karta filtrów ekranu `/statystyki` — zwarta, w jednym DOM dla telefonu
 * i desktopu (różni się tylko układ wiersza: na `< md` cztery pełne wiersze,
 * od `md` wszystko w jednej linii).
 *
 * Co zniknęło względem poprzedniej wersji i dlaczego:
 *  • etykiety sekcji („OKRES”, „TYP ZAJĘĆ”, „ZAKRES KLUBU”) i poziome `<hr>`
 *    rozciągały kartę do ~260 px na telefonie, przez co pierwszy ekran nie
 *    mieścił nawet kafli KPI (rolę etykiet pełnią teraz `aria-label` grup),
 *  • zdublowany zakres dat („01.10.2026–31.12.2026” obok „IV kwartał 2026”) —
 *    okres jest raz, w podtytule nagłówka strony,
 *  • przyciski akcji (Porównaj / PDF / CSV) wyprowadziły się do nagłówka
 *    (desktop) i paska akcji pod kaflami KPI (telefon).
 *
 * Wszystkie przełączniki to linki z parametrami w adresie, więc odświeżenie
 * i „wstecz” zachowują wybór, a `typ` i `druzyna` jadą razem z okresem.
 */
export function PasekOkresu({
  wybor,
  filtrTypu,
  czyKlub,
  wybranaDruzynaId,
  zakresDruzyny,
  graniceMiesiecy,
  graniceLat,
}: {
  wybor: WyborOkresu;
  filtrTypu: FiltrTypu;
  czyKlub: boolean;
  wybranaDruzynaId: string | null;
  zakresDruzyny: readonly { id: string; nazwa: string }[];
  graniceMiesiecy: { min: string; max: string };
  graniceLat: { min: number; max: number };
}) {
  const linkOkres = (zmiany: Partial<WyborOkresu>, typ: FiltrTypu = filtrTypu) =>
    linkStatystyk({ ...wybor, ...zmiany }, { typ, druzyna: wybranaDruzynaId });

  const linkTyp = (typ: FiltrTypu) =>
    linkStatystyk(wybor, { typ, druzyna: wybranaDruzynaId });

  const linkDruzyna = (id: string | null) =>
    linkStatystyk(wybor, { typ: filtrTypu, druzyna: id });

  const poprzedniMiesiac = przesunMiesiac(wybor.miesiac, -1);
  const nastepnyMiesiac = przesunMiesiac(wybor.miesiac, 1);
  const moznaWsteczMiesiac = poprzedniMiesiac >= graniceMiesiecy.min;
  const moznaDalejMiesiac = nastepnyMiesiac <= graniceMiesiecy.max;
  const moznaRokWstecz = wybor.rok > graniceLat.min;
  const moznaRokDalej = wybor.rok < graniceLat.max;

  /** Wspólny wygląd pozycji w segmencie (`h-8`, bez zawijania). */
  const pozycja =
    'inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors';
  const pozycjaWylaczona = 'text-fg-muted hover:text-fg';
  const pozycjaAktywna = 'bg-ok/15 text-ok shadow-sm';

  const strzalka = (
    kierunek: 'wstecz' | 'dalej',
    href: string | null,
    etykieta: string,
  ) => {
    const ikona =
      kierunek === 'wstecz' ? (
        <ChevronLeft className="h-4 w-4" aria-hidden />
      ) : (
        <ChevronRight className="h-4 w-4" aria-hidden />
      );
    if (!href) {
      return (
        <span
          aria-disabled="true"
          className="inline-flex h-8 w-8 shrink-0 cursor-not-allowed items-center justify-center rounded-lg text-fg-faint opacity-40"
        >
          {ikona}
        </span>
      );
    }
    return (
      <Link
        href={href}
        aria-label={etykieta}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-overlay-1 hover:text-fg active:bg-overlay-2"
      >
        {ikona}
      </Link>
    );
  };

  /** Stepper roku (`‹ 2026 ›`) — wspólny dla kwartału i całego roku. */
  const stepperRoku = (
    <div className="flex shrink-0 items-center gap-0.5">
      {strzalka(
        'wstecz',
        moznaRokWstecz ? linkOkres({ rok: wybor.rok - 1 }) : null,
        'Poprzedni rok',
      )}
      <span className="w-8 text-center text-xs font-bold tabular-nums text-fg xl:w-9">
        {wybor.rok}
      </span>
      {strzalka(
        'dalej',
        moznaRokDalej ? linkOkres({ rok: wybor.rok + 1 }) : null,
        'Następny rok',
      )}
    </div>
  );


  const szczegolOkresu =
    wybor.tryb === 'miesiac' ? (
      <div className="flex w-full items-center gap-2 md:w-auto">
        {strzalka(
          'wstecz',
          moznaWsteczMiesiac ? linkOkres({ miesiac: poprzedniMiesiac }) : null,
          'Poprzedni miesiąc',
        )}
        <span
          className="min-w-0 flex-1 truncate text-center text-xs font-bold tabular-nums text-fg md:flex-none md:px-1"
          data-testid="statystyki-okres-etykieta"
        >
          {etykietaMiesiacaPelna(wybor.miesiac)}
        </span>
        {strzalka(
          'dalej',
          moznaDalejMiesiac ? linkOkres({ miesiac: nastepnyMiesiac }) : null,
          'Następny miesiąc',
        )}
      </div>
    ) : wybor.tryb === 'kwartal' ? (
      <div className="flex w-full items-center gap-2 md:w-auto">
        {stepperRoku}
        <div
          className="grid min-w-0 flex-1 grid-cols-4 gap-1 md:flex-none"
          role="group"
          aria-label="Kwartał"
          data-testid="statystyki-kwartaly"
        >
          {KWARTALY.map((kwartal) => {
            const aktywny = wybor.kwartal === kwartal.nr;
            return (
              <Link
                key={kwartal.nr}
                href={linkOkres({ kwartal: kwartal.nr })}
                aria-label={`Kwartał ${kwartal.rzymski} (${kwartal.opis})`}
                aria-current={aktywny ? 'page' : undefined}
                className={`${pozycja} font-bold md:w-8 xl:w-9 ${
                  aktywny ? pozycjaAktywna : pozycjaWylaczona
                }`}
              >
                {kwartal.rzymski}
              </Link>
            );
          })}
        </div>
      </div>
    ) : wybor.tryb === 'rok' ? (
      <div className="flex w-full items-center md:w-auto">{stepperRoku}</div>
    ) : null;

  return (
    <div
      data-testid="statystyki-filtry"
      className="rounded-2xl border border-line bg-surface-1/80 p-2.5 backdrop-blur-md md:p-2"
    >
      <div className="flex flex-wrap items-center gap-2 md:justify-between md:gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 md:flex-none md:flex-nowrap">
          <div
            className="grid w-full grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1 md:w-auto md:flex-none"
            role="group"
            aria-label="Okres"
            data-testid="statystyki-okres"
          >
            {TRYBY_OKRESU.map((tryb) => {
              const aktywny = wybor.tryb === tryb.key;
              return (
                <Link
                  key={tryb.key}
                  href={linkOkres({ tryb: tryb.key })}
                  aria-current={aktywny ? 'page' : undefined}
                  className={`${pozycja} md:px-1.5 ${aktywny ? pozycjaAktywna : pozycjaWylaczona}`}
                >
                  {/* Na telefonie i na wąskim desktopie (1024 px z paskiem
                      bocznym) ostatni tryb musi się zmieścić w rzędzie filtrów,
                      więc widać „Rok”; od `xl` wraca pełne „Cały rok”. */}
                  {tryb.key === 'rok' ? (
                    <>
                      <span className="xl:hidden">Rok</span>
                      <span className="hidden xl:inline">{tryb.krotki}</span>
                    </>
                  ) : (
                    tryb.krotki
                  )}
                </Link>
              );
            })}
          </div>

          {szczegolOkresu}
        </div>

        <div
          role="group"
          aria-label="Typ zajęć"
          data-testid="statystyki-filtr-typu"
          className="grid w-full grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1 md:ml-auto md:w-auto md:flex-none"
        >
          {OPCJE_FILTRU_TYPU.map((opcja) => {
            const aktywny = filtrTypu === opcja.key;
            return (
              <Link
                key={opcja.key}
                href={linkTyp(opcja.key)}
                aria-current={aktywny ? 'page' : undefined}
                className={`${pozycja} md:px-1 xl:px-2 ${
                  aktywny ? pozycjaAktywna : pozycjaWylaczona
                }`}
              >
                {opcja.label}
              </Link>
            );
          })}
        </div>
      </div>

      {czyKlub && zakresDruzyny.length > 1 && (
        <div className="mt-2 flex items-center gap-2 md:mt-2.5">
          <span className="hidden shrink-0 text-xs text-fg-muted md:inline">Zakres:</span>
          <div
            role="group"
            aria-label="Zakres klubu"
            data-testid="statystyki-zakres-klubu"
            // Jeden poziomo przewijany pasek: przy trzech–czterech drużynach
            // zawijanie na dwie linie podnosiło kartę filtrów o 40 px.
            className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <Link
              href={linkDruzyna(null)}
              aria-current={wybranaDruzynaId === null ? 'page' : undefined}
              className={`${pozycja} shrink-0 rounded-full px-3 ${
                wybranaDruzynaId === null ? pozycjaAktywna : pozycjaWylaczona
              }`}
            >
              Cały klub ({zakresDruzyny.length})
            </Link>
            {zakresDruzyny.map((druzyna) => {
              const aktywna = wybranaDruzynaId === druzyna.id;
              return (
                <Link
                  key={druzyna.id}
                  href={linkDruzyna(druzyna.id)}
                  aria-current={aktywna ? 'page' : undefined}
                  className={`${pozycja} shrink-0 rounded-full px-3 ${
                    aktywna ? pozycjaAktywna : pozycjaWylaczona
                  }`}
                >
                  {druzyna.nazwa}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
