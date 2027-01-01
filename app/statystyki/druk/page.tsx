import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { UdostepnijPodsumowanie } from '@/components/UdostepnijPodsumowanie';
import { getDzisISO, formatDisplay } from '@/lib/dates';
import { daneProfilu } from '@/lib/profil';
import { odmien } from '@/lib/odmiana';
import { zbudujPodsumowanieRaportu } from '@/lib/raport-udostepnij';
import { etykietaFiltruTypu } from '@/lib/statystyki-filtr';
import { wydarzeniaZakresu, zbudujMacierzObecnosci } from '@/lib/statystyki-obliczenia';
import {
  wspolnaNazwaKlubu,
  zbudujRaportDruzynyPdf,
  zbudujRaportKlubuPdf,
} from '@/lib/statystyki-pdf';
import { linkStatystyk } from '@/lib/statystyki-okres';
import { pobierzWidokStatystyk, type ParametryStatystyk } from '@/lib/statystyki-strona';
import { DrukujPrzycisk } from './DrukujPrzycisk';
import {
  HerbDokumentu,
  ListaWyroznionych,
  PasekKpi,
  Podpisy,
  TabelaDokumentu,
} from './DokumentPdf';

const FORMAT_GENEROWANIA = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'Europe/Warsaw',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Dyskretna stopka arkusza — jedna linia pod podpisami. */
const STOPKA = 'talentapp.pl · raport wygenerowany automatycznie z aplikacji Talent';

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

  const nazwaKlubu = wspolnaNazwaKlubu(widok.wszystkieDruzynyKlubu.map((d) => d.nazwa));
  const raportKlubu = raportKlubowy
    ? zbudujRaportKlubuPdf({
        nazwa: nazwaKlubu,
        opisZakresu: `Cały klub (${odmien(
          widok.wszystkieDruzynyKlubu.length,
          'drużyna',
          'drużyny',
          'drużyn',
        )})`,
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
  const nazwaDokumentu = raport.nazwa;

  // Tekst „Udostępnij podsumowanie”: liczony na serwerze z tych samych danych
  // co arkusz A4, więc nie da się go rozjechać z wydrukiem.
  const podsumowanie = raportKlubu
    ? zbudujPodsumowanieRaportu({
        rodzaj: 'klub',
        nazwa: raportKlubu.nazwa,
        opisZakresu: raportKlubu.opisZakresu,
        okres: raportKlubu.okres,
        typZajec: raportKlubu.filtrTypu,
        odbytych: raportKlubu.kpi.odbytych,
        procent: raportKlubu.kpi.procent,
        zalegleListy: raportKlubu.kpi.zalegleListy,
        kontaRodzicow: raportKlubu.kpi.kontaRodzicow,
        wyroznieni: raportKlubu.wyroznieniKlub,
      })
    : zbudujPodsumowanieRaportu({
        rodzaj: 'druzyna',
        nazwa: raportDruzyny!.nazwa,
        okres: raportDruzyny!.okres,
        typZajec: raportDruzyny!.filtrTypu,
        odbytych: raportDruzyny!.podsumowanie.odbytych,
        procent: raportDruzyny!.podsumowanie.procent,
        brakiWpisow: raportDruzyny!.podsumowanie.brakiWpisow,
        ponizej70: raportDruzyny!.podsumowanie.ponizej70,
        wyroznieni: raportDruzyny!.wyroznieni,
      });

  // Dwie zwięzłe linie metadanych: najpierw okres i typ zajęć, potem zakres
  // i osoba odpowiedzialna. Wcześniej te informacje stały w czterech osobnych
  // wierszach i razem z dużym herbem zjadały ~1/5 strony A4.
  const liniaOkresu = `Okres: ${raport.okres}${
    raport.stanNa ? ` · stan na ${formatDisplay(raport.stanNa)}` : ''
  } · Typ: ${etykietaFiltruTypu(widok.filtrTypu)}`;
  const liniaZakresu = `${
    raportKlubu ? `Zakres: ${raportKlubu.opisZakresu} · ` : ''
  }${raportKlubu ? 'Kierownik' : 'Trener'}: ${
    raportKlubu ? (raportKlubu.kierownik ?? '—') : (raportDruzyny?.trener ?? '—')
  }`;

  return (
    <div className="min-h-dvh overflow-x-clip bg-surface-0 px-4 py-5 text-fg print:p-0">
      {/* Pasek akcji tylko na ekranie (`druk-ukryj` w globals.css). Na telefonie
          „Wróć” jest krótsze, żeby trzy przyciski zmieściły się bez ucinania
          przy 360 px; podpowiedź o ustawieniach druku zostaje od `md`. */}
      <div className="druk-ukryj mx-auto mb-3 flex w-full max-w-[210mm] flex-wrap items-center gap-2">
        <Link
          href={linkPowrotu}
          className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2 sm:px-4"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
          <span className="sm:hidden">Wróć</span>
          <span className="hidden sm:inline">Wróć do statystyk</span>
        </Link>
        <DrukujPrzycisk />
        <UdostepnijPodsumowanie
          tytul={`${nazwaDokumentu} — ${raport.tytul}`}
          tekst={podsumowanie}
        />
        <span className="hidden text-xs text-fg-muted md:inline">
          W oknie druku: A4, orientacja pionowa, marginesy domyślne.
        </span>
      </div>

      <article className="druk-arkusz mx-auto w-full max-w-[210mm] rounded-2xl border border-line bg-surface-1 p-6 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-end justify-between gap-4 break-inside-avoid border-b border-line pb-2.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <HerbDokumentu logoUrl={logoUrl} nazwa={nazwaDokumentu} />
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-widest text-fg-muted">
                {raport.tytul}
              </p>
              <h1 className="text-[17px] font-bold leading-tight text-fg">
                {nazwaDokumentu} — Raport obecności
              </h1>
              <p className="mt-1 text-[9.5px] leading-snug text-fg-muted">{liniaOkresu}</p>
              <p className="text-[9.5px] leading-snug text-fg-muted">{liniaZakresu}</p>
            </div>
          </div>

          {/* Sam napis `talent.` — bez kwadratowej ikony `t.` i bez tarczy `T.`:
              to stopka dokumentu, nie herb klubu. */}
          <div className="shrink-0 text-right leading-none">
            <p className="text-[17px] font-extrabold leading-none tracking-tight text-fg">
              talent<span className="text-ok">.</span>
            </p>
            <p className="mt-1.5 text-[9px] font-semibold text-fg-muted">talentapp.pl</p>
            <p className="mt-0.5 text-[9px] text-fg-faint">{generowano}</p>
          </div>
        </header>

        {raportDruzyny ? (
          <>
            <PasekKpi
              kafelki={[
                { label: 'Odbyte zajęcia', wartosc: raportDruzyny.podsumowanie.odbytych },
                {
                  label: 'Średnia frekwencja',
                  wartosc:
                    raportDruzyny.podsumowanie.procent === null
                      ? '—'
                      : `${raportDruzyny.podsumowanie.procent}%`,
                },
                { label: 'Braki wpisów', wartosc: raportDruzyny.podsumowanie.brakiWpisow },
                { label: 'Poniżej 70%', wartosc: raportDruzyny.podsumowanie.ponizej70 },
              ]}
            />
            <TabelaDokumentu
              tabela={raportDruzyny.tabela}
              numer="1"
              tytul="Ranking obecności zawodników"
            />
            {raportDruzyny.uwagaTabeli && (
              <p className="mt-1 text-[9px] text-fg-faint">{raportDruzyny.uwagaTabeli}</p>
            )}
            <ListaWyroznionych
              wyroznieni={raportDruzyny.wyroznieni}
              numer="2"
              tytul="Wyróżnieni za najlepszą frekwencję (TOP 3)"
            />
            <Podpisy podpisy={raportDruzyny.podpisy} stopka={STOPKA} />
          </>
        ) : (
          raportKlubu && (
            <>
              <PasekKpi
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
                    wartosc: `${raportKlubu.kpi.kontaRodzicow.procent}%`,
                  },
                ]}
              />
              <TabelaDokumentu
                tabela={raportKlubu.tabelaDruzyn}
                numer="1"
                tytul="Ranking drużyn i roczników"
              />
              <TabelaDokumentu
                tabela={raportKlubu.tabelaTrenerow}
                numer="2"
                tytul="Praca trenerów i kompletność list"
              />
              <ListaWyroznionych
                wyroznieni={raportKlubu.wyroznieniKlub}
                numer="3"
                tytul="Wyróżnieni zawodnicy — najlepsza frekwencja (TOP 3)"
                pokazDruzyna
              />
              {raportKlubu.liderzyRocznikow.length > 0 && (
                <section className="mt-2.5 break-inside-avoid">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-fg-muted">
                    Liderzy roczników
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-fg-soft">
                    {raportKlubu.liderzyRocznikow.map((lider, indeks) => (
                      <span key={`${lider.druzynaId}-${lider.id}`}>
                        {indeks > 0 ? ' · ' : ''}
                        <span className="text-fg-muted">{lider.druzynaNazwa}</span>{' '}
                        {lider.imie} {lider.nazwisko}{' '}
                        <span className="tabular-nums text-fg-muted">
                          {lider.obecnosci} · {lider.procent}%
                        </span>
                      </span>
                    ))}
                  </p>
                </section>
              )}
              <Podpisy podpisy={raportKlubu.podpisy} stopka={STOPKA} />
            </>
          )
        )}
      </article>
    </div>
  );
}
