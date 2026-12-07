import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Clock,
  FileCheck2,
  Mail,
  MapPin,
  Trophy,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { getDzieckoSzczegoly } from '@/lib/rodzic';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { getKontaktTrenera } from '@/lib/trener-kontakt';
import { formatDataKrotka, formatPelnePL } from '@/lib/dates';
import {
  POWOD_LABEL,
  STATUS_NIEOBECNOSCI_KLASA,
  STATUS_NIEOBECNOSCI_LABEL,
} from '@/lib/nieobecnosci';
import { AnulujNieobecnosc, ZglosNieobecnosc } from './NieobecnoscAkcje';

const KOLORY: Record<string, string> = {
  green: 'from-green-400 to-green-700',
  blue: 'from-blue-400 to-blue-700',
  purple: 'from-purple-400 to-purple-700',
  orange: 'from-orange-400 to-orange-700',
  red: 'from-red-400 to-red-700',
  yellow: 'from-yellow-400 to-yellow-700',
  pink: 'from-pink-400 to-pink-700',
  slate: 'from-fg-muted to-surface-3',
};

const TYP_LABEL: Record<string, string> = {
  trening: 'Trening',
  mecz: 'Mecz',
  sparing: 'Sparing',
  turniej: 'Turniej',
};

const STATUSY: Record<string, { label: string; klasa: string; ikona: LucideIcon }> = {
  obecny: {
    label: 'Obecny',
    klasa: 'border-green-400/40 bg-green-500/20 text-ok-soft',
    ikona: CheckCircle2,
  },
  spozniony: {
    label: 'Spóźniony',
    klasa: 'border-yellow-400/40 bg-yellow-500/20 text-warn-soft',
    ikona: Clock,
  },
  nieobecny: {
    label: 'Nieobecny',
    klasa: 'border-red-400/40 bg-red-500/20 text-danger-soft',
    ikona: XCircle,
  },
  usprawiedliwiony: {
    label: 'Usprawiedliwiony',
    klasa: 'border-blue-400/40 bg-blue-500/20 text-info-strong',
    ikona: FileCheck2,
  },
};

const POZIOMY_FREKWENCJI = [
  { klucz: 'obecny', label: 'Obecny', klasa: 'text-ok' },
  { klucz: 'spozniony', label: 'Spóźniony', klasa: 'text-warn' },
  { klucz: 'nieobecny', label: 'Nieobecny', klasa: 'text-danger' },
  { klucz: 'usprawiedliwiony', label: 'Uspraw.', klasa: 'text-fg-soft' },
] as const;

