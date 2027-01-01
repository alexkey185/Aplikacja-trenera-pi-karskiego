import Link from 'next/link';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Palmtree,
  PartyPopper,
  Users,
} from 'lucide-react';
import { SiatkaRodzica } from '@/components/SiatkaRodzica';
import { StatystykiMiesiaca } from '@/components/StatystykiMiesiaca';
import { NotatkaWydarzenia } from '@/components/NotatkaWydarzenia';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import { getRodzicKalendarz, type WydarzenieKalendarza } from '@/lib/rodzic';
import { STATUS_DEKLARACJI_KLASA, ostatniZapis } from '@/lib/deklaracje';
import { kropkiWydarzen } from '@/lib/kalendarz-miesiac';
import { opisZakresu } from '@/lib/okresy-wolne';
import { nazwaSwieta } from '@/lib/swieta';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { linkDoMapy } from '@/lib/mapa';
import { stylTypu } from '@/lib/typ-wydarzenia-styl';
import { MONTHS_PL, formatDataKrotka, getDzisISO, pad2 } from '@/lib/dates';
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';

/* Wygląd typów wydarzenia żyje w `lib/typ-wydarzenia-styl.ts` — czyta go ten
   ekran i modal dnia (`components/SiatkaRodzica.tsx`), żeby „Mecz” miał ten
   sam kolor w liście i w podglądzie dnia. */

const STATUS_OBECNOSCI: Record<string, { label: string; klasa: string }> = {
  obecny: { label: 'obecny', klasa: 'text-ok' },
  nieobecny: { label: 'nieobecny', klasa: 'text-danger' },
};

/**
 * Kalendarz rodzica — ta sama siatka miesiąca co u trenera.
 *
 * Wcześniej rodzic dostawał własną kratkę (ramka + godzina w środku) i nie
 * widział zaznaczonych przerw świątecznych ani ferii: trener miał bursztynowe
 * dni i czerwone numery świąt, a rodzic „pusty” miesiąc, który wyglądał jak brak
 * planu. Teraz oba panele rysują `SiatkaMiesiaca` z `components/` — numer dnia,
 * kropki w kolorach drużyn, bursztynowy okres wolny, czerwone święta — a różnica
 * jest w tym, co pod siatką: rodzic widzi własne deklaracje i statusy trenera,
 * trener panel dnia z akcjami.
 *
 * Nawigacja miesiąca zostaje po stronie serwera (`?miesiac=YYYY-MM`), bo rodzic
 * tylko przegląda — nie ma tu filtra drużyn, wyboru dnia ani dodawania zajęć.
 */
