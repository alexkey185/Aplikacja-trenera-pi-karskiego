'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { formatDataKrotka, toISO } from '@/lib/dates';
import { formatDzienTyg, getKolorDruzyny, wybierzDniMobile } from '@/lib/dashboard-prezentacja';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Siatka tygodnia pulpitu desktopowego: 3 kafelki na mobile, 7 na desktopie.
 * Obliczenia (okno dni mobilnych, kolory) przeniesione do
 * `lib/dashboard-prezentacja.ts` — tu zostaje sam widok.
 *
 * Okno 7 dni jest WYŚRODKOWANE na dniu (`oknoSiedmiuDni` w `lib/dates.ts`):
 * domyślnie środkiem jest dzisiaj, więc kafelek „DZIŚ” stoi zawsze czwarty od
 * lewej, a wzrok nie musi go szukać na początku/końcu siatki. Dni po lewej już
 * minęły i są przygaszone (`opacity-75`) — czytanie idzie od środka w prawo.
 *
 * Strzałki przesuwają środek okna o 7 dni (`?w=YYYY-MM-DD`). Gdy oglądane okno
 * nie jest bieżącym (środek ≠ dziś), w nagłówku pojawia się kompaktowy link
 * „Wróć do dziś” prowadzący do `/dashboard`.
 *
 * `grafikWszystkichDruzyn` dopisuje pod zakresem adnotację, że siatka pokazuje
 * zajęcia WSZYSTKICH drużyn trenera — bez tego wybrana w nagłówku drużyna
 * (np. 2019) i kropki innego rocznika wyglądały na błąd filtra.
 */
