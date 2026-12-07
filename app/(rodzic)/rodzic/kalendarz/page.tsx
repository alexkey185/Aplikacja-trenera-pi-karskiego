import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Users } from 'lucide-react';
import { getRodzicKalendarz, type WydarzenieKalendarza } from '@/lib/rodzic';
import { STATUS_DEKLARACJI_KLASA } from '@/lib/deklaracje';
import { naStatusObecnosci } from '@/lib/statusy-obecnosci';
import {
  DAYS_SHORT,
  MONTHS_PL,
  buildISO,
  daysInMonth,
  firstWeekdayMon,
  formatDataKrotka,
  getDzisISO,
  pad2,
} from '@/lib/dates';

type StylTypu = { kropka: string; badge: string; label: string };

const TYP_STYL: Record<string, StylTypu> = {
  trening: {
    kropka: 'bg-green-400',
    badge: 'border-green-400/40 bg-green-500/20 text-ok-soft',
    label: 'Trening',
  },
  mecz: {
    kropka: 'bg-red-400',
    badge: 'border-red-400/40 bg-red-500/20 text-danger-soft',
    label: 'Mecz',
  },
  sparing: {
    kropka: 'bg-blue-400',
    badge: 'border-blue-400/40 bg-blue-500/20 text-info-strong',
    label: 'Sparing',
  },
  turniej: {
    kropka: 'bg-purple-400',
    badge: 'border-purple-400/40 bg-purple-500/20 text-fg',
    label: 'Turniej',
  },
};

const TYP_DOMYSLNY: StylTypu = {
  kropka: 'bg-fg-muted',
  badge: 'border-line bg-overlay-1 text-fg-muted',
  label: 'Zajęcia',
};

const STATUS_OBECNOSCI: Record<string, { label: string; klasa: string }> = {
  obecny: { label: 'obecny', klasa: 'text-ok' },
  nieobecny: { label: 'nieobecny', klasa: 'text-danger' },
};


