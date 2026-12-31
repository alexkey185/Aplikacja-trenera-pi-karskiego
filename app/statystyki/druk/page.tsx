import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { getDzisISO, formatDisplay } from '@/lib/dates';
import { daneProfilu } from '@/lib/profil';
import { WordmarkTalent } from '@/components/WordmarkTalent';
import { etykietaFiltruTypu } from '@/lib/statystyki-filtr';
import { wydarzeniaZakresu, zbudujMacierzObecnosci } from '@/lib/statystyki-obliczenia';
import { zbudujRaportDruzynyPdf, zbudujRaportKlubuPdf } from '@/lib/statystyki-pdf';
import { linkStatystyk } from '@/lib/statystyki-okres';
import { pobierzWidokStatystyk, type ParametryStatystyk } from '@/lib/statystyki-strona';
import { DrukujPrzycisk } from './DrukujPrzycisk';
import { KafelkiPodsumowania, ListaWyroznionych, Podpisy, TabelaDokumentu } from './DokumentPdf';
import { TarczaHerbu } from './TarczaHerbu';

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
 * Podgląd i wydruk A4 raportu statystyk — poza layoutem `(app)`, bez sidebara
 * i dolnej nawigacji (ten sam wzorzec co `/klub/raport-druk`). Dane liczą te
 * same funkcje co ekran `/statystyki` i eksport CSV (`lib/statystyki-*`), więc
 * liczby w podglądzie, PDF i CSV nie mogą się rozjechać.
 *
 * Raport: trener (albo kierownik na 1 drużynie) — „Raport obecności drużyny”,
 * kierownik z zakresem „Cały klub” — „Zbiorczy raport obecności klubu”.
 */
