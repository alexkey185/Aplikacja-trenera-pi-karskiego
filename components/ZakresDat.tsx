'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';

import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';
import {
  DAYS_SHORT,
  MONTHS_PL,
  buildISO,
  daysInMonth,
  firstWeekdayMon,
  formatDisplay,
  getDzisISO,
  parseISO,
} from '@/lib/dates';
import {
  czyBrzegZakresu,
  czyWZakresie,
  czyZakresGotowy,
  dniZakresu,
  domknijZakres,
  klikDnia,
  opisDni,
  type Zakres,
} from '@/lib/zakres-dat';

/**
 * Pole „od – do” z JEDNYM kalendarzem do zaznaczania zakresu.
 *
 * Wcześniej okres wolny miał dwa osobne `DatePicker`y w gridzie dwukolumnowym.
 * Skutki widoczne na telefonie:
 *  • panel kalendarza ma sztywne 300 px, więc nad polem o szerokości ~150 px
 *    wyskakiwał NAD formularzem, zasłaniając pola i przycisk zapisu,
 *  • trzeba było otwierać go dwa razy (osobno „Od” i „Do”), a pomiędzy nie
 *    było widać, jaki zakres już powstał,
 *  • „Od” i „Do” mogły się rozjechać (koniec przed początkiem) — walidacja
 *    dopiero po wysłaniu formularza.
 *
 * Tutaj:
 *  • jedno pole na całą szerokość pokazuje gotowy zakres
 *    (`11.12.2026 → 03.01.2027`) i liczbę dni,
 *  • kalendarz otwiera się jako arkusz od dołu ekranu (na szerszych ekranach
 *    jako okno na środku), więc nigdy nie wisi nad polami formularza,
 *  • pierwszy dotyk ustawia początek, drugi koniec; dni pomiędzy są od razu
 *    podświetlone, więc widać, co się wybierze, ZANIM arkusz się zamknie.
 *
 * Logika wyboru siedzi w `lib/zakres-dat.ts` (testowana w Node) — komponent
 * tylko rysuje.
 */
