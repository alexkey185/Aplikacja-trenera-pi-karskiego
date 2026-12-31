'use client';

import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
} from 'lucide-react';

import { formatDisplay } from '@/lib/dates';
import { OPCJE_FILTRU_TYPU, type FiltrTypu } from '@/lib/statystyki-filtr';
import {
  KWARTALY,
  TRYBY_OKRESU,
  etykietaMiesiacaPelna,
  linkStatystyk,
  przesunMiesiac,
  type Okres,
  type WyborOkresu,
} from '@/lib/statystyki-okres';

/**
 * Pasek filtrów ekranu `/statystyki`: przełącznik okresu (30 dni / Miesiąc /
 * Kwartał / Cały rok), nawigacja po miesiącach, kwartałach i latach, filtr
 * typu zajęć, akcje (porównanie kwartałów, PDF, CSV) oraz — u kierownika —
 * pigułki zakresu „Cały klub + roczniki”.
 *
 * Wszystkie przełączniki to linki z parametrami w adresie, więc odświeżenie
 * i „wstecz” zachowują wybór, a `typ` i `druzyna` jadą razem z okresem.
 */
export function PasekOkresu({
  wybor,
  okres,
  filtrTypu,
  czyKlub,
  wybranaDruzynaId,
  zakresDruzyny,
  graniceMiesiecy,
  graniceLat,
  urlPdf,
  onPorownaj,
  onEksportCsv,
}: {
  wybor: WyborOkresu;
  okres: Okres;
  filtrTypu: FiltrTypu;
  czyKlub: boolean;
  wybranaDruzynaId: string | null;
  zakresDruzyny: readonly { id: string; nazwa: string }[];
  graniceMiesiecy: { min: string; max: string };
  graniceLat: { min: number; max: number };
  urlPdf: string;
  onPorownaj: () => void;
  onEksportCsv: () => void;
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

  const stylPrzycisku =
    'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:text-sm';
  const stylNieaktywny =
    'border-line bg-overlay-1 text-fg-soft hover:border-line-strong hover:bg-overlay-2';
  const stylAktywny = 'border-ok/60 bg-ok/15 text-ok';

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
          className={`${stylPrzycisku} w-11 cursor-not-allowed px-0 opacity-40 ${stylNieaktywny}`}
        >
          {ikona}
        </span>
      );
    }
    return (
      <Link
        href={href}
        aria-label={etykieta}
        className={`${stylPrzycisku} ${stylNieaktywny} w-11 px-0`}
      >
        {ikona}
      </Link>
    );
  };

  return (
    <div className="mb-5 rounded-2xl border border-line bg-surface-1/80 p-3 backdrop-blur-md md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-shrink-0 items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-fg-muted" aria-hidden />
          <span className="text-xs font-bold uppercase tracking-widest text-fg-muted">Okres</span>
        </div>
        <div
          className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap"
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
                title={tryb.label}
                className={`${stylPrzycisku} ${aktywny ? stylAktywny : stylNieaktywny}`}
              >
                {tryb.krotki}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto text-xs text-fg-muted">
          <span className="hidden sm:inline">Zakres: </span>
          <span className="font-semibold tabular-nums text-fg/80">
            {formatDisplay(okres.od)}–{formatDisplay(okres.do)}
          </span>
        </div>
      </div>

      {/* Nawigacja zależna od trybu okresu. */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {wybor.tryb === 'miesiac' && (
          <>
            {strzalka(
              'wstecz',
              moznaWsteczMiesiac ? linkOkres({ miesiac: poprzedniMiesiac }) : null,
              'Poprzedni miesiąc',
            )}
            <span
              className="min-w-0 flex-1 text-center text-sm font-bold tabular-nums text-fg sm:flex-none sm:px-2"
              data-testid="statystyki-okres-etykieta"
            >
              {etykietaMiesiacaPelna(wybor.miesiac)}
            </span>
            {strzalka(
              'dalej',
              moznaDalejMiesiac ? linkOkres({ miesiac: nastepnyMiesiac }) : null,
              'Następny miesiąc',
            )}
          </>
        )}

        {(wybor.tryb === 'kwartal' || wybor.tryb === 'rok') && (
          <>
            {strzalka(
              'wstecz',
              moznaRokWstecz ? linkOkres({ rok: wybor.rok - 1 }) : null,
              'Poprzedni rok',
            )}
            <span className="px-1 text-sm font-bold tabular-nums text-fg">{wybor.rok}</span>
            {strzalka(
              'dalej',
              moznaRokDalej ? linkOkres({ rok: wybor.rok + 1 }) : null,
              'Następny rok',
            )}
          </>
        )}

        {wybor.tryb === 'kwartal' && (
          <div
            className="grid w-full grid-cols-4 gap-1.5 sm:ml-1 sm:w-auto"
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
                  className={`${stylPrzycisku} ${
                    aktywny ? stylAktywny : stylNieaktywny
                  } flex-col gap-0 px-2 py-1 leading-none`}
                >
                  <span className="text-sm font-bold">{kwartal.rzymski}</span>
                  <span className="hidden text-[10px] font-medium opacity-80 sm:block">
                    {kwartal.opis}
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        <span
          className="w-full text-xs font-semibold text-fg-soft sm:ml-auto sm:w-auto"
          data-testid="statystyki-okres-opis"
        >
          {okres.etykieta}
          {okres.trwa && okres.stanNa ? ` · stan na ${formatDisplay(okres.stanNa)}` : ''}
        </span>
      </div>

      {/* Filtr typu zajęć + akcje. */}
      <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-fg-muted">
            Typ zajęć
          </span>
          <div
            role="group"
            aria-label="Typ zajęć"
            data-testid="statystyki-filtr-typu"
            className="grid flex-1 grid-cols-3 gap-1.5 sm:flex sm:flex-none"
          >
            {OPCJE_FILTRU_TYPU.map((opcja) => {
              const aktywny = filtrTypu === opcja.key;
              return (
                <Link
                  key={opcja.key}
                  href={linkTyp(opcja.key)}
                  aria-current={aktywny ? 'page' : undefined}
                  className={`${stylPrzycisku} px-2 sm:px-3 ${
                    aktywny ? stylAktywny : stylNieaktywny
                  }`}
                >
                  {opcja.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPorownaj}
            aria-haspopup="dialog"
            className={`${stylPrzycisku} ${stylNieaktywny}`}
          >
            <FileText className="h-4 w-4" aria-hidden />
            Porównaj kwartały
          </button>
          <Link
            href={urlPdf}
            target="_blank"
            rel="noopener noreferrer"
            className={`${stylPrzycisku} border-ok/50 bg-ok/15 text-ok hover:bg-ok/25`}
          >
            <Printer className="h-4 w-4" aria-hidden />
            Podgląd PDF (A4)
          </Link>
          <button
            type="button"
            onClick={onEksportCsv}
            className={`${stylPrzycisku} ${stylNieaktywny}`}
          >
            <Download className="h-4 w-4" aria-hidden />
            Eksport CSV
          </button>
        </div>
      </div>

      {czyKlub && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-fg-muted">
            Zakres klubu
          </div>
          <div
            role="group"
            aria-label="Zakres klubu"
            data-testid="statystyki-zakres-klubu"
            className="flex flex-wrap gap-1.5"
          >
            <Link
              href={linkDruzyna(null)}
              aria-current={wybranaDruzynaId === null ? 'page' : undefined}
              className={`${stylPrzycisku} ${
                wybranaDruzynaId === null ? stylAktywny : stylNieaktywny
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
                  className={`${stylPrzycisku} max-w-full ${
                    aktywna ? stylAktywny : stylNieaktywny
                  }`}
                >
                  <span className="truncate">{druzyna.nazwa}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}