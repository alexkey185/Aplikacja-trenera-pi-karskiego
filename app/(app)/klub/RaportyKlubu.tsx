'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import {
  OKRESY_RAPORTU,
  RODZAJE_RAPORTU,
  type OkresRaportu,
  type RodzajRaportu,
} from '@/lib/klub';

type WynikRaportu = {
  rodzaj: RodzajRaportu;
  etykietaOkresu: string;
  naglowki: string[];
  wiersze: (string | number | null)[][];
};

/**
 * Zakładka „Raporty PDF / CSV”.
 *
 * Filtry trzymają się w stanie komponentu, a podgląd tabeli dociąga się
 * z `/api/klub/raport?format=json` po każdej zmianie (z `AbortController`
 * i krótkim debounce, żeby szybkie klikanie w selektory nie zalewało API).
 * Eksport CSV i wydruk A4 to zwykłe linki do tego samego API / czystego
 * widoku wydruku — liczby w podglądzie, pliku i PDF pochodzą z jednej funkcji
 * po stronie serwera, więc nie mogą się rozjechać.
 */
export function RaportyKlubu({
  druzyny,
  dzis,
  poczatkowe,
}: {
  druzyny: { id: string; nazwa: string }[];
  dzis: string;
  poczatkowe: {
    druzynaId: string;
    okres: OkresRaportu;
    miesiac: string;
    rodzaj: RodzajRaportu;
  };
}) {
  const [druzynaId, setDruzynaId] = useState(poczatkowe.druzynaId);
  const [okres, setOkres] = useState<OkresRaportu>(poczatkowe.okres);
  const [miesiac, setMiesiac] = useState(poczatkowe.miesiac);
  const [rodzaj, setRodzaj] = useState<RodzajRaportu>(poczatkowe.rodzaj);

  const [wynik, setWynik] = useState<WynikRaportu | null>(null);
  const [ladowanie, setLadowanie] = useState(true);
  const [blad, setBlad] = useState<string | null>(null);

  const parametry = useMemo(() => {
    const params = new URLSearchParams();
    params.set('druzyna', druzynaId);
    params.set('okres', okres);
    params.set('miesiac', miesiac);
    params.set('rodzaj', rodzaj);
    return params;
  }, [druzynaId, okres, miesiac, rodzaj]);

  useEffect(() => {
    const kontroler = new AbortController();
    const timer = window.setTimeout(async () => {
      setLadowanie(true);
      setBlad(null);
      try {
        const params = new URLSearchParams(parametry);
        params.set('format', 'json');
        const odpowiedz = await fetch(`/api/klub/raport?${params.toString()}`, {
          signal: kontroler.signal,
          cache: 'no-store',
        });
        if (!odpowiedz.ok) {
          const dane = (await odpowiedz.json().catch(() => null)) as { error?: string } | null;
          throw new Error(dane?.error ?? 'Nie udało się pobrać raportu.');
        }
        const dane = (await odpowiedz.json()) as WynikRaportu;
        setWynik(dane);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setBlad(err instanceof Error ? err.message : 'Nie udało się pobrać raportu.');
      } finally {
        setLadowanie(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      kontroler.abort();
    };
  }, [parametry]);

  const csvUrl = useMemo(() => {
    const params = new URLSearchParams(parametry);
    params.set('format', 'csv');
    return `/api/klub/raport?${params.toString()}`;
  }, [parametry]);

  const drukUrl = useMemo(() => `/klub/raport-druk?${parametry.toString()}`, [parametry]);

  const pole =
    'mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-1 px-3 text-sm text-fg';

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              Zakres drużyn
            </span>
            <select
              value={druzynaId}
              onChange={(e) => setDruzynaId(e.target.value)}
              className={pole}
            >
              <option value="wszystkie">Wszystkie zarządzane</option>
              {druzyny.map((druzyna) => (
                <option key={druzyna.id} value={druzyna.id}>
                  {druzyna.nazwa}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              Okres
            </span>
            <select
              value={okres}
              onChange={(e) => setOkres(e.target.value as OkresRaportu)}
              className={pole}
            >
              {OKRESY_RAPORTU.map((opcja) => (
                <option key={opcja.id} value={opcja.id}>
                  {opcja.label}
                </option>
              ))}
            </select>
          </label>

          {okres === 'miesiac' ? (
            <label className="block">
              <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                Miesiąc
              </span>
              <input
                type="month"
                value={miesiac}
                max={dzis.slice(0, 7)}
                onChange={(e) => setMiesiac(e.target.value || dzis.slice(0, 7))}
                className={pole}
              />
            </label>
          ) : (
            <div className="hidden sm:block" aria-hidden />
          )}

          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              Rodzaj raportu
            </span>
            <select
              value={rodzaj}
              onChange={(e) => setRodzaj(e.target.value as RodzajRaportu)}
              className={pole}
            >
              {RODZAJE_RAPORTU.map((opcja) => (
                <option key={opcja.id} value={opcja.id}>
                  {opcja.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {/* Eksport CSV tylko od `md`: na telefonie zostaje podgląd/wydruk
              PDF (A4), a plik CSV i tak otwiera się w arkuszu kalkulacyjnym. */}
          <a
            href={csvUrl}
            download
            className="hidden min-h-11 touch-manipulation items-center gap-2 rounded-xl border border-line bg-overlay-1 px-4 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2 md:inline-flex"
          >
            <Download className="h-4 w-4" aria-hidden />
            Eksport CSV
          </a>
          <a
            href={drukUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
          >
            <Printer className="h-4 w-4" aria-hidden />
            Drukuj / Zapisz PDF (A4)
          </a>
          <span className="ml-auto text-xs text-fg-muted">
            {wynik?.etykietaOkresu ?? 'Ładowanie…'}
          </span>
          <p className="w-full text-[11px] text-fg-muted md:hidden">
            Eksport CSV jest dostępny na komputerze — na telefonie zapisz raport jako PDF.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-fg-muted" aria-hidden />
          <h2 className="text-sm font-bold text-fg">Podgląd raportu</h2>
          {ladowanie && (
            <span className="text-xs font-medium text-fg-muted" role="status">
              Aktualizowanie…
            </span>
          )}
        </div>

        {blad ? (
          <p role="alert" className="text-sm font-semibold text-danger-strong">
            {blad}
          </p>
        ) : !wynik ? (
          <p className="text-sm text-fg-muted">Ładowanie podglądu…</p>
        ) : wynik.wiersze.length === 0 ? (
          <p className="text-sm text-fg-muted">Brak danych w wybranym okresie.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-fg-muted">
                  {wynik.naglowki.map((naglowek) => (
                    <th
                      key={naglowek}
                      className="whitespace-nowrap pb-2 pr-3 font-bold last:pr-0"
                    >
                      {naglowek}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {wynik.wiersze.map((wiersz, indeks) => (
                  <tr key={indeks}>
                    {wiersz.map((komorka, kolumna) => (
                      <td
                        key={kolumna}
                        className={`py-2 pr-3 text-fg last:pr-0 ${
                          typeof komorka === 'number' ? 'text-right tabular-nums' : ''
                        }`}
                      >
                        {komorka === null || komorka === undefined ? '—' : komorka}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-fg-muted md:hidden">
          Tabelę można przewijać w poziomie.
        </p>
      </section>
    </div>
  );
}
