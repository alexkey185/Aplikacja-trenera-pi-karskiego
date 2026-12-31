import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, BarChart3 } from 'lucide-react';

import { getDzisISO } from '@/lib/dates';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { PlakietkaDruzyny } from '@/components/PlakietkaDruzyny';
import { pobierzWidokStatystyk, type ParametryStatystyk } from '@/lib/statystyki-strona';
import { StatystykiClient } from './StatystykiClient';

/**
 * Ekran `/statystyki` (w nawigacji „Dane”).
 *
 * Cała logika liczenia siedzi w czystych modułach `lib/statystyki-*`:
 *  • `statystyki-okres` — 30 dni / miesiąc / kwartały I–IV / cały rok,
 *  • `statystyki-filtr` — typ zajęć (Wszystkie / Treningi / Mecze),
 *  • `statystyki-obliczenia` — KPI, ranking, TOP 3, porównanie kwartałów,
 *  • `statystyki-strona` + `statystyki-serwer` — jedno pobranie danych dla
 *    aktywnej drużyny (trener) albo zarządzanych drużyn (kierownik, multi-team).
 *
 * Rola wynika z modelu uprawnień: właściciel drużyny i `admin` to kierownik,
 * `trener` widzi perspektywę jednej aktywnej drużyny.
 */
export default async function Statystyki({
  searchParams,
}: {
  searchParams: Promise<ParametryStatystyk>;
}) {
  const params = await searchParams;
  const dzis = getDzisISO();
  const widok = await pobierzWidokStatystyk({ params, dzis });
  if (!widok) redirect('/druzyny/nowa');

  const aktywnaId = widok.aktywnaDruzyna?.id ?? widok.druzyny[0]?.id ?? '';
  if (!aktywnaId) redirect('/druzyny/nowa');

  const wszystkieDruzyny = widok.wszystkieDruzynyKlubu.map((druzyna) => ({
    id: druzyna.id,
    nazwa: druzyna.nazwa,
    rocznik: druzyna.rocznik ?? null,
    trener: druzyna.trener ?? null,
  }));

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-6">
        <PageHeader
          title="Dane"
          icon={BarChart3}
          logoUrl={widok.aktywnaDruzyna?.logo_url ?? null}
          color="purple"
          actions={
            <>
              <Link
                href="/kadra"
                aria-label="Wróć do kadry"
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg transition-colors hover:bg-surface-1 md:flex"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </Link>
              <TopBar druzyny={widok.druzyny} activeId={aktywnaId} />
            </>
          }
        />
        <div className="mt-2">
          {widok.czyKlub ? (
            <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold text-fg-faint">
              <span className="whitespace-nowrap">perspektywa kierownika klubu:</span>
              <span className="truncate text-fg-soft">
                {widok.wszystkieDruzynyKlubu.length} drużyn
              </span>
            </span>
          ) : (
            <PlakietkaDruzyny nazwa={widok.aktywnaDruzyna?.nazwa ?? null} />
          )}
        </div>
      </header>

      <StatystykiClient
        dzis={dzis}
        wybor={widok.wybor}
        okres={widok.okres}
        filtrTypu={widok.filtrTypu}
        czyKlub={widok.czyKlub}
        druzyny={widok.druzyny}
        aktywnaDruzynaId={aktywnaId}
        aktywnaDruzynaNazwa={widok.aktywnaDruzyna?.nazwa ?? null}
        aktywnaDruzynaLogoUrl={widok.aktywnaDruzyna?.logo_url ?? null}
        zakresDruzyny={wszystkieDruzyny}
        wszystkieDruzynyKlubu={wszystkieDruzyny}
        wybranaDruzynaId={widok.wybranaDruzynaId}
        statystyki={widok.statystyki}
        poprzedniProcent={widok.poprzedniProcent}
        slupki={widok.slupki}
        porownanie={widok.porownanie}
        wierszeDruzyn={widok.wierszeDruzyn}
        graniceMiesiecy={widok.graniceMiesiecy}
        graniceLat={widok.graniceLat}
        miesiaceKwartalu={widok.miesiaceKwartalu}
        rokPorownania={widok.wybor.rok}
      />
    </div>
  );
}