export function ZakresDat({
  od,
  doDnia,
  onChange,
  nameOd = 'od',
  nameDo = 'do_dnia',
  etykieta = 'Zakres',
}: {
  od: string;
  doDnia: string;
  onChange: (zakres: Zakres) => void;
  nameOd?: string;
  nameDo?: string;
  etykieta?: string;
}) {
  const [otwarty, setOtwarty] = useState(false);
  const zamontowany = useMounted();
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);

  const dzis = useMemo(() => getDzisISO(), []);
  const zakres = useMemo(() => ({ od, doDnia }), [od, doDnia]);
  const liczbaDni = dniZakresu(zakres);

  const [widok, setWidok] = useState(() => {
    const data = od ? parseISO(od) : new Date();
    return { rok: data.getFullYear(), miesiac: data.getMonth() };
  });

  /**
   * Zamknięcie zawsze zostawia poprawny zakres: brak „Do” to przerwa
   * jednodniowa, brak obu dat — dzisiaj. Bez tego formularz mógłby wrócić
   * z pustym polem, którego serwer nie przyjmie.
   */
  const zamknijArkusz = useCallback(() => {
    setOtwarty(false);
    const domkniety = domknijZakres({ od, doDnia }, dzis);
    if (domkniety !== zakres) onChange(domkniety);
  }, [dzis, od, onChange, zakres, doDnia]);

  // Arkusz jest warstwą historii: „wstecz” go zamyka, a Escape i klik w tło
  // przechodzą przez tę samą funkcję. Fokus i blokadę tła daje wspólny hook.
  const zamknij = useModalBack({ otwarty, onZamknij: zamknijArkusz });
  useModalA11y({
    panelRef,
    fokusStartowyRef: zamknijRef,
    onZamknij: zamknij,
    aktywny: otwarty,
  });

  const otworz = () => {
    const data = od ? parseISO(od) : new Date();
    setWidok({ rok: data.getFullYear(), miesiac: data.getMonth() });
    setOtwarty(true);
  };

  const wybierzDzien = useCallback(
    (iso: string) => {
      const nastepny = klikDnia({ od, doDnia }, iso);
      onChange(nastepny);
      // Komplet zakresu zamyka arkusz — tak samo jak pojedyncza data w
      // `DatePicker`. Trener widzi wynik od razu w polu formularza.
      if (czyZakresGotowy(nastepny)) setOtwarty(false);
    },
    [od, doDnia, onChange],
  );

  const zmienMiesiac = (delta: number) =>
    setWidok(({ rok, miesiac }) => {
      let nastepny = miesiac + delta;
      let nowyRok = rok;
      if (nastepny > 11) {
        nastepny = 0;
        nowyRok += 1;
      }
      if (nastepny < 0) {
        nastepny = 11;
        nowyRok -= 1;
      }
      return { rok: nowyRok, miesiac: nastepny };
    });

  const wybierzDzis = () => {
    const data = parseISO(dzis);
    onChange({ od: dzis, doDnia: dzis });
    setWidok({ rok: data.getFullYear(), miesiac: data.getMonth() });
  };

  const komorki = useMemo(() => {
    const wynik: React.ReactNode[] = [];
    const pierwszyDzien = firstWeekdayMon(widok.rok, widok.miesiac);
    const ileDni = daysInMonth(widok.rok, widok.miesiac);

    for (let d = 1; d <= ileDni; d++) {
      const iso = buildISO(widok.rok, widok.miesiac, d);
      const brzeg = czyBrzegZakresu(zakres, iso);
      const wZakresie = czyWZakresie(zakres, iso);
      const toDzis = iso === dzis;

      wynik.push(
        <button
          key={iso}
          type="button"
          onClick={() => wybierzDzien(iso)}
          aria-pressed={brzeg}
          aria-label={formatDisplay(iso)}
          className={`flex h-11 touch-manipulation select-none items-center justify-center rounded-lg text-sm font-semibold tabular-nums transition-colors ${
            brzeg
              ? 'bg-green-500 text-fg shadow-lg shadow-green-500/30'
              : wZakresie
                ? 'bg-green-500/20 text-ok'
                : toDzis
                  ? 'text-ok ring-1 ring-inset ring-green-400/50'
                  : 'text-fg/80 hover:bg-overlay-2 active:bg-overlay-2'
          }`}
        >
          {d}
        </button>,
      );
    }

    // Puste kafelki z przodu, żeby siatka startowała od właściwego dnia
    // tygodnia. Bez cyfr z sąsiednich miesięcy (jak w `DatePicker`) — przy
    // wyborze zakresu pomyłka o dzień kosztowałaby więcej niż jedno tapnięcie.
    const odstep = Array.from({ length: pierwszyDzien }, (_, i) => (
      <span key={`pusty-${i}`} aria-hidden="true" />
    ));

    return [...odstep, ...wynik];
  }, [dzis, wybierzDzien, zakres, widok]);

  return (
    <>
      <input type="hidden" name={nameOd} value={od} />
      <input type="hidden" name={nameDo} value={doDnia} />

      <div>
        <div className="mb-1.5 flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 text-fg-muted" />
          <span className="text-xs font-semibold uppercase tracking-wider text-fg-soft">
            {etykieta}
            <span className="ml-1 text-ok">*</span>
          </span>
          <span className="ml-auto rounded-md bg-green-500/10 px-1.5 py-0.5 text-[10px] font-bold text-ok">
            {opisDni(liczbaDni)}
          </span>
        </div>

        <button
          type="button"
          onClick={otworz}
          className="field-frame flex w-full touch-manipulation items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2 text-left transition-colors hover:border-green-400/40 active:bg-overlay-2"
        >
          <span className="text-sm font-semibold tabular-nums text-fg">
            {formatDisplay(od) || 'Od'}
          </span>
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 text-fg-faint" />
          <span className="text-sm font-semibold tabular-nums text-fg">
            {formatDisplay(doDnia) || 'Do'}
          </span>
          <CalendarDays
            aria-hidden="true"
            className="ml-auto h-4 w-4 flex-shrink-0 text-fg-muted"
          />
        </button>
      </div>

      {zamontowany &&
        otwarty &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center sm:p-6">
            <button
              type="button"
              aria-label="Zamknij kalendarz"
              onClick={zamknij}
              className="absolute inset-0 h-full w-full cursor-default bg-surface-0/80 backdrop-blur-md"
            />

            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="zakres-dat-tytul"
              className="relative w-full max-w-md overscroll-contain rounded-t-3xl border border-line bg-surface-1 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] shadow-2xl shadow-black/80 sm:rounded-3xl sm:pb-3"
            >
              <div className="flex items-center gap-2 px-4 pb-1 pt-3">
                <h2 id="zakres-dat-tytul" className="flex-1 text-sm font-bold text-fg">
                  Zakres przerwy
                </h2>
                <button
                  ref={zamknijRef}
                  type="button"
                  onClick={zamknij}
                  aria-label="Zamknij"
                  className="flex h-11 w-11 items-center justify-center rounded-lg bg-overlay-1 text-fg-muted transition-colors active:bg-overlay-3"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Podgląd wyboru: widać, co jest początkiem, a co czeka na koniec. */}
              <div className="flex items-center gap-2 px-4 pb-2 text-[11px] font-semibold tabular-nums">
                <span className="rounded-lg bg-green-500/15 px-2 py-1 text-ok">
                  {formatDisplay(od) || 'od początku'}
                </span>
                <ArrowRight aria-hidden="true" className="h-3 w-3 text-fg-faint" />
                <span
                  className={`rounded-lg px-2 py-1 ${
                    doDnia ? 'bg-green-500/15 text-ok' : 'bg-overlay-2 text-fg-muted'
                  }`}
                >
                  {formatDisplay(doDnia) || 'wybierz koniec'}
                </span>
              </div>

              <div className="flex items-center justify-between border-y border-line px-3 py-2">
                <button
                  type="button"
                  onClick={() => zmienMiesiac(-1)}
                  aria-label="Poprzedni miesiąc"
                  className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg border border-line bg-overlay-1 text-fg-soft transition-colors active:bg-overlay-3"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="text-center">
                  <div className="text-sm font-bold text-fg">
                    {MONTHS_PL[widok.miesiac]} {widok.rok}
                  </div>
                  <div className="text-[10px] uppercase tracking-widest text-fg-faint">
                    {doDnia ? opisDni(liczbaDni) : 'wybierz koniec'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => zmienMiesiac(1)}
                  aria-label="Następny miesiąc"
                  className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg border border-line bg-overlay-1 text-fg-soft transition-colors active:bg-overlay-3"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 px-3 pt-2.5">
                {DAYS_SHORT.map((dzien) => (
                  <span
                    key={dzien}
                    className="text-center text-[10px] font-bold uppercase tracking-wider text-fg-faint"
                  >
                    {dzien}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 px-3 pb-2 pt-1">{komorki}</div>

              <div className="flex items-center justify-between gap-2 border-t border-line px-3 pt-2.5">
                <button
                  type="button"
                  onClick={wybierzDzis}
                  className="min-h-11 rounded-lg px-3 py-2 text-xs font-semibold text-fg-muted transition-colors active:text-fg"
                >
                  Dziś
                </button>
                <button
                  type="button"
                  onClick={zamknij}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-500 px-3 py-2 text-xs font-bold text-fg transition-colors active:bg-green-400"
                >
                  <Check className="h-3.5 w-3.5" />
                  Gotowe
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
