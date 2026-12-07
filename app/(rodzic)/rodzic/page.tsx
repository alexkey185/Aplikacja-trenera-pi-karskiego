import Link from 'next/link';
import {
  Activity,
  CalendarDays,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  MapPin,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { getAuthUser } from '@/lib/auth';
import { getRodzicPanel } from '@/lib/rodzic';
import { formatDataKrotka, isEventStartPassed } from '@/lib/dates';
import { getDecyzjeRodzica } from '@/lib/powiadomienia-liczniki';
import { opisZakresu, formatDzien } from '@/lib/powiadomienia-tresci';
import { POWOD_LABEL } from '@/lib/nieobecnosci';
import { emailSkonfigurowany } from '@/lib/email';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { PushToggle } from '@/components/PushToggle';
import { OznaczOdczytane } from '@/components/OznaczOdczytane';
import { ObecnoscSzybka } from './ObecnoscSzybka';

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

export default async function RodzicPage() {
  const [user, panel, decyzje] = await Promise.all([
    getAuthUser(),
    getRodzicPanel(),
    getDecyzjeRodzica(),
  ]);
  const imie = typeof user?.user_metadata.imie === 'string' ? user.user_metadata.imie.trim() : '';
  const { dzieci, wydarzenia } = panel;

  return (
    <div className="w-full">
      <div className="mb-6 animate-fadeIn">
        <h1 className="text-2xl font-bold leading-tight text-fg drop-shadow-lg md:text-3xl">
          Cześć{imie ? `, ${imie}` : ''}!
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Tu zobaczysz swoje dzieci, ich frekwencję i najbliższe wydarzenia.
        </p>
      </div>

      {/* Decyzje trenera — pierwsze, co rodzic powinien zobaczyć po wejściu. */}
      {dzieci.length > 0 && decyzje.decyzje.length > 0 && (
        <section className="mb-6 animate-fadeIn">
          <div className="mb-3 flex items-center gap-2">
            <ClipboardCheck className="h-3.5 w-3.5 text-ok" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
              Decyzje trenera
            </h2>
            {decyzje.nowe > 0 && (
              <span className="rounded-full border border-yellow-400/40 bg-yellow-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warn-soft">
                {decyzje.nowe} nowe
              </span>
            )}
          </div>
          <ul className="space-y-2">
            {decyzje.decyzje.map((decyzja) => {
              const zaakceptowana = decyzja.status === 'zaakceptowane';
              return (
                <li
                  key={decyzja.id}
                  className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg shadow-black/30 ${
                    decyzja.nowa
                      ? 'border-yellow-400/40 bg-yellow-500/[0.07]'
                      : 'border-line bg-surface-1/80'
                  }`}
                >
                  {zaakceptowana ? (
                    <CircleCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-ok" />
                  ) : (
                    <CircleX className="mt-0.5 h-5 w-5 flex-shrink-0 text-danger" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/rodzic/dziecko/${decyzja.zawodnikId}`}
                      className="truncate text-sm font-semibold text-fg hover:underline"
                    >
                      {decyzja.zawodnik}
                    </Link>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      {zaakceptowana ? 'Zaakceptowano' : 'Odrzucono'} ·{' '}
                      {opisZakresu(decyzja.dataOd, decyzja.dataDo)} ·{' '}
                      {POWOD_LABEL[decyzja.powod] ?? 'Inne'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-fg-faint">
                      Decyzja z {formatDzien(decyzja.rozpatrzonoAt.slice(0, 10))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {dzieci.length === 0 ? (
        <section className="relative overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-8 text-center shadow-2xl shadow-black/60 animate-fadeIn">
          <div className="absolute top-0 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-green-500/20 blur-3xl" />
          <div className="relative">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-line bg-surface-2/70">
              <Users className="h-8 w-8 text-ok" strokeWidth={1.5} />
            </div>
            <h2 className="mb-2 text-lg font-bold text-fg">Brak powiązanych dzieci</h2>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-fg-muted">
              Poproś trenera o link zaproszenia dla rodzica. Po jego otwarciu i zalogowaniu
              konto zostanie automatycznie powiązane z kartą zawodnika.
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="mb-6 animate-fadeIn">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-ok" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
                {dzieci.length === 1 ? 'Twoje dziecko' : 'Twoje dzieci'}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {dzieci.map((dziecko) => {
                const gradient = KOLORY[dziecko.druzynaKolor] ?? KOLORY.green;
                const frekwencja = dziecko.frekwencja;
                return (
                  <Link
                    key={dziecko.id}
                    href={`/rodzic/dziecko/${dziecko.id}`}
                    aria-label={`Karta zawodnika ${dziecko.imie} ${dziecko.nazwisko}`}
                    className="group relative block overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md transition-colors hover:border-green-500/40 hover:bg-surface-1"
                  >
                    <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-3xl" />
                    <div className="relative flex items-start gap-4">
                      <div className="relative flex-shrink-0">
                        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${gradient} opacity-60 blur-lg`} />
                        <div className={`relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-xl font-bold text-fg shadow-2xl`}>
                          {dziecko.numer ?? '—'}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-lg font-bold leading-tight text-fg">
                          {dziecko.imie} {dziecko.nazwisko}
                        </h3>
                        <p className="mt-1 truncate text-xs text-fg-muted">{dziecko.druzynaNazwa}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {dziecko.pozycja && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-green-400/40 bg-green-500/20 px-2 py-0.5 text-[10px] font-medium text-ok-soft">
                              <Activity className="h-3 w-3" /> {dziecko.pozycja}
                            </span>
                          )}
                          {dziecko.rocznik && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-yellow-400/40 bg-yellow-500/20 px-2 py-0.5 text-[10px] font-medium text-warn-soft">
                              <Trophy className="h-3 w-3" /> {dziecko.rocznik}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="relative mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-widest text-fg-muted">Frekwencja</div>
                        <div className="text-sm text-fg-soft">
                          {frekwencja.total > 0
                            ? `${frekwencja.obecny + frekwencja.spozniony} z ${frekwencja.total} zajęć`
                            : 'Brak danych'}
                        </div>
                      </div>
                      <div
                        className={`text-2xl font-bold ${
                          frekwencja.procent >= 80
                            ? 'text-ok'
                            : frekwencja.procent >= 60
                              ? 'text-warn'
                              : 'text-danger'
                        }`}
                      >
                        {frekwencja.total > 0 ? `${frekwencja.procent}%` : '—'}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
          <section className="animate-fadeIn">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="h-3.5 w-3.5 text-ok" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
                Najbliższe wydarzenia
              </h2>
            </div>
            {wydarzenia.length === 0 ? (
              <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-5 text-sm text-fg-muted">
                Trener nie zaplanował jeszcze żadnych zajęć.
              </p>
            ) : (
              <ul className="space-y-2">
                {wydarzenia.map((wydarzenie) => {
                  const znacznik = znacznikDnia(wydarzenie.data, wydarzenie.godzina);
                  // Po rozpoczęciu zajęć zgłoszenie i tak zostanie odrzucone
                  // przez akcję — nie pokazujemy wtedy martwych przycisków.
                  const moznaZglosic = !isEventStartPassed(
                    wydarzenie.data,
                    wydarzenie.godzina,
                  );
                  return (
                  <li
                    key={wydarzenie.id}
                    className={`rounded-2xl border px-4 py-3 shadow-lg shadow-black/30 ${
                      znacznik?.pilny
                        ? 'border-green-500/50 bg-green-500/[0.07]'
                        : 'border-line bg-surface-1/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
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
                            <span className="font-normal text-fg-muted"> vs {wydarzenie.przeciwnik}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-fg-muted">
                          <span className="capitalize">{formatDataKrotka(wydarzenie.data)}</span>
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
                          <span className="truncate text-fg-faint">{wydarzenie.druzynaNazwa}</span>
                        </div>
                      </div>
                    </div>

                    {/* Obecność oznaczana od razu tutaj — bez wchodzenia w kartę
                        dziecka. Przy dwójce dzieci z tej samej drużyny każde ma
                        własny komplet przycisków podpisany imieniem. */}
                    {wydarzenie.dzieci.length > 0 && (
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        {wydarzenie.dzieci.map((dziecko) => (
                          <div
                            key={dziecko.zawodnikId}
                            role="group"
                            aria-label={`Obecność: ${dziecko.imie}`}
                            className="flex min-w-0 flex-1 flex-col gap-1"
                          >
                            {wydarzenie.dzieci.length > 1 && (
                              <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                                {dziecko.imie}
                              </span>
                            )}
                            <ObecnoscSzybka
                              zawodnikId={dziecko.zawodnikId}
                              treningId={wydarzenie.id}
                              imie={dziecko.imie}
                              zgloszenieId={dziecko.zgloszenieId}
                              status={dziecko.status}
                              moznaZglosic={moznaZglosic}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="mt-6 animate-fadeIn">
            <PushToggle emailWlaczony={emailSkonfigurowany()} />
          </section>
        </>
      )}
      {/* Zerowanie plakietki „nowe decyzje” po wejściu w panel. */}
      <OznaczOdczytane obszar="rodzic" />
    </div>
  );
}
