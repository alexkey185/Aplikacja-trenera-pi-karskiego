import Link from 'next/link';
import { CalendarPlus, ChevronRight, Info, Palmtree, PartyPopper } from 'lucide-react';
import { DAYS_LONG, MONTHS_PL, MONTHS_PL_GENITIVE, parseISO } from '@/lib/dates';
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
 */
export function PanelDnia({
  iso,
  wydarzenia,
  dzis,
  swieto,
  okresWolny,
}: {
  iso: string;
  wydarzenia: readonly WydarzenieKalendarza[];
  dzis: string;
  swieto: string | null;
  okresWolny: OkresWolny | null;
}) {
  const data = parseISO(iso);
  const jestDzis = iso === dzis;
  const dzienTygodnia = DAYS_LONG[data.getDay()];

  return (
    <section className="rounded-2xl border border-line bg-surface-1/90 p-3 md:p-4 shadow-lg">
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

        <Link
          href={`/kalendarz/nowy?data=${iso}`}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-green-500 hover:bg-green-400 px-2.5 py-1.5 text-[11px] font-bold text-fg transition-colors"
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

      <ListaWydarzen iso={iso} wydarzenia={wydarzenia} />
    </section>
  );
}

function ListaWydarzen({
  iso,
  wydarzenia,
}: {
  iso: string;
  wydarzenia: readonly WydarzenieKalendarza[];
}) {
  if (wydarzenia.length === 0) {
    return (
      <div className="mt-3 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line py-5 text-center">
        <Info className="w-4 h-4 text-fg-faint" />
        <p className="text-[11px] text-fg-muted max-w-[220px]">Nic nie zaplanowano na ten dzień.</p>
        <Link
          href={`/kalendarz/nowy?data=${iso}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-green-500 hover:bg-green-400 px-3 py-1.5 text-[11px] font-bold text-fg transition-colors"
        >
          <CalendarPlus className="w-3.5 h-3.5" /> Dodaj wydarzenie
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
          <Link
            key={wydarzenie.id}
            href={`/kalendarz/${wydarzenie.id}/obecnosc`}
            className={`flex items-center gap-2.5 rounded-xl border border-line border-l-[3px] ${getKolorBorder(wydarzenie.druzyna_kolor)} bg-surface-2/40 hover:bg-surface-2 px-2.5 py-2 transition-colors`}
          >
            <span className="w-10 flex-shrink-0 text-[13px] font-bold text-fg tabular-nums">
              {wydarzenie.godzina.slice(0, 5)}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block truncate text-[13px] font-semibold text-fg">
                {styl.label}
                {wydarzenie.przeciwnik ? ` vs ${wydarzenie.przeciwnik}` : ''}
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
            </span>
            <ChevronRight className="w-4 h-4 flex-shrink-0 text-fg-faint" />
          </Link>
        );
      })}
    </div>
  );
}
