import { redirect } from 'next/navigation';

import { getDzisISO } from '@/lib/dates';
import { pobierzWidokStatystyk, type ParametryStatystyk } from '@/lib/statystyki-strona';
import { StatystykiClient } from './StatystykiClient';

/**
 * Ekran `/statystyki` (w nawigacji „Dane”).
 *
 * Cała logika liczenia siedzi w czystych modułach `lib/statystyki-*`:
 *  • `statystyki-okres` — 30 dni / miesiąc / kwartały I–IV / cały rok,
 *  • `statystyki-filtr` — typ zajęć (Wszystkie / Trenerzy / Mecze),
 *  • `statystyki-obliczenia` — KPI, ranking, TOP 3, porównanie kwartałów,
 *  • `statystyki-strona` + `statystyki-serwer` — jedno pobranie danych dla
 *    aktywnej drużyny (trener) albo zarządzanych drużyn (kierownik, multi-team).
 *
 * Rola wynika z modelu uprawnień: właściciel drużyny i `admin` to kierownik,
 * `trener` widzi perspektywę jednej aktywnej drużyny.
 *
 * Nagłówek (tytuł, podtytuł okresu, akcje) rysuje `StatystykiClient`, bo
 * przyciski „Porównaj kwartały / CSV / Podgląd PDF” są klienckie (sięgają do
 * `window.print`, schowka i stanu modala). Strona nie dokłada już własnego
 * nagłówka ani plakietki „perspektywa kierownika klubu” — zakres klubu jest
 * w karcie filtrów, a rola w podtytule raportu.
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
  );
}
