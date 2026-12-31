import type { WpisTop3 } from '@/lib/statystyki-obliczenia';
import type { TabelaPdf } from '@/lib/statystyki-pdf';

/**
 * Klocki arkusza A4 raportu statystyk — używane tylko przez `/statystyki/druk`.
 * Kolory wyłącznie z tokenów motywu; w druku `.druk-arkusz` w `app/globals.css`
 * podmienia tokeny na jasną paletę, więc arkusz jest czytelny niezależnie od
 * wybranego motywu aplikacji.
 */

export function TabelaDokumentu({
  tabela,
  tytul,
}: {
  tabela: TabelaPdf;
  tytul?: string;
}) {
  return (
    <section className="mt-5">
      {tytul && (
        <h2 className="mb-2 text-sm font-bold text-fg">{tytul}</h2>
      )}
      {tabela.wiersze.length === 0 ? (
        <p className="text-xs text-fg-muted">Brak danych w wybranym okresie.</p>
      ) : (
        <table className="w-full border-collapse text-[11px] sm:text-xs">
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-fg-muted">
              {tabela.naglowki.map((naglowek, indeks) => (
                <th
                  key={`${naglowek}-${indeks}`}
                  className={`whitespace-nowrap py-1.5 pr-2 font-bold last:pr-0 ${
                    tabela.kolumnyNumeryczne.includes(indeks) ? 'text-right' : ''
                  }`}
                >
                  {naglowek}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {tabela.wiersze.map((wiersz, indeks) => (
              <tr key={indeks} className="align-top">
                {wiersz.map((komorka, kolumna) => (
                  <td
                    key={kolumna}
                    className={`py-1.5 pr-2 text-fg last:pr-0 ${
                      tabela.kolumnyNumeryczne.includes(kolumna)
                        ? 'text-right tabular-nums'
                        : ''
                    }`}
                  >
                    {komorka === null || komorka === undefined ? '—' : komorka}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function ListaWyroznionych({
  wyroznieni,
  tytul,
}: {
  wyroznieni: readonly WpisTop3[];
  tytul: string;
}) {
  return (
    <section className="mt-5 rounded-xl border border-line bg-surface-2/60 p-3">
      <h2 className="mb-2 text-sm font-bold text-fg">{tytul}</h2>
      {wyroznieni.length === 0 ? (
        <p className="text-xs text-fg-muted">Brak wpisów obecności w wybranym okresie.</p>
      ) : (
        <ol className="space-y-1">
          {wyroznieni.map((wpis) => (
            <li key={wpis.id} className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-fg">
                <span aria-hidden="true">{wpis.medal}</span> {wpis.miejsce}. miejsce —{' '}
                <strong>
                  {wpis.imie} {wpis.nazwisko}
                </strong>
                {wpis.druzynaNazwa ? ` (${wpis.druzynaNazwa})` : ''}
              </span>
              <span className="flex-shrink-0 font-bold tabular-nums text-ok">
                {wpis.procent}% ({wpis.obecnosci}/{wpis.wpisy}
                )
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function KafelkiPodsumowania({
  kafelki,
}: {
  kafelki: readonly { label: string; wartosc: string | number }[];
}) {
  const kolumny =
    kafelki.length >= 4 ? 'grid-cols-4' : kafelki.length === 3 ? 'grid-cols-3' : 'grid-cols-2';
  return (
    <section className={`mt-5 grid ${kolumny} gap-2`}>
      {kafelki.map((kafelek) => (
        <div key={kafelek.label} className="rounded-xl border border-line bg-surface-2/60 p-2.5">
          <div className="text-[9px] font-bold uppercase tracking-wider text-fg-muted">
            {kafelek.label}
          </div>
          <div className="mt-0.5 text-lg font-black leading-none tabular-nums text-fg">
            {kafelek.wartosc}
          </div>
        </div>
      ))}
    </section>
  );
}

export function Podpisy({ podpisy }: { podpisy: readonly [string, string] }) {
  return (
    <div className="mt-10 grid grid-cols-2 gap-8 text-xs text-fg-muted">
      <div className="border-t border-line pt-2">{podpisy[0]}</div>
      <div className="border-t border-line pt-2">{podpisy[1]}</div>
    </div>
  );
}
