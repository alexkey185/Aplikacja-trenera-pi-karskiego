import Link from 'next/link';
import { CalendarX2, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { formatDzienGodzinaPL } from '@/lib/dates';
import { NAZWA_TYPU_WYDARZENIA } from '@/lib/etykiety-wydarzen';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import { etykietaMiesiaca, przesunMiesiac, type PrzegladKlubu as DanePrzegladu } from '@/lib/klub';

function formaDruzyn(liczba: number): string {
  if (liczba === 1) return 'drużyna';
  const ostatnia = liczba % 10;
  const dwie = liczba % 100;
  const kilka = ostatnia >= 2 && ostatnia <= 4 && !(dwie >= 12 && dwie <= 14);
  return kilka ? 'drużyny' : 'drużyn';
}

function procentTekst(wartosc: number | null): string {
  return wartosc === null ? '—' : `${wartosc}%`;
}

function PasekFrekwencji({ procent }: { procent: number | null }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 min-w-[72px] flex-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-ok-solid"
          style={{ width: `${Math.max(0, Math.min(100, procent ?? 0))}%` }}
        />
      </div>
      <span className="w-10 text-right text-xs font-semibold tabular-nums text-fg">
        {procentTekst(procent)}
      </span>
    </div>
  );
}

function KartaKpi({
  etykieta,
  wartosc,
  opis,
}: {
  etykieta: string;
  wartosc: string;
  opis: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface-1/80 p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">{etykieta}</p>
      <p className="mt-1 text-2xl font-bold leading-tight tabular-nums text-fg">{wartosc}</p>
      <p className="mt-1 text-xs text-fg-muted">{opis}</p>
    </div>
  );
}

/**
 * Zakładka „Przegląd klubu” — KPI wszystkich zarządzanych drużyn za wybrany
 * miesiąc, tabela porównawcza roczników (na telefonie karty) i lista odbytych
 * zajęć bez odhaczonej obecności z bezpośrednim linkiem „Uzupełnij”.
 */
