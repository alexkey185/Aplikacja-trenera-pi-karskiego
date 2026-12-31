'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import type { WierszDruzyny } from '@/lib/statystyki-obliczenia';
import type { FiltrTypu } from '@/lib/statystyki-filtr';
import { linkStatystyk, type WyborOkresu } from '@/lib/statystyki-okres';

/**
 * Tabela „Ranking drużyn i praca trenerów” (widok klubu): drużyna, trener,
 * liczebność kadry, zajęcia, kompletność list (uzupełnione / odbyte) oraz
 * średnia frekwencja. Kliknięcie wiersza przełącza zakres na dany rocznik
 * i pokazuje pełny ranking jego zawodników.
 */
export function TabelaDruzyn({
  wiersze,
  wybor,
  filtrTypu,
  wybranaDruzynaId,
}: {
  wiersze: readonly WierszDruzyny[];
  wybor: WyborOkresu;
  filtrTypu: FiltrTypu;
  wybranaDruzynaId: string | null;
}) {
  const router = useRouter();

  if (wiersze.length === 0) {
    return (
      <section className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md md:p-6">
        <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
          Ranking drużyn i praca trenerów
        </h3>
        <p className="mt-3 text-sm text-fg-muted">Brak zarządzanych drużyn w tym zakresie.</p>
      </section>
    );
  }

  return (
    <section
      className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md md:p-6"
      data-testid="statystyki-tabela-druzyn"
    >
      <div className="mb-1 flex items-center gap-2">
        <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
          Ranking drużyn i praca trenerów
        </h3>
      </div>
      <p className="mb-4 text-xs text-fg-muted">
        Kliknij wiersz, żeby zobaczyć pełny ranking zawodników rocznika.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-fg-muted">
              <th className="whitespace-nowrap py-2 pr-3 font-bold">Drużyna</th>
              <th className="whitespace-nowrap py-2 pr-3 font-bold">Trener</th>
              <th className="whitespace-nowrap py-2 pr-3 text-right font-bold">Kadra</th>
              <th className="whitespace-nowrap py-2 pr-3 text-right font-bold">Zajęcia</th>
              <th className="whitespace-nowrap py-2 pr-3 text-right font-bold">Listy</th>
              <th className="whitespace-nowrap py-2 text-right font-bold">Frekwencja</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {wiersze.map((wiersz) => {
              const href = linkStatystyk(wybor, { typ: filtrTypu, druzyna: wiersz.id });
              const aktywny = wybranaDruzynaId === wiersz.id;
              return (
                <tr
                  key={wiersz.id}
                  onClick={() => router.push(href)}
                  className={`cursor-pointer align-middle transition-colors hover:bg-overlay-1 ${
                    aktywny ? 'bg-ok/10' : ''
                  }`}
                >
                  <td className="py-2 pr-3">
                    <Link
                      href={href}
                      className="inline-flex min-h-11 items-center font-semibold text-fg hover:text-ok"
                    >
                      {wiersz.nazwa}
                    </Link>
                  </td>
                  <td className="px-0 py-2 pr-3 text-fg-soft">
                    <span className="block max-w-[220px] truncate">{wiersz.trener ?? '—'}</span>
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-fg-soft">
                    {wiersz.liczebnosc}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-fg-soft">
                    {wiersz.zajecia}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-fg-soft">
                    {wiersz.listyUzupelnione}/{wiersz.zajecia}
                  </td>
                  <td className="py-2 text-right font-bold tabular-nums text-fg">
                    {wiersz.procent === null ? '—' : `${wiersz.procent}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-fg-muted md:hidden">Tabelę można przewijać w poziomie.</p>
    </section>
  );
}
