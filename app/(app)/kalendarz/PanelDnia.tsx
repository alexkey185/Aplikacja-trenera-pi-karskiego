'use client';

import Link from 'next/link';
import { CalendarPlus, ChevronRight, Info, Palmtree, PartyPopper, Plus } from 'lucide-react';
import { DAYS_LONG, MONTHS_PL, MONTHS_PL_GENITIVE, parseISO } from '@/lib/dates';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import {
  etykietaDruzyny,
  formatLiczbeWydarzen,
  getKolorBadge,
  getKolorBorder,
} from '@/lib/dashboard-prezentacja';
import { opisZakresu, type OkresWolny } from '@/lib/okresy-wolne';
import { stylTypu } from './constants';
import type { WydarzenieKalendarza } from './types';

/**
 * Panel wybranego dnia: nagłówek + lista wydarzeń.
 *
 * Wcześniej na desktopie na górze wisiał baner „DZISIAJ — masz 2 wydarzenia”,
 * a wydarzenia wybranego dnia były dopiero pod blokiem statystyk (trzeba było
 * przewinąć). Teraz panel jest pierwszym elementem prawej kolumny i pokazuje
 * dzień, który trener kliknął w siatce.
 *
 * Klik w wiersz otwiera modal dnia (ten sam, co na pulpicie po kliknięciu dnia
 * w siatce tygodnia). Wcześniej wiersz prowadził wprost do listy obecności —
 * trener, który chciał tylko sprawdzić godzinę albo edytować wydarzenie, lądował
 * na ekranie obecności i musiał się cofać.
 *
 * Dodawanie wydarzenia jest tu akcją **drugorzędną**: pełny zielony przycisk
 * „Dodaj wydarzenie” w pustym dniu stał obok zielonego FAB-a w tym samym
 * rogu ekranu, czyli dwa równorzędne główne CTA naraz. Główne CTA to FAB;
 * w karcie zostały tylko obrysowany „Dodaj” w nagłówku (desktop) i tekstowy
 * link w stylu „+ Dodaj”. Pusty stan to jedna linia zamiast trzech, a prawa
 * kolumna ma tylko tę kartę — karta „Okresy wolne” przeniosła się na własną
 * trasę (`/kalendarz/okresy-wolne`), więc nic nie wypycha panelu poza pierwszy
 * ekran, gdy w dniu są 2–3 wydarzenia.
 */
export function PanelDnia({
  iso,
  wydarzenia,
  dzis,
  swieto,
  okresWolny,
  etykietaFiltru = null,
  onOtworzWydarzenie,
}: {
  iso: string;
  wydarzenia: readonly WydarzenieKalendarza[];
  dzis: string;
  swieto: string | null;
  okresWolny: OkresWolny | null;
  /**
   * Etykieta drużyny z filtra pod siatką (np. `2014`) albo `null`, gdy widać
   * wszystkie drużyny. Przy aktywnym filtrze pusty dzień mówi wprost
   * „Brak wydarzeń dla tej drużyny”, zamiast sugerować, że plan jest pusty.
   */
  etykietaFiltru?: string | null;
  onOtworzWydarzenie: (wydarzenie: WydarzenieKalendarza) => void;
}) {
  const data = parseISO(iso);
  const jestDzis = iso === dzis;
  const dzienTygodnia = DAYS_LONG[data.getDay()];

  return (
    <section
      data-testid="panel-dnia"
      aria-label="Wydarzenia wybranego dnia"
      className="rounded-2xl border border-line bg-surface-1/90 p-3 md:p-4 shadow-lg"
    >
      <header className="flex items-start gap-3">
        <div className="flex flex-col items-center justify-center rounded-xl bg-surface-2 border border-line px-2.5 py-1.5 min-w-[52px]">
          <span className="text-[9px] font-bold uppercase tracking-wider text-fg-muted leading-none">
            {MONTHS_PL[data.getMonth()].slice(0, 3)}
          </span>
          <span className="text-xl font-black leading-none text-fg tabular-nums mt-0.5">
            {data.getDate()}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-base md:text-lg font-bold text-fg leading-tight">
            {dzienTygodnia}, {data.getDate()} {MONTHS_PL_GENITIVE[data.getMonth()]}
          </h2>
          <p className="text-[11px] text-fg-muted">
            {wydarzenia.length > 0
              ? `${wydarzenia.length} ${formatLiczbeWydarzen(wydarzenia.length)}`
              : 'Brak wydarzeń'}
            {jestDzis && <span className="text-ok font-semibold"> · dziś</span>}
          </p>
        </div>

        {/* „Dodaj” w nagłówku jest jedną akcją dodawania w karcie: od `sm`
            widać go zawsze (także w pustym dniu), a na telefonie tę rolę bierze
            link „+ Dodaj” w pustym stanie. Wcześniej oba były widoczne naraz
            w pustym dniu na desktopie — dwa linki do tej samej trasy w jednej
            karcie. */}
        <Link
          href={`/kalendarz/nowy?data=${iso}`}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-green-500/40 bg-green-500/10 px-2.5 py-1.5 text-[11px] font-bold text-ok transition-colors hover:bg-green-500/15 md:text-[12px]"
        >
          <CalendarPlus className="w-3.5 h-3.5" /> Dodaj
        </Link>
      </header>

      {swieto && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-line bg-overlay-1 px-2.5 py-1.5 text-[11px] text-fg-soft">
          <PartyPopper className="w-3.5 h-3.5 text-danger flex-shrink-0 mt-px" />
          <span>
            Dzień ustawowo wolny: <b className="text-fg">{swieto}</b>
          </span>
        </p>
      )}

      {okresWolny && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-warn">
          <Palmtree className="w-3.5 h-3.5 flex-shrink-0 mt-px" />
          <span>
            Okres wolny: <b className="text-fg">{okresWolny.nazwa}</b>
            <span className="text-fg-muted"> ({opisZakresu(okresWolny.od, okresWolny.do_dnia)})</span>
          </span>
        </p>
      )}

      <ListaWydarzen
        iso={iso}
        wydarzenia={wydarzenia}
        etykietaFiltru={etykietaFiltru}
        onOtworzWydarzenie={onOtworzWydarzenie}
      />
    </section>
  );
}

