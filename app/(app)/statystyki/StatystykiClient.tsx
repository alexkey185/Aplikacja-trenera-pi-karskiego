'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { formatDataKrotka } from '@/lib/dates';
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
 * Ekran `/statystyki` w dwóch perspektywach:
 *  • Trener (albo kierownik zarządzający 1 drużyną) — KPI jednej drużyny,
 *    alert nieuzupełnionych list, wykres trendu, podium TOP 3, pełny ranking,
 *  • Kierownik (multi-team) — pasek zakresu „Cały klub + roczniki”, KPI klubu,
 *    ranking drużyn i praca trenerów, TOP 3 w klubie + liderzy roczników,
 *    zbiorcza lista nieuzupełnionych list z kopiowaniem przypomnienia.
 */
export function StatystykiClient({
  dzis,
  wybor,
  okres,
  filtrTypu,
  czyKlub,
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

  return (
    <div className="space-y-5 animate-fadeIn">
      <PasekOkresu
        wybor={wybor}
        okres={okres}
        filtrTypu={filtrTypu}
        czyKlub={czyKlub}
        wybranaDruzynaId={wybranaDruzynaId}
        zakresDruzyny={zakresDruzyny}
        graniceMiesiecy={graniceMiesiecy}
        graniceLat={graniceLat}
        urlPdf={urlPdf}
        onPorownaj={() => setPorownanieDla(kluczWidoku)}
        onEksportCsv={eksportujCsv}
      />

      {czyKlub ? (
        <ListaBrakow braki={statystyki.listyZalegle} />
      ) : (
        statystyki.listyZalegle.length > 0 && (
          <div
            className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 shadow-lg shadow-amber-500/10 md:p-5"
            data-testid="statystyki-braki"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20">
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
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-warn-soft transition-all hover:bg-amber-500/25"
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

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-2.5">
        <Kafelek
          label="Odbyte zajęcia"
          value={statystyki.odbytych}
          sub={`${statystyki.treningi} treningi · ${statystyki.mecze} mecze${
            statystyki.motoryczne > 0 ? ` · ${statystyki.motoryczne} motor.` : ''
          }`}
          icon={CalendarIcon}
          color="blue"
        />
        <Kafelek
          label={czyKlub ? 'Frekwencja klubu' : 'Frekwencja'}
          value={statystyki.procent === null ? '—' : `${statystyki.procent}%`}
          sub={`${statystyki.obecni}/${statystyki.wpisy} wpisów${roznicaOpis}`}
          icon={TrendingUp}
          color="green"
        />
        {czyKlub ? (
          <>
            <Kafelek
              label="Zaległe listy"
              value={statystyki.listyZalegle.length}
              sub="bez uzupełnionej listy"
              icon={AlertTriangle}
              color="red"
            />
            <Kafelek
              label="Konta rodziców"
              value={`${statystyki.kontaRodzicow.procent}%`}
              sub={`${statystyki.kontaRodzicow.zKontem} z ${statystyki.kontaRodzicow.zawodnikow} zawodników`}
              icon={Users}
              color="purple"
            />
          </>
        ) : (
          <>
            <Kafelek
              label="Poniżej 70%"
              value={statystyki.ponizej70}
              sub="Kliknij, by filtrować ranking"
              icon={AlertTriangle}
              color="red"
              onClick={przelaczPonizej70}
              aktywny={tylkoPonizej70}
            />
            <Kafelek
              label="Bez wpisów"
              value={statystyki.listyZalegle.length}
              sub="Nieuzupełnione listy"
              icon={CalendarIcon}
              color="purple"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <WykresTrendu
            slupki={slupki}
            tytul={tytulWykresu}
            podtytul={`${okres.pelnaEtykieta}${
              czyKlub && !wybranaDruzynaId ? ' · cały klub' : ''
            }`}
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

        <div className="min-w-0 space-y-5 lg:col-span-1">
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
            <div className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md">
              <div className="mb-1 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-ok" strokeWidth={2.5} aria-hidden />
                <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
                  Rozkład obecności
                </h3>
              </div>
              <p className="mb-4 text-xs text-fg-muted">
                {statystyki.wpisy} wpisów z {statystyki.listyUzupelnione} zajęć ·{' '}
                {okres.etykieta}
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
              className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md"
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

type KafelekProps = {
  label: string;
  value: string | number;
  sub: string;
  icon: LucideIcon;
  color: 'green' | 'blue' | 'purple' | 'red';
  onClick?: () => void;
  aktywny?: boolean;
};

function Kafelek({ label, value, sub, icon: Icon, color, onClick, aktywny }: KafelekProps) {
  const style = {
    green:
      'from-green-500/20 to-green-700/10 border-green-400/30 text-ok bg-green-500/20 border-green-400/40',
    blue:
      'from-blue-500/20 to-blue-700/10 border-blue-400/30 text-info bg-blue-500/20 border-blue-400/40',
    purple:
      'from-purple-500/20 to-purple-700/10 border-purple-400/30 text-fun bg-purple-500/20 border-purple-400/40',
    red: 'from-red-500/20 to-red-700/10 border-red-400/30 text-danger bg-red-500/20 border-red-400/40',
  }[color].split(' ');

  const zawartosc = (
    <>
      <div className="mb-1 flex items-center gap-1.5">
        <div
          className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md ${style[4]} border ${style[5]}`}
        >
          <Icon className={`h-3 w-3 ${style[3]}`} strokeWidth={2.5} aria-hidden />
        </div>
        <div className="truncate text-[9px] font-bold uppercase tracking-wider text-fg-muted">
          {label}
        </div>
      </div>
      <div className="text-lg font-black leading-none tabular-nums text-fg md:text-xl">
        {value}
      </div>
      <div className="mt-0.5 truncate text-[9px] leading-tight text-fg-muted">{sub}</div>
    </>
  );

  const klasa = `rounded-xl border px-2.5 py-2 text-left shadow-sm shadow-black/20 lg:rounded-lg lg:px-3 lg:py-2.5 bg-gradient-to-br ${style[0]} ${style[1]} ${style[2]}${
    aktywny ? ' ring-2 ring-danger/60' : ''
  }`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={aktywny}
        className={`${klasa} min-h-11 transition-all hover:brightness-110`}
      >
        {zawartosc}
      </button>
    );
  }

  return <div className={klasa}>{zawartosc}</div>;
}
