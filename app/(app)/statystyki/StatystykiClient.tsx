'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { TopBar } from '@/components/TopBar';
import { formatDataKrotka, formatDisplay } from '@/lib/dates';
import { formaLiczby, odmien } from '@/lib/odmiana';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import { budujParametryOkresu, linkStatystyk } from '@/lib/statystyki-okres';
import { csvRankinguDruzyny, csvRankinguKlubu, nazwaPlikuCsv } from '@/lib/statystyki-csv';
import type { StatystykiClientProps } from '@/lib/statystyki-types';
import { ListaBrakow } from './ListaBrakow';
import { ModalPorownanieKwartalow } from './ModalPorownanieKwartalow';
import { PasekOkresu } from './PasekOkresu';
import { PodiumTop3 } from './PodiumTop3';
import { RankingZawodnikow } from './RankingZawodnikow';
import { TabelaDruzyn } from './TabelaDruzyn';
import { WykresTrendu } from './WykresTrendu';

function pobierzPlik(nazwa: string, tresc: string) {
  const blob = new Blob([tresc], { type: 'text/csv;charset=utf-8' });
  const adres = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = adres;
  link.download = nazwa;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(adres);
}

/**
 * Ekran `/statystyki` (w nawigacji „Dane”) w dwóch perspektywach:
 *  • Trener (albo kierownik zarządzający 1 drużyną) — KPI jednej drużyny,
 *    alert nieuzupełnionych list, wykres trendu, podium TOP 3, pełny ranking,
 *  • Kierownik (multi-team) — pasek zakresu „Cały klub + roczniki”, KPI klubu,
 *    ranking drużyn i praca trenerów, TOP 3 w klubie + liderzy roczników,
 *    zbiorcza lista nieuzupełnionych list z kopiowaniem przypomnienia.
 *
 * Kolejność na telefonie jest inna niż na desktopie i to celowo: pod kartą
 * filtrów stoją od razu cztery kafle KPI, a pod nimi jeden poziomy pasek
 * akcji (PDF / CSV / Porównaj). Dzięki temu na ekranie 360×740 widać
 * jednocześnie filtry, wszystkie KPI i eksport — bez przewijania i bez
 * szukania przycisków w nagłówku. Desktop trzyma akcje w nagłówku
 * (jeden wiersz: tytuł + podtytuł okresu po lewej, trzy przyciski po prawej).
 */