export function SiatkaTygodnia({
  dniISO,
  pierwszyDzienISO,
  ostatniDzienISO,
  prevOkno,
  nextOkno,
  srodekOknaISO,
  dzisISO,
  selectedDate,
  eventMap,
  onWybierzDzien,
  grafikWszystkichDruzyn = false,
}: {
  dniISO: string[];
  /** Pierwszy dzień wyświetlanego okna (dziś − 3 w widoku domyślnym). */
  pierwszyDzienISO: string;
  /** Ostatni dzień wyświetlanego okna (dziś + 3 w widoku domyślnym). */
  ostatniDzienISO: string;
  /** Środek poprzedniego/następnego okna — wartości `?w=` dla strzałek. */
  prevOkno: string;
  nextOkno: string;
  /** Dzień na środku okna; równy dzisiejszemu, gdy oglądamy bieżący zakres. */
  srodekOknaISO: string;
  dzisISO: string;
  selectedDate: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  onWybierzDzien: (dataISO: string) => void;
  /** Trener ma więcej niż jedną drużynę, więc siatka jest wspólna dla wszystkich. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const dni = dniISO.map((iso) => new Date(iso + 'T00:00:00'));
  const dniMobile = wybierzDniMobile(dniISO, dzisISO);
  const oknoBiezace = srodekOknaISO === dzisISO;

  // Akcent wyłącznie na tokenach motywu (`ok`, `info`): ten sam zielony co
  // karta „DZISIAJ” i pigułki frekwencji, a w jasnym motywie przyciemniony
  // odpowiednik zamiast jasnego odcienia z palety Tailwinda.
  const klasaKafelka = (czyDzis: boolean, czyWybrany: boolean) =>
    czyDzis
      ? 'border-2 border-ok/60 bg-gradient-to-b from-ok/15 to-ok/5 ring-2 ring-ok/20 shadow-lg shadow-ok/20'
      : czyWybrany
        ? 'border-2 border-info/60 bg-gradient-to-b from-info/20 to-info/5 ring-2 ring-info/15 shadow-lg shadow-info/15'
        : '';

  return (
    <div className="mb-4 animate-fadeIn rounded-3xl border border-surface-2 bg-surface-1/90 p-3 shadow-2xl shadow-black/60 md:p-4">
      <div className="mb-3 flex items-center justify-between md:mb-4">
        <Link
          href={`/dashboard?w=${prevOkno}`}
          /* Przełączenie okna to nowy render CAŁEGO Pulpitu (kilkanaście
             zapytań) — automatyczny prefetch strzałek dokładał dwa takie rendery
             do każdego wejścia na `/dashboard`. */
          prefetch={false}
          aria-label="Poprzednie 7 dni"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg transition-colors hover:bg-overlay-3"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <div className="px-2 text-center">
          <div className="text-sm font-bold text-fg">
            {formatDataKrotka(pierwszyDzienISO)} – {formatDataKrotka(ostatniDzienISO)}
          </div>
          {oknoBiezace ? (
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-ok">
              Bieżące 7 dni
            </div>
          ) : (
            <Link
              href="/dashboard"
              prefetch={false}
              className="mt-0.5 inline-flex items-center gap-1 rounded-full border border-ok/40 bg-ok/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-ok-strong transition-colors hover:bg-ok/20"
            >
              <RotateCcw className="h-2.5 w-2.5" aria-hidden />
              Wróć do dziś
            </Link>
          )}
          {grafikWszystkichDruzyn && (
            <div className="mt-0.5 text-[10px] font-semibold text-fg-faint">
              grafik wszystkich drużyn
            </div>
          )}
        </div>
        <Link
          href={`/dashboard?w=${nextOkno}`}
          prefetch={false}
          aria-label="Następne 7 dni"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg transition-colors hover:bg-overlay-3"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 md:hidden">
        {dniMobile.map((dataISO) => {
          const dzien = new Date(dataISO + 'T00:00:00');
          const eventy = eventMap[dataISO] ?? [];
          const czyDzis = dataISO === dzisISO;
          const czyWybrany = dataISO === selectedDate;
          const miniony = dataISO < dzisISO;
          return (
            <button
              key={dataISO}
              onClick={() => onWybierzDzien(dataISO)}
              aria-current={czyDzis ? 'date' : undefined}
              className={`relative flex min-h-[88px] flex-col items-center justify-center rounded-2xl p-2 text-left transition-all ${
                klasaKafelka(czyDzis, czyWybrany) ||
                'border border-line bg-surface-2/60 hover:border-line-strong'
              } ${miniony && !czyDzis ? 'opacity-75' : ''}`}
            >
              {czyDzis && <EtykietaDzis className="absolute right-1.5 top-1.5" />}
              <div
                className={`mb-1 text-[10px] font-bold uppercase tracking-widest ${
                  czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'
                }`}
              >
                {formatDzienTyg(dzien)}
              </div>
              <div
                className={`text-3xl font-black leading-none ${
                  czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'
                }`}
              >
                {dzien.getDate()}
              </div>
              {eventy.length > 0 && (
                <div className="mt-3 flex gap-1.5">
                  {eventy.slice(0, 4).map((e, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full shadow-sm ${getKolorDruzyny(e.druzyna_kolor)}`}
                    />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="hidden grid-cols-7 gap-2 md:grid">
        {dni.map((dzien) => {
          const dataISO = toISO(dzien);
          const eventy = eventMap[dataISO] ?? [];
          const czyDzis = dataISO === dzisISO;
          const czyWybrany = dataISO === selectedDate;
          const miniony = dataISO < dzisISO;
          return (
            <button
              key={dataISO}
              onClick={() => onWybierzDzien(dataISO)}
              aria-current={czyDzis ? 'date' : undefined}
              className={`group relative flex min-h-[104px] flex-col rounded-2xl p-3 text-left transition-all hover:-translate-y-0.5 ${
                klasaKafelka(czyDzis, czyWybrany) ||
                'border border-line-soft bg-surface-2/50 hover:border-line-strong hover:bg-surface-2'
              } ${miniony && !czyDzis ? 'opacity-75' : ''}`}
            >
              {czyDzis && <EtykietaDzis className="absolute right-2 top-2" />}
              <div className="mb-2 w-full flex-shrink-0">
                <div
                  className={`text-[10px] font-bold uppercase tracking-widest ${
                    czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'
                  }`}
                >
                  {formatDzienTyg(dzien)}
                </div>
                <div
                  className={`mt-0.5 text-xl font-black leading-none ${
                    czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'
                  }`}
                >
                  {dzien.getDate()}
                </div>
              </div>

              {eventy.length > 0 && (
                <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
                  {eventy.slice(0, 4).map((e, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full shadow-md ${getKolorDruzyny(e.druzyna_kolor)}`}
                    />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Etykieta „DZIŚ” na środkowym kafelku. Zielona ramka i pierścień mówią to
 * samym kolorem; napis jest dla tych, którzy kolorów nie rozróżniają i dla
 * trenera, który po przesunięciu okna ma od razu wiedzieć, gdzie jest dziś.
 */
function EtykietaDzis({ className = '' }: { className?: string }) {
  return (
    <span
      className={`rounded-full border border-ok/50 bg-ok/15 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none tracking-widest text-ok-strong ${className}`}
    >
      Dziś
    </span>
  );
}

