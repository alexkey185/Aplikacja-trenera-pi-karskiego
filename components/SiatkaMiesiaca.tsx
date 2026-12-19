'use client';

import { DAYS_SHORT } from '@/lib/dates';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { dniMiesiaca, type KropkaWydarzenia, type MapaWydarzen } from '@/lib/kalendarz-miesiac';
import { okresDlaDnia, type OkresWolny } from '@/lib/okresy-wolne';
import { nazwaSwieta } from '@/lib/swieta';

const MAX_KROPEK = 3;

/**
 * Siatka miesiąca — wspólna dla kalendarza trenera i rodzica.
 *
 * Oba panele mają pokazywać to samo miejsce w ten sam sposób: numer dnia,
 * kropki wydarzeń w kolorach drużyn (ten sam kolor co krawędź wiersza w panelu
 * dnia i na pulpicie), czerwony numer dnia ustawowo wolnego i bursztynowe tło
 * okresu wolnego od treningów. Rodzic wcześniej dostawał inną siatkę — kratki
 * z ramkami, godzinami w środku i bez zaznaczonych ferii — więc przerwa
 * świąteczna u trenera była widoczna, a u rodzica nie.
 *
 * Komponent jest czysto prezentacyjny: dostaje mapę `data → { id, kolor }`
 * (patrz `kropkiWydarzen()` w `lib/kalendarz-miesiac.ts`), więc może go wołać
 * zarówno komponent kliencki, jak i strona serwerowa. Bez `onWybierz` rysuje
 * kratki nieinteraktywne (rodzic tylko patrzy), z nim — przyciski z `aria-pressed`
 * (trener wybiera dzień do panelu).
 */
export function SiatkaMiesiaca({
  rok,
  miesiacIdx,
  dni,
  wybrany,
  dzis,
  okresyWolne,
  onWybierz,
}: {
  rok: number;
  miesiacIdx: number;
  /** Mapa `data ISO -> kropki wydarzeń dnia` — już po filtrze drużyn z legendy. */
  dni: MapaWydarzen<KropkaWydarzenia>;
  /** Wybrany dzień (`YYYY-MM-DD`) albo `null`, gdy nic nie wybrano. */
  wybrany: string | null;
  dzis: string;
  okresyWolne: readonly OkresWolny[];
  /** Brak funkcji = siatka tylko do odczytu (kalendarz rodzica). */
  onWybierz?: (iso: string) => void;
}) {
  const komorki = dniMiesiaca(rok, miesiacIdx);

  return (
    <div>
      {/* `gap-0.5` na telefonie, a nie `gap-1`: przy 360 px karta kalendarza ma
          306 px treści, więc 6 odstępów po 4 px zjadało 24 px i każde pole dnia
          miało ~40,3 px — poniżej 44 px z Apple HIG. 2 px odstępu oddaje
          siatce 12 px, a od `sm` (tablet/desktop) wraca dawny, luźniejszy rytm. */}
      <div className="mb-0.5 grid grid-cols-7 gap-0.5 sm:mb-1 sm:gap-1">
        {DAYS_SHORT.map((dzien) => (
          <div
            key={dzien}
            className="py-0.5 text-center text-[10px] font-bold uppercase tracking-wider text-fg-muted sm:py-1"
          >
            {dzien}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {komorki.map((iso, indeks) => {
          if (!iso) return <div key={`puste-${indeks}`} aria-hidden="true" />;

          const wydarzenia = dni[iso] ?? [];
          const swieto = nazwaSwieta(iso);
          const wolne = okresDlaDnia(iso, okresyWolne);
          const jestDzis = iso === dzis;
          const jestWybrany = iso === wybrany;
          const numerDnia = Number(iso.slice(8, 10));
          const weekend = indeks % 7 >= 5;
          const nadmiar = wydarzenia.length - MAX_KROPEK;

          const klasaKomorki = [
            'relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border py-0.5 transition-colors md:min-h-[68px] md:gap-1 md:rounded-2xl md:py-1.5',
            jestWybrany
              ? 'border-green-500/60 bg-green-500/15 md:border-2 md:border-green-500/70'
              : wolne
                ? 'border-amber-500/30 bg-amber-500/10 hover:border-amber-500/50 md:border-dashed md:border-amber-500/45'
                : jestDzis
                  ? 'border-transparent hover:bg-surface-2/70 md:border-2 md:border-ok md:bg-ok/5'
                  : `border-transparent hover:bg-surface-2/70 md:border md:border-line/60 ${
                      weekend ? 'md:bg-surface-2/30' : ''
                    }`,
          ].join(' ');

          const klasaNumeru = [
            'text-[13px] md:text-sm leading-none tabular-nums',
            jestDzis
              ? 'font-bold text-ok md:inline-flex md:h-6 md:w-6 md:items-center md:justify-center md:rounded-full md:bg-ok md:font-extrabold md:text-on-ok'
              : swieto
                ? 'font-semibold text-danger'
                : jestWybrany
                  ? 'font-bold text-fg'
                  : weekend
                    ? 'text-fg-muted'
                    : 'text-fg-soft',
          ].join(' ');

          // Opis dla czytników ekranu i podpowiedź pod kursorem — w kratce nie ma
          // miejsca na nazwę przerwy ani święta, a bez tego rodzic nie wie,
          // dlaczego dzień jest bursztynowy albo czerwony.
          const opis = [
            iso,
            swieto ? `dzień wolny: ${swieto}` : null,
            wolne ? `okres wolny: ${wolne.nazwa}` : null,
            wydarzenia.length > 0 ? `${wydarzenia.length} wydarzeń` : 'brak wydarzeń',
          ]
            .filter(Boolean)
            .join(', ');

          const zawartosc = (
            <>
              {/* Zielony numer i zielona ramka wystarczą, żeby wskazać dzisiaj —
                  osobna kropka w prawym górnym rogu była zdublowanym
                  wskaźnikiem i myliła się z kropkami wydarzeń pod numerem.
                  Od `md` numer jest wypełnionym kółkiem, a pod nim dochodzi
                  podpis „Dziś” — na telefonie kratka ma 44 px i podpis
                  spychałby kropki wydarzeń poza jej dół. */}
              <span className={klasaNumeru}>{numerDnia}</span>

              {jestDzis && (
                <span className="hidden text-[9px] font-bold uppercase leading-none tracking-wider text-ok md:block">
                  Dziś
                </span>
              )}

              <span className="flex items-center justify-center gap-0.5 h-1.5" aria-hidden="true">
                {wydarzenia.slice(0, MAX_KROPEK).map((wydarzenie) => (
                  <span
                    key={wydarzenie.id}
                    className={`w-1.5 h-1.5 rounded-full ${getKolorDruzyny(wydarzenie.kolor)}`}
                  />
                ))}
                {nadmiar > 0 && <span className="text-[8px] font-bold text-fg-muted leading-none">+{nadmiar}</span>}
              </span>
            </>
          );

          if (!onWybierz) {
            return (
              <div key={iso} className={klasaKomorki} title={opis} data-dzien={iso}>
                {zawartosc}
              </div>
            );
          }

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onWybierz(iso)}
              aria-label={opis}
              aria-pressed={jestWybrany}
              title={opis}
              data-dzien={iso}
              className={klasaKomorki}
            >
              {zawartosc}
            </button>
          );
        })}
      </div>
    </div>
  );
}