export function StatystykiClient({
  dzis,
  wybor,
  okres,
  filtrTypu,
  czyKlub,
  druzyny,
  aktywnaDruzynaId,
  zakresDruzyny,
  wybranaDruzynaId,
  statystyki,
  poprzedniProcent,
  slupki,
  porownanie,
  wierszeDruzyn,
  graniceMiesiecy,
  graniceLat,
  miesiaceKwartalu,
  rokPorownania,
}: StatystykiClientProps) {
  // Modal „Porównaj kwartały” pamięta, dla którego widoku go otwarto. Klik
  // „Otwórz I kwartał” nawiguje w obrębie tej samej trasy, więc po zmianie
  // adresu klucz przestaje pasować i modal znika sam — bez efektu gaszącego
  // stan i bez `history.back()`, które cofnęłoby świeżą nawigację.
  const kluczWidoku = [
    wybor.tryb,
    wybor.rok,
    wybor.kwartal,
    wybor.miesiac,
    filtrTypu,
    wybranaDruzynaId ?? '',
  ].join('|');
  const [porownanieDla, setPorownanieDla] = useState<string | null>(null);
  const porownanieOtwarte = porownanieDla === kluczWidoku;
  const [tylkoPonizej70, setTylkoPonizej70] = useState(false);

  const urlPdf = `/statystyki/druk?${budujParametryOkresu(wybor, {
    typ: filtrTypu,
    druzyna: wybranaDruzynaId,
  }).toString()}`;

  const widokKlubowy = czyKlub && wybranaDruzynaId === null;

  const eksportujCsv = () => {
    const tresc = widokKlubowy
      ? csvRankinguKlubu(wierszeDruzyn)
      : csvRankinguDruzyny({
          ranking: statystyki.ranking,
          miesiaceKwartalu: okres.tryb === 'kwartal' ? miesiaceKwartalu : null,
          top3: statystyki.top3,
        });
    pobierzPlik(
      nazwaPlikuCsv({
        zakres: widokKlubowy ? 'klub' : 'druzyna',
        etykieta: okres.etykieta,
        dzis,
      }),
      tresc,
    );
  };

  const otworzPorownanie = () => setPorownanieDla(kluczWidoku);

  const linkKwartalu = (kwartal: 1 | 2 | 3 | 4) =>
    linkStatystyk(
      { ...wybor, tryb: 'kwartal', kwartal, rok: rokPorownania },
      { typ: filtrTypu, druzyna: wybranaDruzynaId },
    );

  const tytulWykresu =
    wybor.tryb === 'kwartal'
      ? `Frekwencja — ${okres.etykieta}`
      : wybor.tryb === 'rok'
        ? `Frekwencja — kwartały ${wybor.rok}`
        : 'Frekwencja — ostatnie 6 miesięcy';
  const aktywnyIso = wybor.tryb === 'miesiac' ? wybor.miesiac : null;

  const roznicaPp =
    poprzedniProcent !== null && statystyki.procent !== null
      ? statystyki.procent - poprzedniProcent
      : null;
  const roznicaOpis =
    roznicaPp === null
      ? ''
      : roznicaPp === 0
        ? ' · = 0 pp'
        : ` · ${roznicaPp > 0 ? '+' : ''}${roznicaPp} pp`;

  const brakZajec = statystyki.odbytych === 0;
  const opisBrakZajec =
    filtrTypu === 'treningi'
      ? 'Brak treningów'
      : filtrTypu === 'mecze'
        ? 'Brak meczów'
        : 'Brak wydarzeń';

  const wybranaDruzyna = zakresDruzyny.find((d) => d.id === wybranaDruzynaId) ?? null;
  const liderzyRocznikow = wierszeDruzyn.filter((w) => w.lider);
  const nieobecniRazem = statystyki.wpisy - statystyki.obecni;

  const przelaczPonizej70 = () => {
    setTylkoPonizej70((poprzednie) => !poprzednie);
    document
      .getElementById('ranking-zawodnikow')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };


  // Jeden zwięzły podtytuł okresu: „IV kwartał 2026 · 01.10.2026–31.12.2026”.
  const podtytulOkresu = `${okres.etykieta} · ${formatDisplay(okres.od)}–${formatDisplay(okres.do)}`;

  return (
    <div className="w-full max-w-screen-2xl space-y-3 md:space-y-4">
      {/* Nagłówek: tytuł + jeden podtytuł okresu; akcje tylko od `md` —
          na telefonie mieszkają pod kaflami KPI (pasek `md:hidden`). */}
      <header
        className="flex items-center justify-between gap-3 md:gap-4"
        data-testid="statystyki-naglowek"
      >
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold leading-tight text-fg md:text-2xl">Dane</h1>
          <p className="mt-0.5 truncate text-xs text-fg-muted md:text-sm">{podtytulOkresu}</p>
        </div>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {/* Przełącznik drużyny tylko tam, gdzie jest jedynym wejściem:
              trener z kilkoma drużynami, ale bez widoku klubu. */}
          {!czyKlub && druzyny.length > 1 && (
            <TopBar druzyny={druzyny} activeId={aktywnaDruzynaId} />
          )}
          <button
            type="button"
            onClick={otworzPorownanie}
            aria-haspopup="dialog"
            className={przyciskAkcji}
          >
            <FileText className="h-4 w-4" aria-hidden />
            Porównaj kwartały
          </button>
          <button
            type="button"
            onClick={eksportujCsv}
            aria-label="Eksport CSV"
            className={przyciskAkcji}
          >
            <Download className="h-4 w-4" aria-hidden />
            CSV
          </button>
          <Link
            href={urlPdf}
            target="_blank"
            rel="noopener noreferrer"
            className={`${przyciskAkcji} border-ok/50 bg-ok/15 text-ok hover:border-ok/70 hover:bg-ok/25`}
          >
            <Printer className="h-4 w-4" aria-hidden />
            Podgląd PDF (A4)
          </Link>
        </div>
      </header>

      <PasekOkresu
        wybor={wybor}
        filtrTypu={filtrTypu}
        czyKlub={czyKlub}
        wybranaDruzynaId={wybranaDruzynaId}
        zakresDruzyny={zakresDruzyny}
        graniceMiesiecy={graniceMiesiecy}
        graniceLat={graniceLat}
      />

      <div
        className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3"
        data-testid="statystyki-kpi"
      >
        <Kafelek
          label="Odbyte zajęcia"
          value={statystyki.odbytych}
          sub={[
            odmien(statystyki.treningi, 'trening', 'treningi', 'treningów'),
            odmien(statystyki.mecze, 'mecz', 'mecze', 'meczów'),
            statystyki.motoryczne > 0
              ? odmien(statystyki.motoryczne, 'motoryczny', 'motoryczne', 'motorycznych')
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          icon={CalendarIcon}
          ton="info"
        />
        <Kafelek
          label={czyKlub ? 'Frekwencja klubu' : 'Frekwencja'}
          value={statystyki.procent === null ? '—' : `${statystyki.procent}%`}
          sub={`${statystyki.obecni}/${statystyki.wpisy} ${formaLiczby(
            statystyki.wpisy,
            'wpis',
            'wpisy',
            'wpisów',
          )}${roznicaOpis}`}
          icon={TrendingUp}
          ton="ok"
        />
        {czyKlub ? (
          <>
            <Kafelek
              label="Zaległe listy"
              value={statystyki.listyZalegle.length}
              sub="bez uzupełnionej listy"
              icon={AlertTriangle}
              ton="danger"
            />
            <Kafelek
              label="Konta rodziców"
              value={`${statystyki.kontaRodzicow.procent}%`}
              sub={`${statystyki.kontaRodzicow.zKontem} z ${statystyki.kontaRodzicow.zawodnikow} ${formaLiczby(
                statystyki.kontaRodzicow.zawodnikow,
                'zawodnik',
                'zawodników',
                'zawodników',
              )}`}
              icon={Users}
              ton="fun"
            />
          </>
        ) : (
          <>
            <Kafelek
              label="Poniżej 70%"
              value={statystyki.ponizej70}
              sub="Kliknij, by filtrować ranking"
              icon={AlertTriangle}
              ton="danger"
              onClick={przelaczPonizej70}
              aktywny={tylkoPonizej70}
            />
            <Kafelek
              label="Bez wpisów"
              value={statystyki.listyZalegle.length}
              sub="Nieuzupełnione listy"
              icon={CalendarIcon}
              ton="fun"
            />
          </>
        )}
      </div>


      {/* Pasek akcji na telefonie — zaraz pod KPI, żeby „PDF / CSV / Porównaj”
          były w pierwszym ekranie razem z filtrami i kaflami. */}
      <div className="grid grid-cols-3 gap-2 md:hidden" data-testid="statystyki-akcje-mobile">
        <Link
          href={urlPdf}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Podgląd PDF (A4)"
          className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-ok-solid px-2 text-xs font-semibold text-on-ok transition-colors hover:bg-ok-solid-hover active:scale-[0.98]"
        >
          <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden />
          PDF (A4)
        </Link>
        <button
          type="button"
          onClick={eksportujCsv}
          aria-label="Eksport CSV"
          className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 active:scale-[0.98]"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />
          CSV
        </button>
        <button
          type="button"
          onClick={otworzPorownanie}
          aria-label="Porównaj kwartały"
          aria-haspopup="dialog"
          className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 active:scale-[0.98]"
        >
          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Porównaj
        </button>
      </div>

      {czyKlub ? (
        <ListaBrakow braki={statystyki.listyZalegle} />
      ) : (
        statystyki.listyZalegle.length > 0 && (
          <div
            className="rounded-2xl border border-warn/40 bg-warn/10 p-4 md:p-5"
            data-testid="statystyki-braki"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-warn/40 bg-warn/15">
                <AlertTriangle className="h-5 w-5 text-warn" strokeWidth={2.5} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-warn-soft md:text-base">
                  Nieuzupełnione listy obecności ({statystyki.listyZalegle.length})
                </div>
                <div className="mt-1 text-xs leading-relaxed text-warn-soft/80 md:text-sm">
                  Te zajęcia nie zaniżają frekwencji — czekają tylko na wpisy.
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {statystyki.listyZalegle.slice(0, 8).map((t) => (
                    <Link
                      key={t.id}
                      href={linkObecnosci(t.id, 'statystyki')}
                      aria-label={`Popraw obecność: ${formatDataKrotka(t.data)}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs font-semibold text-warn-soft transition-colors hover:bg-warn/20"
                    >
                      <CalendarIcon className="h-3.5 w-3.5" aria-hidden />
                      {formatDataKrotka(t.data)}
                      <span className="font-bold text-warn">Popraw obecność →</span>
                    </Link>
                  ))}
                  {statystyki.listyZalegle.length > 8 && (
                    <span className="inline-flex items-center text-xs font-semibold text-warn-soft/80">
                      +{statystyki.listyZalegle.length - 8} więcej
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {brakZajec && (
        <div
          role="status"
          data-testid="statystyki-pusty-stan"
          className="rounded-2xl border border-line bg-surface-1/80 p-4 backdrop-blur-md md:p-5"
        >
          <div className="text-sm font-bold text-fg">
            {opisBrakZajec} w okresie <span className="text-ok">{okres.etykieta}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Wybierz inny okres albo zmień typ zajęć.
          </p>
        </div>
      )}


      {/* Dwie kolumny od `md`: wykres i ranking po lewej, TOP 3 i rozkład
          obecności po prawej. Na telefonie jedna kolumna w tej samej kolejności. */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        <div className="min-w-0 space-y-4 md:space-y-5">
          <WykresTrendu
            slupki={slupki}
            tytul={tytulWykresu}
            podtytul={`${okres.pelnaEtykieta}${czyKlub && !wybranaDruzynaId ? ' · cały klub' : ''}`}
            aktywnyIso={aktywnyIso}
          />

          {czyKlub && (
            <TabelaDruzyn
              wiersze={wierszeDruzyn}
              wybor={wybor}
              filtrTypu={filtrTypu}
              wybranaDruzynaId={wybranaDruzynaId}
            />
          )}

          {(!czyKlub || wybranaDruzynaId) && (
            <RankingZawodnikow
              ranking={statystyki.ranking}
              miesiaceKwartalu={okres.tryb === 'kwartal' ? miesiaceKwartalu : null}
              tytul={
                wybranaDruzyna
                  ? `Ranking zawodników — ${wybranaDruzyna.nazwa}`
                  : 'Ranking zawodników'
              }
              podtytul={okres.etykieta}
              pokazDruzyna={czyKlub && !wybranaDruzynaId}
              tylkoPonizej70={tylkoPonizej70}
              onPrzelaczPonizej70={przelaczPonizej70}
            />
          )}
        </div>

        <div className="min-w-0 space-y-4 md:space-y-5">
          <PodiumTop3
            top3={statystyki.top3}
            tytul={
              widokKlubowy
                ? 'Najlepsza frekwencja w klubie — TOP 3'
                : 'Najlepsza frekwencja — TOP 3'
            }
            podtytul={okres.etykieta}
            pokazDruzyna={widokKlubowy}
          />

          {statystyki.wpisy > 0 && (
            <div className="rounded-3xl border border-line bg-surface-1/80 p-5 backdrop-blur-md">
              <div className="mb-1 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-ok" strokeWidth={2.5} aria-hidden />
                <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
                  Rozkład obecności
                </h3>
              </div>
              <p className="mb-4 text-xs text-fg-muted">
                {statystyki.wpisy} {formaLiczby(statystyki.wpisy, 'wpis', 'wpisy', 'wpisów')} z{' '}
                {statystyki.listyUzupelnione} zajęć · {okres.etykieta}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex-shrink-0">
                  <svg width="140" height="140" viewBox="0 0 160 160" aria-hidden>
                    <circle
                      cx="80"
                      cy="80"
                      r="65"
                      fill="none"
                      stroke="var(--color-line)"
                      strokeWidth="22"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="65"
                      fill="none"
                      stroke="var(--color-ok-solid)"
                      strokeWidth="22"
                      strokeDasharray={`${(statystyki.obecni / statystyki.wpisy) * 408} 408`}
                      transform="rotate(-90 80 80)"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="65"
                      fill="none"
                      stroke="var(--color-danger)"
                      strokeWidth="22"
                      strokeDasharray={`${(nieobecniRazem / statystyki.wpisy) * 408} 408`}
                      strokeDashoffset={-((statystyki.obecni / statystyki.wpisy) * 408)}
                      transform="rotate(-90 80 80)"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-2xl font-black leading-none tabular-nums text-fg">
                      {statystyki.procent ?? 0}%
                    </div>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/10 p-2.5">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-ok" aria-hidden />
                    <div className="min-w-0">
                      <div className="text-lg font-black leading-none tabular-nums text-fg">
                        {statystyki.obecni}
                      </div>
                      <div className="text-[11px] font-semibold text-ok">Obecny</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 p-2.5">
                    <XCircle className="h-4 w-4 flex-shrink-0 text-danger" aria-hidden />
                    <div className="min-w-0">
                      <div className="text-lg font-black leading-none tabular-nums text-fg">
                        {nieobecniRazem}
                      </div>
                      <div className="text-[11px] font-semibold text-danger">Nieobecny</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}


          {widokKlubowy && liderzyRocznikow.length > 0 && (
            <div
              className="rounded-3xl border border-line bg-surface-1/80 p-5 backdrop-blur-md"
              data-testid="statystyki-liderzy-rocznikow"
            >
              <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
                Liderzy poszczególnych roczników
              </h3>
              <p className="mb-3 text-xs text-fg-muted">{okres.etykieta}</p>
              <ul className="space-y-1.5">
                {liderzyRocznikow.map((wiersz) => (
                  <li
                    key={wiersz.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-overlay-1 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-fg">{wiersz.nazwa}</div>
                      <div className="truncate text-[11px] text-fg-muted">
                        {wiersz.lider?.imie} {wiersz.lider?.nazwisko}
                      </div>
                    </div>
                    <span className="flex-shrink-0 text-sm font-bold tabular-nums text-ok">
                      {wiersz.lider?.procent}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <ModalPorownanieKwartalow
        otwarty={porownanieOtwarte}
        onZamknij={() => setPorownanieDla(null)}
        rok={rokPorownania}
        pozycje={porownanie}
        linkKwartalu={linkKwartalu}
      />
    </div>
  );
}

/** Wspólny wygląd przycisków akcji w nagłówku desktopu (`h-9`, bez zawijania). */
const przyciskAkcji =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg-soft transition-colors hover:border-line-strong hover:bg-overlay-2';

type TonKafelka = 'ok' | 'info' | 'fun' | 'danger' | 'warn';

type KafelekProps = {
  label: string;
  value: string | number;
  sub: string;
  icon: LucideIcon;
  ton: TonKafelka;
  onClick?: () => void;
  aktywny?: boolean;
};

const TON_KAFELKA: Record<TonKafelka, string> = {
  ok: 'border-ok/30 bg-ok/10 text-ok',
  info: 'border-info/30 bg-info/10 text-info',
  fun: 'border-fun/30 bg-fun/10 text-fun',
  danger: 'border-danger/30 bg-danger/10 text-danger',
  warn: 'border-warn/30 bg-warn/10 text-warn',
};

/**
 * Kafelek KPI — kompaktowy (`p-3`), żeby cztery sztuki mieściły się na
 * telefonie w dwóch rzędach i nie wypychały paska akcji poza pierwszy ekran.
 * Kolory wyłącznie z tokenów semantycznych (ok / info / fun / danger).
 */
function Kafelek({ label, value, sub, icon: Icon, ton, onClick, aktywny }: KafelekProps) {
  const zawartosc = (
    <>
      <div className="flex items-start gap-1.5">
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${TON_KAFELKA[ton]}`}
        >
          <Icon className="h-3 w-3" strokeWidth={2.5} aria-hidden />
        </span>
        <span className="text-[9px] font-bold uppercase leading-tight tracking-wide text-fg-muted md:text-[10px]">
          {label}
        </span>
      </div>
      <div className="mt-1.5 text-xl font-black leading-none tabular-nums text-fg md:text-2xl">
        {value}
      </div>
      <div className="mt-1 text-[11px] leading-tight text-fg-muted">{sub}</div>
    </>
  );

  const klasa = `rounded-2xl border p-3 text-left transition-colors ${
    aktywny ? 'border-danger/60 bg-danger/10' : 'border-line bg-surface-1/80'
  }`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={aktywny} className={`${klasa} min-h-11`}>
        {zawartosc}
      </button>
    );
  }

  return <div className={klasa}>{zawartosc}</div>;
}