export default async function RodzicKalendarzPage({
  searchParams,
}: {
  searchParams: Promise<{ miesiac?: string }>;
}) {
  const params = await searchParams;
  const kalendarz = await getRodzicKalendarz(params.miesiac);
  const { rok, miesiacIdx, dzieci, wydarzenia, okresyWolne } = kalendarz;

  const poDniach: Record<string, WydarzenieKalendarza[]> = {};
  wydarzenia.forEach((wydarzenie) => {
    (poDniach[wydarzenie.data] ??= []).push(wydarzenie);
  });

  // Siatka rysuje tylko kropki — `kropkiWydarzen()` sprowadza mapę do
  // `{ id, kolor }`, więc komponent nie potrzebuje pełnych wydarzeń.
  const dni = kropkiWydarzen(poDniach, (wydarzenie) => wydarzenie.druzynaKolor);

  /** Drużyny widoczne w miesiącu — legenda pod siatką pokazuje ich kolory. */
  const druzyny = [
    ...new Map(
      wydarzenia.map((wydarzenie) => [
        wydarzenie.druzynaId,
        {
          id: wydarzenie.druzynaId,
          nazwa: wydarzenie.druzynaNazwa,
          kolor: wydarzenie.druzynaKolor,
        },
      ]),
    ).values(),
  ].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));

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

      <section
        className="mb-5 -mx-1 rounded-3xl border border-line bg-surface-1/80 p-1 shadow-2xl shadow-black/60 animate-fadeIn sm:mx-0 sm:p-3 md:p-4"
        aria-label="Kalendarz miesiąca"
      >
        <div className="mb-2 flex items-center gap-2">
          <Link
            href={linkMiesiaca(poprzedni.rok, poprzedni.idx)}
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg sm:h-9 sm:w-9"
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 text-center text-[13px] font-bold capitalize leading-tight text-fg sm:text-sm">
            {MONTHS_PL[miesiacIdx]} {rok}
          </div>
          <Link
            href={linkMiesiaca(nastepny.rok, nastepny.idx)}
            className="flex h-[44px] w-[44px] flex-shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg sm:h-9 sm:w-9"
            aria-label="Następny miesiąc"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        <StatystykiMiesiaca wydarzenia={wydarzenia} wszystkieDruzyny={druzyny.length > 1} />

        {/* Siatka z modalem dnia: tap w kratkę otwiera podgląd wydarzeń,
            statusów dzieci i linku do Map (`components/SiatkaRodzica.tsx`). */}
        <SiatkaRodzica
          rok={rok}
          miesiacIdx={miesiacIdx}
          dni={dni}
          dzis={dzis}
          okresyWolne={okresyWolne}
          wydarzenia={wydarzenia}
          dzieci={dzieci}
        />


        {/* Legenda mówi to samo, co u trenera: kolor kropki to drużyna,
            bursztynowa kratka to okres wolny, czerwony numer to święto. */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 border-t border-line pt-3 text-[10px] text-fg-muted">
          {druzyny.map((druzyna) => (
            <span key={druzyna.id} className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${getKolorDruzyny(druzyna.kolor)}`}
                aria-hidden="true"
              />
              {druzyna.nazwa}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[4px] border border-amber-500/40 bg-amber-500/15"
              aria-hidden="true"
            />
            okres wolny
          </span>
          <span className="font-semibold text-danger">święto</span>
          {dzis.slice(0, 7) !== miesiacParam && (
            <Link href="/rodzic/kalendarz" className="font-semibold text-ok hover:underline">
              Dziś
            </Link>
          )}
        </div>
      </section>

      {okresyWolne.length > 0 && (
        <section
          className="mb-5 rounded-3xl border border-amber-500/25 bg-amber-500/10 p-4 animate-fadeIn"
          aria-label="Przerwy w miesiącu"
        >
          <div className="mb-2 flex items-center gap-2">
            <Palmtree className="h-4 w-4 flex-shrink-0 text-warn" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-warn">
              Przerwy i dni wolne
            </h2>
          </div>
          <ul className="space-y-1.5">
            {okresyWolne.map((okres) => (
              <li key={okres.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold text-fg">{okres.nazwa}</span>
                <span className="text-[11px] text-fg-muted">
                  {opisZakresu(okres.od, okres.do_dnia)}
                </span>
                {druzyny.length > 1 && (
                  <span className="text-[11px] text-fg-muted">
                    ·{' '}
                    {druzyny.find((druzyna) => druzyna.id === okres.druzyna_id)?.nazwa ?? 'Drużyna'}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-fg-muted">
            W te dni trener nie planuje zajęć — przerwy zaznacza kadra drużyny, a kalendarz maluje
            je na bursztynowo.
          </p>
        </section>
      )}

      <section className="animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 text-ok" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Wydarzenia w miesiącu
          </h2>
        </div>

        {wydarzenia.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-5 text-sm text-fg-muted">
            {okresyWolne.length > 0
              ? 'W tym miesiącu nie ma zaplanowanych zajęć — trwa przerwa wypisana wyżej.'
              : 'W tym miesiącu nie ma zaplanowanych zajęć drużyn Twoich dzieci.'}
          </p>
        ) : (
          <ul className="space-y-4">
            {Object.entries(poDniach).map(([data, lista]) => {
              const swietoDnia = nazwaSwieta(data);
              const wolneDnia = okresyWolne.find(
                (okres) => data >= okres.od && data <= okres.do_dnia,
              );

              return (
                <li key={data}>
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-fg-soft">
                      {formatDataKrotka(data)}
                    </span>
                    {data === dzis && (
                      <span className="rounded-full border border-green-400/40 bg-green-500/20 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-ok-soft">
                        DZIŚ
                      </span>
                    )}
                    {swietoDnia && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-400/40 bg-red-500/20 px-1.5 py-0.5 text-[9px] font-bold text-danger-soft">
                        <PartyPopper className="h-2.5 w-2.5" aria-hidden="true" />
                        {swietoDnia}
                      </span>
                    )}
                    {wolneDnia && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-warn">
                        <Palmtree className="h-2.5 w-2.5" aria-hidden="true" />
                        {wolneDnia.nazwa}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-2">
                    {lista.map((wydarzenie) => {
                      const styl = stylTypu(wydarzenie.typ);
                      const dzieciDruzyny = dzieci.filter(
                        (dziecko) => dziecko.druzynaId === wydarzenie.druzynaId,
                      );
                      // Miejsce zajęć jako link do Map — ten sam wzorzec co na
                      // pulpicie i karcie dziecka (`lib/mapa.ts`).
                      const linkMapy = linkDoMapy(wydarzenie.miejsce);
                      return (
                        <li
                          key={wydarzenie.id}
                          className="rounded-2xl border border-line bg-surface-1/80 px-4 py-3 shadow-lg shadow-black/30"
                        >
                          <div className="flex items-start gap-3">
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
                                <span className="truncate text-[11px] text-fg-muted">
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
                            </div>
                          </div>
                          {/* Informacja od trenera (`treningi.notatki`) — tak
                              samo jak w panelu i na karcie dziecka. */}
                          <NotatkaWydarzenia notatki={wydarzenie.notatki} className="mt-2" />
                          {dzieciDruzyny.length > 0 && (
                            <ul className="mt-2 flex flex-wrap items-center gap-1.5">
                              {dzieciDruzyny.map((dziecko) => {
                                // Widoczny status = ostatni zapis. Trener i rodzic
                                // zapisują do różnych tabel, więc bez porównania
                                // czasów kalendarz pokazywał wpis trenera nawet
                                // wtedy, gdy rodzic odpowiedział później.
                                const widoczny = ostatniZapis({
                                  trenera:
                                    wydarzenie.statusy.find(
                                      (wpis) => wpis.zawodnikId === dziecko.id,
                                    ) ?? null,
                                  rodzica:
                                    wydarzenie.deklaracje.find(
                                      (wpis) => wpis.zawodnikId === dziecko.id,
                                    ) ?? null,
                                });
                                const statusObecnosci =
                                  widoczny?.zrodlo === 'trener'
                                    ? STATUS_OBECNOSCI[widoczny.status]
                                    : undefined;
                                return (
                                  <li
                                    key={dziecko.id}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-[10px]"
                                  >
                                    <span className="font-semibold text-fg-soft">
                                      {dziecko.imie}
                                    </span>
                                    {statusObecnosci ? (
                                      <span className={`font-semibold ${statusObecnosci.klasa}`}>
                                        {statusObecnosci.label}
                                      </span>
                                    ) : widoczny?.zrodlo === 'rodzic' ? (
                                      <span
                                        className={`rounded-full border px-1.5 text-[9px] font-semibold ${STATUS_DEKLARACJI_KLASA[widoczny.status]}`}
                                      >
                                        {widoczny.status === 'nieobecny'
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
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