export default async function KartaDziecka({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) notFound();

  const dane = await getDzieckoSzczegoly(idNum);
  if (!dane) notFound();

  const { dziecko, historia, nieobecnosci, nadchodzace } = dane;
  const frekwencja = dziecko.frekwencja;
  const gradient = KOLORY[dziecko.druzynaKolor] ?? KOLORY.green;

  // E-mail trenera nie jest widoczny przez RLS dla rodzica — patrz
  // komentarz w `lib/trener-kontakt.ts`. Brak kontaktu = brak sekcji.
  const kontaktTrenera = await getKontaktTrenera(dziecko.druzynaId);

  // Zgłoszenia blokujące ponowne zgłoszenie nieobecności na te same zajęcia.
  const aktywne = nieobecnosci.filter((zgloszenie) => zgloszenie.status !== 'odrzucone');
  const zgloszenieDla = (treningId: number) =>
    aktywne.find((zgloszenie) => zgloszenie.treningId === treningId) ?? null;

  return (
    <div className="w-full">
      <header className="mb-5 flex items-center gap-3 animate-fadeIn">
        <Link
          href="/rodzic"
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg transition-colors hover:bg-surface-1"
          aria-label="Wróć do panelu rodzica"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold leading-tight text-fg drop-shadow-lg">
            {dziecko.imie} {dziecko.nazwisko}
          </h1>
          <p className="truncate text-xs text-fg-muted">{dziecko.druzynaNazwa}</p>
        </div>
      </header>

      <section className="relative mb-5 overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 animate-fadeIn">
        <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-3xl" />
        <div className="relative flex items-start gap-4">
          <div className="relative flex-shrink-0">
            <div
              className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${gradient} opacity-60 blur-lg`}
            />
            <div
              className={`relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-2xl font-bold text-fg shadow-2xl`}
            >
              {dziecko.numer ?? '—'}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {dziecko.pozycja && (
                <span className="inline-flex items-center gap-1 rounded-full border border-green-400/40 bg-green-500/20 px-2 py-0.5 text-[10px] font-medium text-ok-soft">
                  <Activity className="h-3 w-3" /> {dziecko.pozycja}
                </span>
              )}
              {dziecko.rocznik && (
                <span className="inline-flex items-center gap-1 rounded-full border border-yellow-400/40 bg-yellow-500/20 px-2 py-0.5 text-[10px] font-medium text-warn-soft">
                  <Trophy className="h-3 w-3" /> rocznik {dziecko.rocznik}
                </span>
              )}
            </div>

            <div className="mt-3 flex items-end justify-between gap-3 rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-fg-muted">Frekwencja</div>
                <div className="text-sm text-fg-soft">
                  {frekwencja.total > 0
                    ? `${frekwencja.obecny + frekwencja.spozniony} z ${frekwencja.total} zajęć`
                    : 'Brak danych'}
                </div>
              </div>
              <div
                className={`text-3xl font-bold ${
                  frekwencja.total === 0
                    ? 'text-fg-muted'
                    : frekwencja.procent >= 80
                      ? 'text-ok'
                      : frekwencja.procent >= 60
                        ? 'text-warn'
                        : 'text-danger'
                }`}
              >
                {frekwencja.total > 0 ? `${frekwencja.procent}%` : '—'}
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {POZIOMY_FREKWENCJI.map((poziom) => (
            <div
              key={poziom.klucz}
              className="rounded-xl border border-line bg-overlay-1 px-3 py-2 text-center"
            >
              <div className={`text-lg font-bold ${poziom.klasa}`}>{frekwencja[poziom.klucz]}</div>
              <div className="text-[10px] uppercase tracking-widest text-fg-muted">
                {poziom.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-6 animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 text-ok" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Najbliższe zajęcia
          </h2>
        </div>

        {nadchodzace.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-5 text-sm text-fg-muted">
            Trener nie zaplanował jeszcze żadnych zajęć.
          </p>
        ) : (
          <ul className="space-y-2">
            {nadchodzace.map((wydarzenie) => {
              const zgloszenie = zgloszenieDla(wydarzenie.id);
              const znacznik = znacznikDnia(wydarzenie.data, wydarzenie.godzina);
              return (
                <li
                  key={wydarzenie.id}
                  className={`rounded-2xl border px-4 py-3 shadow-lg shadow-black/30 ${
                    znacznik?.pilny
                      ? 'border-green-500/50 bg-green-500/[0.07]'
                      : 'border-line bg-surface-1/80'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1">
                      <span className="text-[10px] font-bold uppercase text-ok">
                        {(TYP_LABEL[wydarzenie.typ] ?? 'Wyd').slice(0, 3)}
                      </span>
                      <span className="text-[10px] text-fg-muted">
                        {wydarzenie.godzina.slice(0, 5)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-fg">
                        {TYP_LABEL[wydarzenie.typ] ?? wydarzenie.typ}
                        {wydarzenie.przeciwnik && (
                          <span className="font-normal text-fg-muted">
                            {' '}
                            vs {wydarzenie.przeciwnik}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-fg-muted">
                        <span className="capitalize">{formatPelnePL(wydarzenie.data)}</span>
                        {znacznik && (
                          <span
                            className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                              znacznik.pilny
                                ? 'border-green-400/40 bg-green-500/20 text-ok-soft'
                                : 'border-line bg-overlay-1 text-fg-muted'
                            }`}
                          >
                            {znacznik.etykieta}
                          </span>
                        )}
                        {wydarzenie.miejsce && (
                          <span className="inline-flex min-w-0 items-center gap-1">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{wydarzenie.miejsce}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {zgloszenie ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_NIEOBECNOSCI_KLASA[zgloszenie.status]}`}
                      >
                        <CalendarX2 className="h-3 w-3" />
                        Nieobecność: {STATUS_NIEOBECNOSCI_LABEL[zgloszenie.status].toLowerCase()}
                      </span>
                      {zgloszenie.status === 'zgloszone' && (
                        <AnulujNieobecnosc id={zgloszenie.id} />
                      )}
                    </div>
                  ) : (
                    <ZglosNieobecnosc zawodnikId={dziecko.id} treningId={wydarzenie.id} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {kontaktTrenera && (
        <section className="mb-6 animate-fadeIn">
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-1/80 px-4 py-3 shadow-lg shadow-black/30">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1">
              <Mail className="h-5 w-5 text-ok" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] uppercase tracking-widest text-fg-muted">
                Kontakt do trenera
              </div>
              <div className="truncate text-sm font-semibold text-fg">{kontaktTrenera}</div>
            </div>
            <a
              href={`mailto:${kontaktTrenera}`}
              className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
            >
              <Mail className="h-3.5 w-3.5" />
              Napisz
            </a>
          </div>
        </section>
      )}

      <section className="mb-6 animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <CalendarX2 className="h-3.5 w-3.5 text-warn" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Zgłoszone nieobecności
          </h2>
        </div>

        {nieobecnosci.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-4 text-sm text-fg-muted">
            Brak zgłoszeń. Nieobecność możesz zgłosić najpóźniej do godziny rozpoczęcia zajęć.
          </p>
        ) : (
          <ul className="space-y-2">
            {nieobecnosci.map((zgloszenie) => (
              <li
                key={zgloszenie.id}
                className="rounded-2xl border border-line bg-surface-1/80 px-4 py-3 shadow-lg shadow-black/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold capitalize text-fg">
                      {zgloszenie.dataOd === zgloszenie.dataDo
                        ? formatDataKrotka(zgloszenie.dataOd)
                        : `${formatDataKrotka(zgloszenie.dataOd)} – ${formatDataKrotka(zgloszenie.dataDo)}`}
                    </div>
                    <div className="text-[11px] text-fg-muted">
                      {POWOD_LABEL[zgloszenie.powod] ?? 'Inne'}
                      {zgloszenie.komentarz ? ` · ${zgloszenie.komentarz}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_NIEOBECNOSCI_KLASA[zgloszenie.status]}`}
                    >
                      {STATUS_NIEOBECNOSCI_LABEL[zgloszenie.status]}
                    </span>
                    {zgloszenie.status === 'zgloszone' && <AnulujNieobecnosc id={zgloszenie.id} />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-fg-muted" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Historia obecności
          </h2>
        </div>

        {historia.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-4 text-sm text-fg-muted">
            Trener nie zapisał jeszcze frekwencji na żadnych zajęciach.
          </p>
        ) : (
          <>
            <ul className="space-y-2">
              {historia.slice(0, 15).map((wpis) => {
                const status = STATUSY[wpis.status] ?? {
                  label: wpis.status,
                  klasa: 'border-line bg-overlay-1 text-fg-muted',
                  ikona: Clock,
                };
                const Ikona = status.ikona;
                return (
                  <li
                    key={`${wpis.treningId}-${wpis.status}`}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-surface-1/70 px-4 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-fg">
                        {TYP_LABEL[wpis.typ] ?? wpis.typ}
                        {wpis.przeciwnik && (
                          <span className="font-normal text-fg-muted"> vs {wpis.przeciwnik}</span>
                        )}
                      </div>
                      <div className="text-[11px] capitalize text-fg-muted">
                        {formatDataKrotka(wpis.data)} · {wpis.godzina.slice(0, 5)}
                      </div>
                    </div>
                    <span
                      className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.klasa}`}
                    >
                      <Ikona className="h-3 w-3" />
                      {status.label}
                    </span>
                  </li>
                );
              })}
            </ul>
            {historia.length > 15 && (
              <p className="mt-2 text-center text-[11px] text-fg-muted">
                Pokazano 15 z {historia.length} zapisanych zajęć.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