export default async function RodzicKalendarzPage({
  searchParams,
}: {
  searchParams: Promise<{ miesiac?: string }>;
}) {
  const params = await searchParams;
  const kalendarz = await getRodzicKalendarz(params.miesiac);
  const { rok, miesiacIdx, dzieci, wydarzenia } = kalendarz;

  const poDniach = new Map<string, WydarzenieKalendarza[]>();
  wydarzenia.forEach((wydarzenie) => {
    const lista = poDniach.get(wydarzenie.data) ?? [];
    lista.push(wydarzenie);
    poDniach.set(wydarzenie.data, lista);
  });

  const dni = daysInMonth(rok, miesiacIdx);
  const offset = firstWeekdayMon(rok, miesiacIdx);
  const dzis = getDzisISO();
  const miesiacParam = `${rok}-${pad2(miesiacIdx + 1)}`;

  const poprzedni = miesiacIdx === 0 ? { rok: rok - 1, idx: 11 } : { rok, idx: miesiacIdx - 1 };
  const nastepny = miesiacIdx === 11 ? { rok: rok + 1, idx: 0 } : { rok, idx: miesiacIdx + 1 };
  const linkMiesiaca = (r: number, i: number) => `/rodzic/kalendarz?miesiac=${r}-${pad2(i + 1)}`;

  if (dzieci.length === 0) {
    return (
      <div className="w-full">
        <h1 className="mb-2 text-2xl font-bold leading-tight text-fg md:text-3xl">Kalendarz</h1>
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-8 text-center shadow-2xl shadow-black/60">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-line bg-surface-2/70">
            <Users className="h-8 w-8 text-ok" strokeWidth={1.5} />
          </div>
          <h2 className="mb-2 text-lg font-bold text-fg">Brak powiązanych dzieci</h2>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-fg-muted">
            Kalendarz pokaże zajęcia drużyny Twojego dziecka, gdy konto zostanie połączone z kartą
            zawodnika.
          </p>
          <Link
            href="/rodzic"
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-line bg-surface-2/70 px-4 py-2 text-sm font-semibold text-fg-soft transition-colors hover:bg-surface-2"
          >
            Wróć do panelu
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="w-full">
      <header className="mb-5 animate-fadeIn">
        <h1 className="text-2xl font-bold leading-tight text-fg drop-shadow-lg md:text-3xl">
          Kalendarz
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Zajęcia drużyn Twoich dzieci — obecność zapisana przez trenera i Twoje deklaracje.
        </p>
      </header>
      <section className="mb-5 rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl shadow-black/60 animate-fadeIn">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={linkMiesiaca(poprzedni.rok, poprzedni.idx)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="text-center">
            <div className="text-sm font-bold capitalize text-fg">
              {MONTHS_PL[miesiacIdx]} {rok}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-fg-muted">
              {wydarzenia.length === 1 ? '1 wydarzenie' : `${wydarzenia.length} wydarzeń`}
            </div>
          </div>
          <Link
            href={linkMiesiaca(nastepny.rok, nastepny.idx)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            aria-label="Następny miesiąc"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {DAYS_SHORT.map((dzien) => (
            <div
              key={dzien}
              className="py-1 text-center text-[10px] font-bold uppercase tracking-widest text-fg-muted"
            >
              {dzien}
            </div>
          ))}
          {Array.from({ length: offset }, (_, indeks) => (
            <div key={`pusty-${indeks}`} aria-hidden />
          ))}
          {Array.from({ length: dni }, (_, indeks) => {
            const iso = buildISO(rok, miesiacIdx, indeks + 1);
            const lista = poDniach.get(iso) ?? [];
            const jestDzis = iso === dzis;
            return (
              <div
                key={iso}
                className={`min-h-[58px] rounded-xl border p-1 ${
                  jestDzis ? 'border-green-500/60 bg-green-500/10' : 'border-line bg-surface-1/60'
                }`}
              >
                <div className={`text-[10px] font-bold ${jestDzis ? 'text-ok' : 'text-fg-muted'}`}>
                  {indeks + 1}
                </div>
                <div className="mt-0.5 space-y-0.5">
                  {lista.slice(0, 2).map((wydarzenie) => {
                    const styl = TYP_STYL[wydarzenie.typ] ?? TYP_DOMYSLNY;
                    const podpis = `${styl.label} ${wydarzenie.godzina.slice(0, 5)}`;
                    return (
                      <div
                        key={wydarzenie.id}
                        className="flex items-center gap-1 truncate text-[9px] font-semibold text-fg-soft"
                        title={podpis}
                      >
                        <span
                          className={`inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full ${styl.kropka}`}
                        />
                        <span className="truncate">{wydarzenie.godzina.slice(0, 5)}</span>
                      </div>
                    );
                  })}
                  {lista.length > 2 && (
                    <div className="text-[9px] font-semibold text-fg-muted">
                      +{lista.length - 2}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 border-t border-line pt-3">
          {Object.entries(TYP_STYL).map(([typ, styl]) => (
            <span key={typ} className="inline-flex items-center gap-1.5 text-[10px] text-fg-muted">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${styl.kropka}`} />
              {styl.label}
            </span>
          ))}
          {dzis.slice(0, 7) !== miesiacParam && (
            <Link
              href="/rodzic/kalendarz"
              className="text-[10px] font-semibold text-ok hover:underline"
            >
              Dziś
            </Link>
          )}
        </div>
      </section>
      <section className="animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 text-ok" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Wydarzenia w miesiącu
          </h2>
        </div>

        {wydarzenia.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-5 text-sm text-fg-muted">
            W tym miesiącu nie ma zaplanowanych zajęć drużyn Twoich dzieci.
          </p>
        ) : (
          <ul className="space-y-4">
            {Array.from(poDniach.entries()).map(([data, lista]) => (
              <li key={data}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-fg-soft">
                    {formatDataKrotka(data)}
                  </span>
                  {data === dzis && (
                    <span className="rounded-full border border-green-400/40 bg-green-500/20 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-ok-soft">
                      DZIŚ
                    </span>
                  )}
                </div>
                <ul className="space-y-2">
                  {lista.map((wydarzenie) => {
                    const styl = TYP_STYL[wydarzenie.typ] ?? TYP_DOMYSLNY;
                    const dzieciDruzyny = dzieci.filter(
                      (dziecko) => dziecko.druzynaId === wydarzenie.druzynaId,
                    );
                    return (
                      <li
                        key={wydarzenie.id}
                        className="rounded-2xl border border-line bg-surface-1/80 px-4 py-3 shadow-lg shadow-black/30"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1">
                            <span className="text-[10px] font-bold text-fg">
                              {wydarzenie.godzina.slice(0, 5)}
                            </span>
                            <span className={`mt-1 h-1.5 w-1.5 rounded-full ${styl.kropka}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${styl.badge}`}
                              >
                                {styl.label}
                              </span>
                              <span className="truncate text-[11px] text-fg-muted">
                                {wydarzenie.druzynaNazwa}
                              </span>
                            </div>
                            {wydarzenie.przeciwnik && (
                              <div className="mt-0.5 truncate text-sm font-semibold text-fg">
                                vs {wydarzenie.przeciwnik}
                              </div>
                            )}
                            {wydarzenie.miejsce && (
                              <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-fg-muted">
                                <MapPin className="h-3 w-3 flex-shrink-0" />
                                <span className="truncate">{wydarzenie.miejsce}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        {dzieciDruzyny.length > 0 && (
                          <ul className="mt-2 flex flex-wrap items-center gap-1.5">
                            {dzieciDruzyny.map((dziecko) => {
                              const obecnosc = wydarzenie.statusy.find(
                                (wpis) => wpis.zawodnikId === dziecko.id,
                              );
                              const deklaracja = wydarzenie.deklaracje.find(
                                (wpis) => wpis.zawodnikId === dziecko.id,
                              );
                              const stanObecnosci = obecnosc ? naStatusObecnosci(obecnosc.status) : null;
                              const statusObecnosci = stanObecnosci
                                ? STATUS_OBECNOSCI[stanObecnosci]
                                : undefined;
                              return (
                                <li
                                  key={dziecko.id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-[10px]"
                                >
                                  <span className="font-semibold text-fg-soft">{dziecko.imie}</span>
                                  {statusObecnosci ? (
                                    <span className={`font-semibold ${statusObecnosci.klasa}`}>
                                      {statusObecnosci.label}
                                    </span>
                                  ) : deklaracja &&
                                    (deklaracja.status === 'obecny' ||
                                      deklaracja.status === 'nieobecny') ? (
                                    <span
                                      className={`rounded-full border px-1.5 text-[9px] font-semibold ${STATUS_DEKLARACJI_KLASA[deklaracja.status]}`}
                                    >
                                      {deklaracja.status === 'nieobecny'
                                        ? 'zgłoszona nieobecność'
                                        : 'zgłoszona obecność'}
                                    </span>
                                  ) : (
                                    <span className="text-fg-muted">brak wpisu</span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
