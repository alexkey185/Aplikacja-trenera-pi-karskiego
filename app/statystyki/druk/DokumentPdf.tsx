import { LogoDruzyny } from '@/components/LogoDruzyny';
import type { WpisTop3 } from '@/lib/statystyki-obliczenia';
import type { TabelaPdf } from '@/lib/statystyki-pdf';

/**
 * Klocki arkusza A4 raportu statystyk — używane tylko przez `/statystyki/druk`.
 *
 * Styl jest celowo edytorski, nie „dashboardowy”: cienkie linie zamiast
 * zaokrąglonych kafelków, płaski pasek KPI, tabele bez ciężkich ramek
 * i bez łamania nazw na trzy wiersze. Dzięki temu typowy raport (klub do
 * kilku drużyn albo drużyna do ~20 zawodników) mieści się na JEDNEJ stronie
 * A4 zamiast przelewać się na dwie.
 *
 * Kolory wyłącznie z tokenów motywu; w druku `.druk-arkusz` w `app/globals.css`
 * podmienia tokeny na jasną paletę, więc arkusz jest czytelny niezależnie od
 * wybranego motywu aplikacji.
 */

/**
 * Herb w nagłówku dokumentu. Renderuje się WYŁĄCZNIE wtedy, gdy klub ma
 * wgrane własne logo — brak herbu nie jest zastępowany tarczą z monogramem
 * ani kwadratową ikoną `t.` (ta jest znakiem aplikacji, nie klubowym).
 */
export function HerbDokumentu({
  logoUrl,
  nazwa,
}: {
  logoUrl: string | null;
  nazwa: string;
}) {
  if (!logoUrl) return null;
  return (
    <LogoDruzyny
      logoUrl={logoUrl}
      alt={`Herb ${nazwa}`}
      szerokosc={32}
      className="h-8 w-8 rounded-lg"
    />
  );
}

/** Nagłówek sekcji dokumentu — z numerem, żeby dało się go przywołać w rozmowie. */
export function TytulSekcji({ numer, tytul }: { numer: string; tytul: string }) {
  return (
    <h2 className="mb-1.5 mt-3.5 break-after-avoid text-[11px] font-bold tracking-wide text-fg">
      <span className="tabular-nums text-fg-muted">{numer}.</span> {tytul}
    </h2>
  );
}