export function PrzegladKlubu({
  przeglad,
  miesiac,
}: {
  przeglad: DanePrzegladu;
  miesiac: string;
}) {
  const { kpi, druzyny, braki } = przeglad;
  const poprzedni = przesunMiesiac(miesiac, -1);
  const nastepny = przesunMiesiac(miesiac, 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/klub?tab=przeglad&miesiac=${poprzedni}`}
          aria-label="Poprzedni miesiąc"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-overlay-2 hover:text-fg"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <form method="get" action="/klub" className="flex items-center gap-2">
          <input type="hidden" name="tab" value="przeglad" />
          <input
            type="month"
            name="miesiac"
            defaultValue={miesiac}
            aria-label="Miesiąc przeglądu"
            className="min-h-11 rounded-xl border border-line bg-overlay-1 px-3 text-sm text-fg"
          />
          <button
            type="submit"
            className="min-h-11 rounded-xl border border-line bg-overlay-1 px-4 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2"
          >
            Pokaż
          </button>
        </form>
        <Link
          href={`/klub?tab=przeglad&miesiac=${nastepny}`}
          aria-label="Następny miesiąc"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-muted transition-colors hover:bg-overlay-2 hover:text-fg"
        >
          <ChevronRight className="h-5 w-5" />
        </Link>
        <span className="text-sm font-semibold text-fg-muted">{etykietaMiesiaca(miesiac)}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartaKpi
          etykieta="Kadra klubu"
          wartosc={String(kpi.liczbaZawodnikow)}
          opis={`${kpi.liczbaDruzyn} ${formaDruzyn(kpi.liczbaDruzyn)}`}
        />
        <KartaKpi
          etykieta="Frekwencja klubu"
          wartosc={procentTekst(kpi.frekwencjaProcent)}
          opis={
            kpi.wpisyObecnosci === 0
              ? 'Brak wpisów obecności'
              : `${kpi.obecni} z ${kpi.wpisyObecnosci} wpisów`
          }
        />
        <KartaKpi
          etykieta="Braki obecności"
          wartosc={String(kpi.brakiObecnosci)}
          opis={
            kpi.brakiObecnosci === 0
              ? 'Wszystkie listy uzupełnione'
              : 'Odbytych zajęć bez listy'
          }
        />
        <KartaKpi
          etykieta="Konta rodziców"
          wartosc={procentTekst(kpi.pokrycieRodzicowProcent)}
          opis={`${kpi.zawodnicyZKontem} z ${kpi.liczbaZawodnikow} zawodników`}
        />
      </div>

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Users className="h-4 w-4 text-fg-muted" aria-hidden />
          <h2 className="text-sm font-bold text-fg">Porównanie roczników</h2>
        </div>

        {druzyny.length === 0 ? (
          <p className="text-sm text-fg-muted">Brak zarządzanych drużyn.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-fg-muted">
                    <th className="pb-2 pr-3 font-bold">Drużyna</th>
                    <th className="pb-2 pr-3 text-right font-bold">Zawodnicy</th>
                    <th className="pb-2 pr-3 font-bold">Frekwencja</th>
                    <th className="pb-2 pr-3 text-right font-bold">Braki</th>
                    <th className="pb-2 text-right font-bold">Konta rodziców</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {druzyny.map((druzyna) => (
                    <tr key={druzyna.id}>
                      <td className="py-2.5 pr-3">
                        <span className="flex items-center gap-2 font-semibold text-fg">
                          <span
                            aria-hidden
                            className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)}`}
                          />
                          {druzyna.nazwa}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-fg">
                        {druzyna.liczbaZawodnikow}
                      </td>
                      <td className="w-[220px] py-2.5 pr-3">
                        <PasekFrekwencji procent={druzyna.frekwencjaProcent} />
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right tabular-nums ${
                          druzyna.brakiObecnosci > 0
                            ? 'font-semibold text-danger-strong'
                            : 'text-fg-muted'
                        }`}
                      >
                        {druzyna.brakiObecnosci}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-fg">
                        {procentTekst(druzyna.pokrycieRodzicowProcent)}
                        <span className="ml-1 text-xs text-fg-muted">
                          ({druzyna.zawodnicyZKontem}/{druzyna.liczbaZawodnikow})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="space-y-2 md:hidden">
              {druzyny.map((druzyna) => (
                <li key={druzyna.id} className="rounded-xl border border-line bg-overlay-1 p-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-fg">
                    <span
                      aria-hidden
                      className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)}`}
                    />
                    {druzyna.nazwa}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-fg-muted">
                        Zawodnicy
                      </span>
                      <span className="font-semibold tabular-nums text-fg">
                        {druzyna.liczbaZawodnikow}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-fg-muted">
                        Braki
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          druzyna.brakiObecnosci > 0 ? 'text-danger-strong' : 'text-fg'
                        }`}
                      >
                        {druzyna.brakiObecnosci}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="mb-1 block text-[10px] uppercase tracking-wider text-fg-muted">
                        Frekwencja
                      </span>
                      <PasekFrekwencji procent={druzyna.frekwencjaProcent} />
                    </div>
                    <div className="col-span-2">
                      <span className="block text-[10px] uppercase tracking-wider text-fg-muted">
                        Konta rodziców
                      </span>
                      <span className="font-semibold tabular-nums text-fg">
                        {procentTekst(druzyna.pokrycieRodzicowProcent)}
                        <span className="ml-1 font-normal text-fg-muted">
                          ({druzyna.zawodnicyZKontem}/{druzyna.liczbaZawodnikow})
                        </span>
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <CalendarX2 className="h-4 w-4 flex-shrink-0 text-fg-muted" aria-hidden />
            <h2 className="truncate text-sm font-bold text-fg">
              Treningi bez odhaczonej obecności
            </h2>
          </div>
          <span className="flex-shrink-0 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-xs font-semibold tabular-nums text-fg-muted">
            {braki.length}
          </span>
        </div>
        <p className="mb-3 text-xs text-fg-muted">
          Odbyły się w {etykietaMiesiaca(miesiac).toLowerCase()} i nie mają ani jednego wpisu
          obecności.
        </p>

        {braki.length === 0 ? (
          <p className="text-sm text-fg-muted">
            Wszystkie odbyte zajęcia w tym miesiącu mają uzupełnioną listę obecności.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {braki.map((brak) => (
              <li key={brak.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                    <span
                      aria-hidden
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${getKolorDruzyny(brak.druzynaKolor)}`}
                    />
                    <span className="truncate">{brak.druzynaNazwa}</span>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-fg-muted">
                    {formatDzienGodzinaPL(brak.data, brak.godzina)} ·{' '}
                    {NAZWA_TYPU_WYDARZENIA[brak.typ] ?? 'Wydarzenie'}
                  </p>
                </div>
                <Link
                  href={linkObecnosci(brak.id)}
                  className="inline-flex min-h-10 flex-shrink-0 items-center rounded-xl border border-ok/40 bg-ok/15 px-3 text-xs font-bold text-ok transition-colors hover:bg-ok/25"
                >
                  Uzupełnij
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
