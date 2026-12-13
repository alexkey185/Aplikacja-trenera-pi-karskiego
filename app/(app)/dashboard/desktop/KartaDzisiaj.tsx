import Link from 'next/link';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { formatLiczbeWydarzen, formatTypWydarzenia, getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { formatDzienMiesiacPL } from '@/lib/dates';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import { PigulkaFrekwencji } from '@/components/dashboard/PigulkaFrekwencji';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Karta „DZISIAJ” pulpitu desktopowego (Opcja B).
 *
 * Stanęła między siatką 7 dni a dolnymi kartami, bo dzisiejsze zajęcia były
 * wcześniej tylko kropką na kafelku i wpisem w „Nadchodzących” — trener
 * otwiera pulpit przed treningiem i ma od razu widzieć, co go dziś czeka.
 * Gdy dziś nie ma nic zaplanowanego, karta NIE renderuje się wcale (zwraca
 * `null`): w dzień wolny nie zabiera miejsca na ekranie.
 *
 * Nagłówek stoi na akcencie (`ok` → `ok-strong`), a wydarzenia pod nim na
 * `surface-1`: na zielonym tle kolor drużyny i pigułka frekwencji traciłyby
 * kontrast. Zielona ramka (`border-ok/50`) i cień w tym samym kolorze wiążą
 * kartę z kafelkiem „DZIŚ” w siatce powyżej.
 *
 * Każdy wiersz ma bezpośredni link „Obecność” do `/kalendarz/[id]/obecnosc`
 * (`linkObecnosci` dokłada `?powrot=pulpit`, więc trener wraca na pulpit,
 * a nie do kalendarza). Wiersz nie jest linkiem w całości — link w linku
 * byłby nieprawidłowym HTML-em.
 */
export function KartaDzisiaj({
  dzisISO,
  wydarzenia,
  pigulki = {},
  grafikWszystkichDruzyn = false,
}: {
  dzisISO: string;
  /** Dzisiejsze wydarzenia, już posortowane po godzinie. */
  wydarzenia: readonly TreningZObecnoscia[];
  /** Pigułki frekwencji per id wydarzenia — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  /** Trener ma więcej niż jedną drużynę — wiersz podpisuje się jej nazwą. */
  grafikWszystkichDruzyn?: boolean;
}) {
  if (wydarzenia.length === 0) return null;

  const liczba = wydarzenia.length;

  return (
    <section
      aria-label="Dzisiaj"
      className="mb-4 hidden overflow-hidden rounded-3xl border border-ok/50 bg-surface-1 shadow-lg shadow-ok/15 md:block"
    >
      {/* Pasek nagłówka na akcencie. Etykieta i pigułka biorą `surface-1`
          (kolor wnętrza karty), nie `fg`: na zieleni jasnego motywu `fg` daje
          ~3:1, a `surface-1` — ponad 5:1; w ciemnym motywie ten sam token to
          grafit na jasnej zieleni. */}
      <div className="flex items-center gap-3 bg-gradient-to-br from-ok to-ok-strong px-4 py-3">
        <CalendarDays className="h-4 w-4 flex-shrink-0 text-surface-1" aria-hidden />
        <div className="min-w-0">
          <h2 className="text-sm font-black uppercase leading-none tracking-widest text-surface-1">
            Dzisiaj
          </h2>
          <p className="mt-1 truncate text-[11px] font-semibold leading-none text-surface-1">
            {formatDzienMiesiacPL(dzisISO)}
          </p>
        </div>
        <span className="ml-auto flex-shrink-0 rounded-full bg-overlay-3 px-2.5 py-1 text-[11px] font-bold text-surface-1">
          {liczba} {formatLiczbeWydarzen(liczba)}
        </span>
      </div>

      {/* Wiersze dzieli `divide-line` — bez kafelka w kafelku, żeby przy trzech
          wydarzeniach karta nie zamieniła się w stos pudełek. `min-h-12` to
          48 px celu dotyku dla linku „Obecność”. */}
      <div className="divide-y divide-line">
        {wydarzenia.map((trening) => {
          const miejsce = trening.miejsce?.trim();
          return (
            <div key={trening.id} className="flex min-h-12 items-center gap-3 px-4 py-2">
              <span
                aria-hidden
                className={`h-8 w-1.5 flex-shrink-0 rounded-full ${getKolorDruzyny(
                  trening.druzyna_kolor,
                )}`}
              />
              <span className="w-11 flex-shrink-0 text-[13px] font-bold tabular-nums text-fg">
                {trening.godzina.slice(0, 5)}
              </span>
              <IkonaTypu typ={trening.typ} className="h-4 w-4 flex-shrink-0 text-fg-muted" />

              {/* Tytuł jest jedynym elementem, który się ucina — długa nazwa
                  rywala nie może wypchnąć pigułki frekwencji ani linku. */}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-fg">
                  {formatTypWydarzenia(trening.typ)}
                  {trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''}
                </div>
                {(miejsce || grafikWszystkichDruzyn) && (
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted">
                    {grafikWszystkichDruzyn && trening.druzyna_nazwa && (
                      <span className="flex min-w-0 flex-shrink-0 items-center gap-1">
                        <span
                          aria-hidden
                          className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${getKolorDruzyny(
                            trening.druzyna_kolor,
                          )}`}
                        />
                        <span className="max-w-[10rem] truncate font-semibold text-fg-soft">
                          {trening.druzyna_nazwa}
                        </span>
                      </span>
                    )}
                    {miejsce && <span className="truncate">· {miejsce}</span>}
                  </div>
                )}
              </div>

              <PigulkaFrekwencji podsumowanie={pigulki[trening.id]} />

              <Link
                href={linkObecnosci(trening.id, 'pulpit')}
                aria-label={`Obecność: ${formatTypWydarzenia(trening.typ)} o ${trening.godzina.slice(0, 5)}`}
                className="flex flex-shrink-0 items-center gap-1 rounded-lg border border-line bg-overlay-1 px-2.5 py-1.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
              >
                Obecność
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
