import { Check, Clock, X } from 'lucide-react';
import { etykietaLicznika } from '@/lib/deklaracje';

/**
 * Nagłówek ekranu „Obecność” (`/kalendarz/[id]/obecnosc`): pigułka ✓ n │ ✗ n,
 * osobny szary chip 🕐 n (ilu zawodników nie ma jeszcze wpisu), procent
 * frekwencji z podpisem i pasek pokazujący proporcję obecni/nieobecni.
 *
 * Wcześniej stało tu „2 / 7” — mianownik był niejasny (7 to liczba WPISANYCH,
 * a nie kadra), obok zaś 10-px linijka „obecnych · 5 nieob. · 8 do sprawdzenia”,
 * a zielona strzałka „w górę” sugerowała wzrost przy 29% frekwencji.
 * Teraz liczby mają ikony tej samej formy, co pigułka na pulpicie
 * (`dashboard/PigulkaFrekwencji`), a słowa nie są skracane.
 *
 * Cyfry bez kontekstu nic nie mówią czytnikowi ekranu, więc pigułka, chip
 * i procent dostają `role="img"` z pełnym zdaniem w `aria-label`.
 */
export function PasekFrekwencji({
  obecny,
  nieobecny,
  total,
}: {
  /** Ilu zawodników ma wpis „obecny”. */
  obecny: number;
  /** Ilu zawodników ma wpis „nieobecny”. */
  nieobecny: number;
  /** Cała kadra wydarzenia (wpisani + bez wpisu). */
  total: number;
}) {
  const recordedCount = obecny + nieobecny;
  const pendingCount = Math.max(total - recordedCount, 0);
  const procent = recordedCount > 0 ? Math.round((obecny / recordedCount) * 100) : null;

  const opisPigulki = [
    obecny > 0 ? etykietaLicznika('obecny', obecny) : null,
    nieobecny > 0 ? etykietaLicznika('nieobecny', nieobecny) : null,
  ]
    .filter(Boolean)
    .join(', ');
  const opisProcentu =
    procent === null
      ? 'frekwencja nieznana — brak wpisów'
      : `frekwencja ${procent}% z ${recordedCount} sprawdzonych`;

  return (
    <>
      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Frekwencja: zielona fajka + liczba obecnych, czerwony krzyżyk + nieobecni */}
        {recordedCount > 0 && (
          <span
            role="img"
            aria-label={opisPigulki}
            className="inline-flex items-center overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[13px] font-extrabold leading-none tabular-nums"
          >
            {obecny > 0 && (
              <span className="inline-flex items-center gap-1 bg-green-500/10 px-2 py-1 text-ok-strong">
                <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.5} />
                {obecny}
              </span>
            )}
            {obecny > 0 && nieobecny > 0 && (
              <span aria-hidden="true" className="h-3.5 w-px self-center bg-line" />
            )}
            {nieobecny > 0 && (
              <span className="inline-flex items-center gap-1 bg-red-500/10 px-2 py-1 text-danger-soft">
                <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.5} />
                {nieobecny}
              </span>
            )}
          </span>
        )}

        {/* Szary chip: ilu zawodników nie ma jeszcze żadnego wpisu */}
        {pendingCount > 0 && (
          <span
            role="img"
            aria-label={`${pendingCount} bez wpisu`}
            title={`${pendingCount} bez wpisu obecności`}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line bg-overlay-2 px-2 py-1 text-[13px] font-extrabold leading-none tabular-nums text-fg-muted"
          >
            <Clock aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />
            {pendingCount}
          </span>
        )}

        <span role="img" aria-label={opisProcentu} className="ml-auto text-right leading-none">
          <span className="block text-[15px] font-black tabular-nums text-fg">
            {procent === null ? '—' : `${procent}%`}
          </span>
          <span className="mt-1 block text-[9.5px] font-bold uppercase tracking-[0.1em] text-fg-muted">
            frekwencja
          </span>
        </span>
      </div>

      {/* Pasek: zielony = obecni, czerwony = nieobecni (proporcje wśród wpisanych) */}
      <div aria-hidden="true" className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-overlay-2">
        {obecny > 0 && (
          <span
            className="h-full bg-gradient-to-r from-green-500 to-green-400"
            style={{ width: `${(obecny / recordedCount) * 100}%` }}
          />
        )}
        {nieobecny > 0 && (
          <span
            className="h-full bg-gradient-to-r from-red-500 to-red-400"
            style={{ width: `${(nieobecny / recordedCount) * 100}%` }}
          />
        )}
      </div>

      <div className="mt-1.5 flex justify-between gap-2 text-[11px] text-fg-muted">
        <span>
          {recordedCount === 0 ? (
            'brak wpisów'
          ) : (
            <>
              wpisano <span className="font-bold text-fg">{recordedCount}</span> z {total}
            </>
          )}
        </span>
        <span>{pendingCount === 0 ? 'wszyscy sprawdzeni' : `${pendingCount} bez wpisu`}</span>
      </div>
    </>
  );
}
