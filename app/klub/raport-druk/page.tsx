import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { LogoDruzyny } from '@/components/LogoDruzyny';
import { getDzisISO, formatDisplay } from '@/lib/dates';
import { getKontekstKlubu, pobierzRaportKlubu } from '@/lib/klub-serwer';
import { normalizujOkresRaportu, normalizujRodzajRaportu } from '@/lib/klub';
import { DrukujPrzycisk } from './DrukujPrzycisk';

const FORMAT_GENEROWANIA = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'Europe/Warsaw',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * Czysty widok wydruku raportu klubu (A4, pionowo) — poza layoutem `(app)`,
 * bez sidebara i dolnej nawigacji, analogicznie do dawnego `kalendarz/eksport`.
 * Dostęp sprawdzany tak samo jak na `/klub`: właściciel albo kierownik
 * w co najmniej jednej drużynie; wybrana drużyna musi należeć do zarządzanych.
 * Dane liczy ta sama funkcja co CSV i podgląd (`pobierzRaportKlubu`).
 */
export default async function RaportDrukPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { user, zarzadzane, czyKierownik } = await getKontekstKlubu();
  if (!user) redirect('/auth/login');
  if (!czyKierownik) redirect('/dashboard');

  const druzynaParam = typeof params.druzyna === 'string' ? params.druzyna : 'wszystkie';
  const druzynaId =
    druzynaParam !== 'wszystkie' && zarzadzane.some((d) => d.id === druzynaParam)
      ? druzynaParam
      : null;
  if (druzynaParam !== 'wszystkie' && !druzynaId) redirect('/klub?tab=raporty');

  const dzis = getDzisISO();
  const okres = normalizujOkresRaportu(params.okres);
  const miesiac = typeof params.miesiac === 'string' ? params.miesiac : null;
  const rodzaj = normalizujRodzajRaportu(params.rodzaj);

  const raport = await pobierzRaportKlubu({
    druzyny: zarzadzane,
    druzynaId,
    okres,
    miesiac,
    rodzaj,
    dzis,
  });

  const wybraneDruzyny = druzynaId
    ? zarzadzane.filter((druzyna) => druzyna.id === druzynaId)
    : zarzadzane;
  const nazwyDruzyn = wybraneDruzyny.map((druzyna) => druzyna.nazwa).join(', ');
  const logoUrl = wybraneDruzyny[0]?.logo_url ?? null;
  const generowano = FORMAT_GENEROWANIA.format(new Date());

  const pierwszyWiersz = raport.tabela.wiersze[0] ?? [];
  const kolumnyNumeryczne = new Set(
    pierwszyWiersz
      .map((komorka, indeks) => (typeof komorka === 'number' ? indeks : -1))
      .filter((indeks) => indeks >= 0),
  );

  return (
    <div className="min-h-dvh bg-surface-0 px-4 py-5 text-fg print:p-0">
      <div className="druk-ukryj mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center gap-2">
        <Link
          href="/klub?tab=raporty"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-overlay-1 px-4 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Wróć do raportów
        </Link>
        <DrukujPrzycisk />
        <span className="text-xs text-fg-muted">
          W oknie druku wybierz A4, orientacja pionowa, marginesy domyślne.
        </span>
      </div>

      <article className="druk-arkusz mx-auto w-full max-w-[210mm] rounded-2xl border border-line bg-surface-1 p-6 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start gap-4 border-b border-line pb-4">
          <LogoDruzyny
            logoUrl={logoUrl}
            alt="Herb klubu"
            szerokosc={64}
            className="h-16 w-16 rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-fg-muted">
              Raport klubu
            </p>
            <h1 className="text-xl font-bold leading-tight text-fg">
              {rodzaj === 'frekwencja' ? 'Frekwencja zawodników' : 'Podsumowanie zajęć'}
            </h1>
            <p className="mt-1 text-xs text-fg-muted">Drużyny: {nazwyDruzyn}</p>
            <p className="text-xs text-fg-muted">
              Okres: {raport.etykietaOkresu} ({formatDisplay(raport.od)}–
              {formatDisplay(raport.do)})
            </p>
          </div>
        </header>

        {raport.tabela.wiersze.length === 0 ? (
          <p className="mt-6 text-sm text-fg-muted">Brak danych w wybranym okresie.</p>
        ) : (
          <table className="mt-5 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-fg-muted">
                {raport.tabela.naglowki.map((naglowek, indeks) => (
                  <th
                    key={naglowek}
                    className={`whitespace-nowrap py-2 pr-2 font-bold last:pr-0 ${
                      kolumnyNumeryczne.has(indeks) ? 'text-right' : ''
                    }`}
                  >
                    {naglowek}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {raport.tabela.wiersze.map((wiersz, indeks) => (
                <tr key={indeks} className="align-top">
                  {wiersz.map((komorka, kolumna) => (
                    <td
                      key={kolumna}
                      className={`py-2 pr-2 text-fg last:pr-0 ${
                        kolumnyNumeryczne.has(kolumna) ? 'text-right tabular-nums' : ''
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

        <p className="mt-4 text-[11px] text-fg-muted">
          Wygenerowano: {generowano} · Talent.
        </p>

        <div className="mt-14 grid grid-cols-2 gap-8 text-xs text-fg-muted">
          <div className="border-t border-line pt-2">Sporządził / data</div>
          <div className="border-t border-line pt-2">Zatwierdził / data</div>
        </div>
      </article>
    </div>
  );
}