export function TabelaDokumentu({
  tabela,
  numer,
  tytul,
}: {
  tabela: TabelaPdf;
  numer?: string;
  tytul?: string;
}) {
  return (
    <section className="break-inside-avoid">
      {tytul && numer && <TytulSekcji numer={numer} tytul={tytul} />}
      {tabela.wiersze.length === 0 ? (
        <p className="text-[10px] text-fg-muted">Brak danych w wybranym okresie.</p>
      ) : (
        /* Na telefonie arkusz A4 (210 mm) jest węższy niż tabela z kolumnami
           `whitespace-nowrap`, więc tabela przewija się we własnym kontenerze
           zamiast rozpychać całą stronę. W druku ograniczenie znika
           (`print:overflow-visible`), żeby arkusz złamał się tak jak dotąd. */
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-[10.5px]">
            {tabela.szerokosci && (
              <colgroup>
                {tabela.szerokosci.map((szerokosc, indeks) => (
                  <col key={indeks} style={{ width: szerokosc }} />
                ))}
              </colgroup>
            )}
            <thead>
              <tr className="border-b border-line-strong text-left text-[9px] uppercase tracking-wider text-fg-muted">
                {tabela.naglowki.map((naglowek, indeks) => (
                  <th
                    key={`${naglowek}-${indeks}`}
                    className={`whitespace-nowrap py-1 pr-2 font-bold last:pr-0 ${
                      tabela.kolumnyNumeryczne.includes(indeks) ? 'text-right' : ''
                    }`}
                  >
                    {naglowek}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabela.wiersze.map((wiersz, indeks) => (
                <tr key={indeks} className="break-inside-avoid border-b border-line align-top">
                  {wiersz.map((komorka, kolumna) => {
                    const numeryczna = tabela.kolumnyNumeryczne.includes(kolumna);
                    return (
                      <td
                        key={kolumna}
                        className={`py-[3px] pr-2 text-fg last:pr-0 ${
                          numeryczna
                            ? 'whitespace-nowrap text-right tabular-nums'
                            : kolumna === 0
                              ? ''
                              : 'whitespace-nowrap'
                        }`}
                      >
                        {komorka === null || komorka === undefined ? '—' : komorka}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * TOP 3 w wersji edytorskiej: cyfry `1.`, `2.`, `3.` zamiast kolorowych emoji,
 * imię i nazwisko, drużyna/rocznik oraz `X/Y · Z%`. Bez ramki i tła — to ma
 * być trzywierszowa lista w środku strony, a nie kolejna karta.
 */
export function ListaWyroznionych({
  wyroznieni,
  numer = '2',
  tytul,
  pokazDruzyna = false,
}: {
  wyroznieni: readonly WpisTop3[];
  numer?: string;
  tytul: string;
  /** W raporcie klubu dopisujemy drużynę; w raporcie jednej drużyny byłaby zbędna. */
  pokazDruzyna?: boolean;
}) {
  return (
    <section className="break-inside-avoid">
      <TytulSekcji numer={numer} tytul={tytul} />
      {wyroznieni.length === 0 ? (
        <p className="text-[10px] text-fg-muted">Brak wpisów obecności w wybranym okresie.</p>
      ) : (
        <ol className="m-0 list-none space-y-0.5 p-0">
          {wyroznieni.map((wpis) => (
            <li key={wpis.id} className="flex items-baseline gap-2 text-[10.5px]">
              <span className="w-3 shrink-0 tabular-nums text-fg-muted">{wpis.miejsce}.</span>
              <span className="min-w-0 flex-1 truncate text-fg">
                {wpis.imie} {wpis.nazwisko}
                {pokazDruzyna && wpis.druzynaNazwa ? (
                  <span className="text-fg-muted"> · {wpis.druzynaNazwa}</span>
                ) : null}
              </span>
              <span className="shrink-0 whitespace-nowrap tabular-nums text-fg-soft">
                {wpis.obecnosci}/{wpis.wpisy} · {wpis.procent}%
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * Płaski pasek KPI raportu: cztery kolumny między dwiema cienkimi liniami,
 * z lekkimi pionowymi separatorami. Zastąpił cztery duże zaokrąglone kafelki,
 * które na A4 zjadały ~20 mm wysokości, nie dodając informacji.
 */
export function PasekKpi({
  kafelki,
}: {
  kafelki: readonly { label: string; wartosc: string | number }[];
}) {
  return (
    <section className="mb-1 mt-3 grid grid-cols-4 border-y border-line">
      {kafelki.map((kafelek, indeks) => (
        <div
          key={kafelek.label}
          className={`py-2 ${indeks === 0 ? 'pr-3' : 'border-l border-line px-3'}`}
        >
          <div className="text-[9px] font-bold uppercase tracking-wider text-fg-muted">
            {kafelek.label}
          </div>
          <div className="mt-0.5 whitespace-nowrap text-[17px] font-bold leading-none tabular-nums text-fg">
            {kafelek.wartosc}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Podpisy i dyskretna stopka dokumentu — zawsze razem na końcu strony. */
export function Podpisy({
  podpisy,
  stopka,
}: {
  podpisy: readonly [string, string];
  stopka: string;
}) {
  return (
    <footer className="mt-8 break-inside-avoid">
      <div className="grid grid-cols-2 gap-10 text-[9px] text-fg-muted">
        <div className="border-t border-line-strong pt-1.5">{podpisy[0]}</div>
        <div className="border-t border-line-strong pt-1.5">{podpisy[1]}</div>
      </div>
      <p className="mt-3 text-center text-[8.5px] tracking-wide text-fg-faint">{stopka}</p>
    </footer>
  );
}