function ListaWydarzen({
  iso,
  wydarzenia,
  etykietaFiltru,
  onOtworzWydarzenie,
}: {
  iso: string;
  wydarzenia: readonly WydarzenieKalendarza[];
  etykietaFiltru: string | null;
  onOtworzWydarzenie: (wydarzenie: WydarzenieKalendarza) => void;
}) {
  if (wydarzenia.length === 0) {
    return (
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-line px-2.5 py-2">
        <Info className="w-3.5 h-3.5 flex-shrink-0 text-fg-faint" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[11px] text-fg-muted">
          {etykietaFiltru
            ? `Brak wydarzeń dla tej drużyny (${etykietaFiltru}).`
            : 'Nic nie zaplanowano na ten dzień.'}
        </p>
        <Link
          href={`/kalendarz/nowy?data=${iso}`}
          aria-label="Dodaj wydarzenie w wybranym dniu"
          className="inline-flex flex-shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold text-ok transition-colors hover:text-green-400 sm:hidden"
        >
          <Plus className="w-3.5 h-3.5" /> Dodaj
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-1.5">
      {wydarzenia.map((wydarzenie) => {
        const styl = stylTypu(wydarzenie.typ);
        const druzyna = etykietaDruzyny(wydarzenie);
        const miejsce = wydarzenie.miejsce?.trim() ?? '';

        return (
          <button
            key={wydarzenie.id}
            type="button"
            onClick={() => onOtworzWydarzenie(wydarzenie)}
            aria-label={`Szczegóły wydarzenia: ${styl.label}${
              wydarzenie.przeciwnik ? ` vs ${wydarzenie.przeciwnik}` : ''
            }, ${wydarzenie.godzina.slice(0, 5)}${wydarzenie.odwolany ? ', odwołane' : ''}`}
            className={`flex w-full touch-manipulation items-center gap-2.5 rounded-xl border border-line border-l-[3px] text-left ${getKolorBorder(wydarzenie.druzyna_kolor)} bg-surface-2/40 hover:bg-surface-2 active:bg-surface-2 px-2.5 py-2 transition-colors transition-transform active:scale-[0.99] md:gap-3 md:py-2.5 md:pl-3`}
          >
            <span className="w-10 flex-shrink-0 text-[13px] font-bold text-fg tabular-nums md:w-11 md:text-sm">
              {wydarzenie.godzina.slice(0, 5)}
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`min-w-0 truncate text-[13px] font-semibold md:text-sm ${
                    wydarzenie.odwolany ? 'text-fg-muted line-through' : 'text-fg'
                  }`}
                >
                  {styl.label}
                  {wydarzenie.przeciwnik ? ` vs ${wydarzenie.przeciwnik}` : ''}
                </span>
                {wydarzenie.odwolany && <PlakietkaOdwolane />}
              </span>
              {/* Kolor plakietki = kolor kropki w siatce, więc trener widzi
                  od razu, że kropka i ten wiersz to ta sama drużyna. */}
              <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-muted">
                {druzyna && (
                  <span
                    className={`flex-shrink-0 rounded border px-1 py-px text-[9px] font-bold leading-none ${getKolorBadge(wydarzenie.druzyna_kolor)}`}
                  >
                    {druzyna}
                  </span>
                )}
                {(miejsce || !druzyna) && (
                  <span className="truncate">{miejsce || 'Bez dodatkowych informacji'}</span>
                )}
              </span>
              {wydarzenie.odwolany && wydarzenie.powod_odwolania && (
                <span className="mt-0.5 block truncate text-[11px] text-danger">
                  Powód: {wydarzenie.powod_odwolania}
                </span>
              )}
            </span>
            <ChevronRight className="w-4 h-4 flex-shrink-0 text-fg-faint" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
