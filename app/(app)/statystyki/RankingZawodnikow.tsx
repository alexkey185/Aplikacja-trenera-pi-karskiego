'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search } from 'lucide-react';

import { inicjalyZawodnika } from '@/lib/inicjaly';
import { odmien } from '@/lib/odmiana';
import type { WierszRankingu } from '@/lib/statystyki-obliczenia';

/**
 * Pełny ranking zawodników: wyszukiwarka, filtr „< 70%”, rozbicie na 3 miesiące
 * kwartału (kolumny na desktopie, rozwijane szczegóły na telefonie) i przejście
 * do karty zawodnika. Wyszukiwarka ma `text-base` na telefonie (Safari na iOS
 * nie przybliża wtedy strony przy fokusie) i cel dotyku 44 px.
 */
export function RankingZawodnikow({
  ranking,
  miesiaceKwartalu,
  tytul = 'Ranking zawodników',
  podtytul,
  pokazDruzyna = false,
  tylkoPonizej70 = false,
  onPrzelaczPonizej70,
}: {
  ranking: readonly WierszRankingu[];
  miesiaceKwartalu: readonly { iso: string; nazwa: string }[] | null;
  tytul?: string;
  podtytul?: string;
  pokazDruzyna?: boolean;
  tylkoPonizej70?: boolean;
  onPrzelaczPonizej70?: () => void;
}) {
  const [fraza, setFraza] = useState('');
  const [ponizej70Wewnatrz, setPonizej70Wewnatrz] = useState(false);
  const [rozwiniete, setRozwiniete] = useState<ReadonlySet<number>>(new Set());

  const ponizej70 = onPrzelaczPonizej70 ? tylkoPonizej70 : ponizej70Wewnatrz;
  const przelaczPonizej70 = () => {
    if (onPrzelaczPonizej70) onPrzelaczPonizej70();
    else setPonizej70Wewnatrz((poprzednie) => !poprzednie);
  };

  const przefiltrowany = useMemo(() => {
    const frazaNiska = fraza.trim().toLowerCase();
    return ranking.filter((r) => {
      if (ponizej70 && r.procent >= 70) return false;
      if (!frazaNiska) return true;
      return `${r.imie} ${r.nazwisko}`.toLowerCase().includes(frazaNiska);
    });
  }, [ranking, fraza, ponizej70]);

  const przelaczSzczegoly = (id: number) => {
    setRozwiniete((poprzednie) => {
      const nastepne = new Set(poprzednie);
      if (nastepne.has(id)) nastepne.delete(id);
      else nastepne.add(id);
      return nastepne;
    });
  };

  return (
    <section
      id="ranking-zawodnikow"
      className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md md:p-6"
    >
      <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
        {tytul}
      </h3>
      <p className="mb-4 mt-1 text-xs text-fg-muted">
        {podtytul ? `${podtytul} · ` : ''}
        {odmien(ranking.length, 'zawodnik', 'zawodników', 'zawodników')}
      </p>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Szukaj zawodnika</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            aria-hidden
          />
          <input
            type="search"
            value={fraza}
            onChange={(e) => setFraza(e.target.value)}
            placeholder="Szukaj zawodnika…"
            aria-label="Szukaj zawodnika w rankingu"
            data-testid="statystyki-szukaj"
            className="min-h-11 w-full rounded-xl border border-line bg-surface-1 pl-9 pr-3 text-base text-fg placeholder:text-fg-faint md:text-sm"
          />
        </label>
        <button
          type="button"
          onClick={przelaczPonizej70}
          aria-pressed={ponizej70}
          data-testid="statystyki-ponizej70"
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors ${
            ponizej70
              ? 'border-danger/60 bg-danger/15 text-danger'
              : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
          }`}
        >
          Poniżej 70%
        </button>
      </div>

      {ranking.length === 0 ? (
        <div className="py-8 text-center text-sm text-fg-faint">Brak danych w tym okresie</div>
      ) : przefiltrowany.length === 0 ? (
        <div className="py-8 text-center text-sm text-fg-faint">
          Brak zawodników spełniających kryteria
        </div>
      ) : (
        <ul className="space-y-1.5">
          {przefiltrowany.map((r) => (
            <WierszRankinguPozycja
              key={r.id}
              wiersz={r}
              miesiaceKwartalu={miesiaceKwartalu}
              pokazDruzyna={pokazDruzyna}
              otwarte={rozwiniete.has(r.id)}
              onPrzelaczSzczegoly={() => przelaczSzczegoly(r.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function WierszRankinguPozycja({
  wiersz: r,
  miesiaceKwartalu,
  pokazDruzyna,
  otwarte,
  onPrzelaczSzczegoly,
}: {
  wiersz: WierszRankingu;
  miesiaceKwartalu: readonly { iso: string; nazwa: string }[] | null;
  pokazDruzyna: boolean;
  otwarte: boolean;
  onPrzelaczSzczegoly: () => void;
}) {
  const kolor = r.procent >= 80 ? 'text-ok' : r.procent >= 60 ? 'text-warn' : 'text-danger';
  const maMiesiace = Boolean(miesiaceKwartalu && miesiaceKwartalu.length > 0);

  return (
    <li className="rounded-xl px-2.5 py-2 transition-colors hover:bg-overlay-1">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-line bg-overlay-1">
          <span className="text-[10px] font-bold text-fg-soft">
            {inicjalyZawodnika(r.imie, r.nazwisko)}
          </span>
        </div>
        <Link
          href={`/zawodnicy/${r.id}`}
          className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
        >
          <span className="truncate text-sm font-semibold text-fg">
            {r.imie} {r.nazwisko}
          </span>
          <span className="truncate text-[11px] text-fg-muted">
            {r.obecnosci} z {r.wpisy} wpisów
            {r.brakuje > 0 && (
              <span className="font-semibold text-warn"> · brak {r.brakuje}</span>
            )}
            {pokazDruzyna && r.druzynaNazwa ? ` · ${r.druzynaNazwa}` : ''}
          </span>
        </Link>

        {maMiesiace && miesiaceKwartalu && (
          <div className="hidden flex-shrink-0 items-center gap-1.5 md:flex">
            {miesiaceKwartalu.map((miesiac, indeks) => {
              const wartosc = r.miesiace?.[indeks] ?? null;
              return (
                <div
                  key={miesiac.iso}
                  className="w-12 rounded-lg border border-line bg-overlay-1 px-1 py-0.5 text-center"
                  title={`${miesiac.nazwa}: ${wartosc === null ? 'brak wpisów' : `${wartosc}%`}`}
                >
                  <div className="text-[9px] font-semibold text-fg-faint">
                    {miesiac.nazwa.slice(0, 3)}
                  </div>
                  <div className="text-[11px] font-bold tabular-nums text-fg-soft">
                    {wartosc === null ? '—' : `${wartosc}%`}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex-shrink-0 text-right">
          <div className={`text-sm font-black leading-none tabular-nums ${kolor}`}>
            {r.procent}%
          </div>
          <div className="mt-0.5 text-[10px] tabular-nums text-fg-faint">
            {r.obecnosci}/{r.wpisy}
          </div>
        </div>
      </div>

      {maMiesiace && miesiaceKwartalu && (
        <div className="mt-1 md:hidden">
          <button
            type="button"
            onClick={onPrzelaczSzczegoly}
            aria-expanded={otwarte}
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-fg-muted"
          >
            Szczegóły miesięcy
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${otwarte ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
          {otwarte && (
            <div className="grid grid-cols-3 gap-1.5 pb-1">
              {miesiaceKwartalu.map((miesiac, indeks) => {
                const wartosc = r.miesiace?.[indeks] ?? null;
                return (
                  <div
                    key={miesiac.iso}
                    className="rounded-lg border border-line bg-overlay-1 px-2 py-1 text-center"
                  >
                    <div className="text-[10px] font-semibold text-fg-faint">
                      {miesiac.nazwa}
                    </div>
                    <div className="text-xs font-bold tabular-nums text-fg-soft">
                      {wartosc === null ? '—' : `${wartosc}%`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