export default async function StatystykiDrukPage({
  searchParams,
}: {
  searchParams: Promise<ParametryStatystyk>;
}) {
  const params = await searchParams;
  const dzis = getDzisISO();
  const widok = await pobierzWidokStatystyk({ params, dzis });
  if (!widok) redirect('/statystyki');

  const raportKlubowy = widok.czyKlub && widok.wybranaDruzynaId === null;
  const druzyna = widok.zakresDruzyny[0] ?? null;
  const profil = daneProfilu(widok.user?.user_metadata);
  const kierownik =
    [profil.imie, profil.nazwisko].filter(Boolean).join(' ') || widok.user?.email || null;
  const generowano = FORMAT_GENEROWANIA.format(new Date());
  const linkPowrotu = linkStatystyk(widok.wybor, {
    typ: widok.filtrTypu,
    druzyna: widok.wybranaDruzynaId,
  });

  const macierz =
    !raportKlubowy && (widok.okres.tryb === 'miesiac' || widok.okres.tryb === '30dni')
      ? zbudujMacierzObecnosci({
          wydarzenia: wydarzeniaZakresu({
            wydarzenia: widok.dane.wydarzenia,
            druzynaIds: widok.statystyki.druzynaIds,
            od: widok.okres.od,
            doDnia: widok.okres.do,
            dzis,
            filtrTypu: widok.filtrTypu,
          }),
          obecnosci: widok.dane.obecnosci,
          ranking: widok.statystyki.ranking,
        })
      : null;

  const raportDruzyny =
    !raportKlubowy && druzyna
      ? zbudujRaportDruzynyPdf({
          nazwaDruzyny: druzyna.nazwa,
          trener: druzyna.trener ?? null,
          okres: widok.okres,
          filtrTypu: widok.filtrTypu,
          statystyki: widok.statystyki,
          miesiaceKwartalu: widok.miesiaceKwartalu,
          macierz,
        })
      : null;

  const raportKlubu = raportKlubowy
    ? zbudujRaportKlubuPdf({
        nazwa: 'Klub',
        opisZakresu: `Cały klub (${widok.wszystkieDruzynyKlubu.length} drużyn)`,
        kierownik,
        okres: widok.okres,
        filtrTypu: widok.filtrTypu,
        statystyki: widok.statystyki,
        wierszeDruzyn: widok.wierszeDruzyn,
      })
    : null;

  if (!raportDruzyny && !raportKlubu) redirect('/statystyki');

  const raport = raportKlubu ?? raportDruzyny!;
  const logoUrl = druzyna?.logoUrl ?? null;
  const nazwaHerbu = druzyna?.nazwa ?? 'Klub';

  return (
    <div className="min-h-dvh bg-surface-0 px-4 py-5 text-fg print:p-0">
      <div className="druk-ukryj mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center gap-2">
        <Link
          href={linkPowrotu}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-overlay-1 px-4 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Wróć do statystyk
        </Link>
        <DrukujPrzycisk />
        <span className="text-xs text-fg-muted">
          W oknie druku: A4, orientacja pionowa, marginesy domyślne.
        </span>
      </div>

      <article className="druk-arkusz mx-auto w-full max-w-[210mm] rounded-2xl border border-line bg-surface-1 p-6 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex min-w-0 items-start gap-3">
            <TarczaHerbu logoUrl={logoUrl} nazwa={nazwaHerbu} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                {raport.tytul}
              </p>
              <h1 className="text-xl font-bold leading-tight text-fg">{raport.nazwa}</h1>
              {raportKlubu && (
                <p className="mt-0.5 text-xs text-fg-muted">{raportKlubu.opisZakresu}</p>
              )}
              <p className="mt-1 text-xs text-fg-muted">
                {raportKlubu
                  ? `Kierownik klubu: ${raportKlubu.kierownik ?? '—'}`
                  : `Trener: ${raportDruzyny?.trener ?? '—'}`}
              </p>
              <p className="text-xs text-fg-muted">
                Okres: {raport.okres}
                {raport.stanNa ? ` · stan na ${formatDisplay(raport.stanNa)}` : ''}
              </p>
              <p className="text-xs text-fg-muted">
                Typ zajęć: {etykietaFiltruTypu(widok.filtrTypu)}
              </p>
            </div>
          </div>

          <div className="ml-auto flex flex-col items-end gap-1 text-right">
            <WordmarkTalent className="w-24" />
            <p className="text-[11px] font-semibold text-fg-muted">talentapp.pl</p>
            <p className="text-[10px] text-fg-muted">Wygenerowano: {generowano}</p>
          </div>
        </header>

        {raportDruzyny ? (
          <>
            <TabelaDokumentu tabela={raportDruzyny.tabela} />
            {raportDruzyny.uwagaTabeli && (
              <p className="mt-2 text-[10px] text-fg-muted">{raportDruzyny.uwagaTabeli}</p>
            )}
            <ListaWyroznionych
              wyroznieni={raportDruzyny.wyroznieni}
              tytul="Wyróżnieni za najlepszą frekwencję (TOP 3)"
            />
            <KafelkiPodsumowania
              kafelki={[
                { label: 'Odbyte zajęcia', wartosc: raportDruzyny.podsumowanie.odbytych },
                { label: 'Braki wpisów', wartosc: raportDruzyny.podsumowanie.brakiWpisow },
                {
                  label: 'Średnia frekwencja',
                  wartosc:
                    raportDruzyny.podsumowanie.procent === null
                      ? '—'
                      : `${raportDruzyny.podsumowanie.procent}%`,
                },
              ]}
            />
            <Podpisy podpisy={raportDruzyny.podpisy} />
          </>
        ) : (
          raportKlubu && (
            <>
              <KafelkiPodsumowania
                kafelki={[
                  { label: 'Odbyte zajęcia', wartosc: raportKlubu.kpi.odbytych },
                  {
                    label: 'Frekwencja klubu',
                    wartosc:
                      raportKlubu.kpi.procent === null ? '—' : `${raportKlubu.kpi.procent}%`,
                  },
                  { label: 'Zaległe listy', wartosc: raportKlubu.kpi.zalegleListy },
                  {
                    label: 'Konta rodziców',
                    wartosc: `${raportKlubu.kpi.kontaRodzicow.zKontem}/${raportKlubu.kpi.kontaRodzicow.zawodnikow} (${raportKlubu.kpi.kontaRodzicow.procent}%)`,
                  },
                ]}
              />
              <TabelaDokumentu
                tabela={raportKlubu.tabelaDruzyn}
                tytul="1. Ranking drużyn i roczników"
              />
              <TabelaDokumentu
                tabela={raportKlubu.tabelaTrenerow}
                tytul="2. Podsumowanie pracy trenerów i kompletności list"
              />
              <ListaWyroznionych
                wyroznieni={raportKlubu.wyroznieniKlub}
                tytul="3. Wyróżnieni zawodnicy — najlepsza frekwencja (TOP 3 w klubie)"
              />
              {raportKlubu.liderzyRocznikow.length > 0 && (
                <section className="mt-4">
                  <h2 className="mb-2 text-sm font-bold text-fg">
                    Liderzy poszczególnych roczników
                  </h2>
                  <ul className="space-y-1 text-xs">
                    {raportKlubu.liderzyRocznikow.map((lider) => (
                      <li
                        key={`${lider.druzynaId}-${lider.id}`}
                        className="flex items-baseline justify-between gap-3"
                      >
                        <span className="text-fg">
                          <strong>{lider.druzynaNazwa}</strong> — {lider.imie} {lider.nazwisko}
                        </span>
                        <span className="flex-shrink-0 font-bold tabular-nums text-ok">
                          {lider.procent}% ({lider.obecnosci})
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <Podpisy podpisy={raportKlubu.podpisy} />
            </>
          )
        )}
      </article>
    </div>
  );
}
