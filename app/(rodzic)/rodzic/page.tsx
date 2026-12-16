import Image from 'next/image';
import Link from 'next/link';
import { Activity, CalendarDays, MapPin, Sparkles, Trophy, Users } from 'lucide-react';
import { getRodzicPanel } from '@/lib/rodzic';
import { formatDzienGodzinaPL, isEventStartPassed } from '@/lib/dates';
import { inicjalyZawodnika } from '@/lib/inicjaly';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { linkDoMapy } from '@/lib/mapa';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import { AutoOdswiez } from '@/components/AutoOdswiez';
import { ObecnoscSzybka } from './ObecnoscSzybka';
import { DokonczZaproszenie } from './DokonczZaproszenie';
import { getNiedokonczoneZaproszenie } from './niedokonczone-zaproszenie';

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

/**
 * Kolor kafelka typu wydarzenia — ten sam podział, co na pulpicie trenera:
 * trening na zielono, mecz na żółto, sparing na pomarańczowo, turniej na
 * niebiesko. Ikona (a nie skrót „MEC”) niesie informację o typie.
 */
const STYL_TYPU: Record<string, { ramka: string; ikona: string }> = {
  trening: { ramka: 'border-ok/40 bg-ok/10', ikona: 'text-ok' },
  mecz: { ramka: 'border-warn/40 bg-warn/10', ikona: 'text-warn' },
  sparing: { ramka: 'border-fun/40 bg-fun/10', ikona: 'text-fun' },
  turniej: { ramka: 'border-info/40 bg-info/10', ikona: 'text-info' },
};

export default async function RodzicPage() {
  const panel = await getRodzicPanel();
  const { dzieci, wydarzenia } = panel;

  // Herb klubu obok powitania: unikalne, niepuste `logo_url` drużyn dzieci
  // (rodzeństwo w tym samym klubie dzieli jeden plik). Na wąskim ekranie
  // pokazujemy główny herb pierwszego dziecka — drugi kafelek ściskałby
  // podtytuł i łamał „Cześć!” na 360 px.
  const herbyKlubow = new Map<string, { url: string; nazwaKlubu: string }>();
  for (const dziecko of dzieci) {
    if (dziecko.druzynaLogoUrl && !herbyKlubow.has(dziecko.druzynaLogoUrl)) {
      herbyKlubow.set(dziecko.druzynaLogoUrl, {
        url: dziecko.druzynaLogoUrl,
        nazwaKlubu: dziecko.druzynaNazwa,
      });
    }
  }
  const herbKlubu = herbyKlubow.values().next().value ?? null;

  // Rodzic, który przerwał rejestrację przed ostatnim kliknięciem, trafiał tutaj
  // na „poproś trenera o nowy link” — choć token zaproszenia nadal siedzi
  // w metadanych jego konta i sam link często działa. Pytamy o to tylko wtedy,
  // gdy naprawdę nie ma podpiętego dziecka (jeden zbędny request mniej).
  const niedokonczone = dzieci.length === 0 ? await getNiedokonczoneZaproszenie() : null;

  return (
    <div className="w-full">
      <div className="mb-5 flex animate-fadeIn items-start justify-between gap-3 sm:mb-6">
        <div className="min-w-0 flex-1">
          {/* Powitanie BEZ imienia — konta rodziców często zapisują w profilu
              „tata”/„mama” zamiast imienia i pulpit witał wtedy „Cześć, tata!”. */}
          <h1 className="text-2xl font-bold leading-tight text-fg drop-shadow-lg md:text-3xl">
            Cześć!
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Tu zobaczysz swoje dzieci, ich frekwencję i najbliższe wydarzenia.
          </p>
        </div>
        {/* Herb wypełnia cały kafelek od krawędzi do krawędzi — bez ramki,
            tła i paddingu. Gdy klub nie ma logo, slot w ogóle nie powstaje
            (napis `talent.` jest już w pasku nad powitaniem). */}
        {herbKlubu && (
          <div className="h-[60px] w-[60px] shrink-0 overflow-hidden rounded-2xl">
            <Image
              src={herbKlubu.url}
              alt={`Herb klubu ${herbKlubu.nazwaKlubu}`}
              width={60}
              height={60}
              className="block h-full w-full object-cover"
            />
          </div>
        )}
      </div>

      {dzieci.length === 0 ? (
        <>
          {niedokonczone && <DokonczZaproszenie zaproszenie={niedokonczone} />}
          <section className="relative overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-6 text-center shadow-2xl shadow-black/60 animate-fadeIn sm:p-8">
            <div className="absolute top-0 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-green-500/20 blur-3xl" />
            <div className="relative">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl border border-line bg-surface-2/70">
                <Users className="h-8 w-8 text-ok" strokeWidth={1.5} />
              </div>
              <h2 className="mb-2 text-lg font-bold text-fg">Brak powiązanych dzieci</h2>
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-fg-muted">
                {niedokonczone
                  ? 'Twoje konto nie jest jeszcze połączone z kartą zawodnika. Kliknij „Dokończ łączenie” powyżej — zaproszenie jest nadal ważne.'
                  : 'Poproś trenera o link zaproszenia dla rodzica. Po jego otwarciu i zalogowaniu konto zostanie automatycznie powiązane z kartą zawodnika.'}
              </p>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="mb-5 animate-fadeIn sm:mb-6">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-ok" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
                {dzieci.length === 1 ? 'Twoje dziecko' : 'Twoje dzieci'}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
              {dzieci.map((dziecko) => {
                const gradient = KOLORY[dziecko.druzynaKolor] ?? KOLORY.green;
                const frekwencja = dziecko.frekwencja;
                const inicjaly = inicjalyZawodnika(dziecko.imie, dziecko.nazwisko);
                return (
                  <Link
                    key={dziecko.id}
                    href={`/rodzic/dziecko/${dziecko.id}`}
                    aria-label={`Karta zawodnika ${dziecko.imie} ${dziecko.nazwisko}`}
                    className="group relative block overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl shadow-black/60 backdrop-blur-md transition-colors hover:border-green-500/40 hover:bg-surface-1 sm:p-5"
                  >
                    <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-3xl" />
                    <div className="relative flex items-start gap-4">
                      <div className="relative flex-shrink-0">
                        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${gradient} opacity-60 blur-lg`} />
                        <div className={`relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-xl font-bold text-fg shadow-2xl`}>
                          {/* Numer z koszulki, a gdy go nie ma — inicjały.
                              Sam myślnik czytał się jak brakująca ikona. */}
                          {dziecko.numer != null ? (
                            <span className="tabular-nums">{dziecko.numer}</span>
                          ) : (
                            <span className="tracking-wide">{inicjaly}</span>
                          )}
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

                    <div className="relative mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-widest text-fg-muted">Frekwencja</div>
                        <div className="text-sm text-fg-soft">
                          {frekwencja.total > 0
                            ? `${frekwencja.obecny} z ${frekwencja.total} zajęć`
                            : 'Brak danych'}
                        </div>
                      </div>
                      {/* Brak danych to nie alarm: szary myślnik zamiast
                          czerwonego, który czytał się jak „bardzo źle”. */}
                      <div
                        className={`text-2xl font-bold ${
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
                  // Rodzic jedzie na miejsce pierwszy raz — link do Map oszczędza
                  // przepisywania adresu na telefonie (`null` = brak miejsca).
                  const linkMapy = linkDoMapy(wydarzenie.miejsce);
                  // Styl B: dzisiejsza karta ma neutralne tło jak pozostałe —
                  // wyróżnia ją zielona ramka, pigułka DZIŚ i akcent ikony typu.
                  // Pełne zielone tło gryzło się z czerwonym „Nieobecny”
                  // i żółtymi pigułkami powodów.
                  const dzisiejsze = znacznik?.pilny === true;
                  const stylTypu = STYL_TYPU[wydarzenie.typ] ?? STYL_TYPU.trening;
                  return (
                  <li
                    key={wydarzenie.id}
                    className={`rounded-2xl px-3.5 py-3 shadow-lg shadow-black/30 sm:px-4 ${
                      dzisiejsze
                        ? 'border-2 border-ok/65 bg-surface-1'
                        : 'border border-line bg-surface-1'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Kafelek z ikoną typu zamiast trójliterowego skrótu.
                          „MEC 18:00” w kwadracie nic nie mówił rodzicowi,
                          a godzinę i tak trzeba było zestawiać z datą z
                          osobnego wiersza. Ikona mówi to samo bez skrótów,
                          a zwolnione miejsce dostaje pełna data z godziną. */}
                      <div
                        aria-hidden="true"
                        className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border ${
                          dzisiejsze ? 'border-ok/45 bg-ok/10' : stylTypu.ramka
                        }`}
                      >
                        <IkonaTypu
                          typ={wydarzenie.typ}
                          className={`h-5 w-5 ${dzisiejsze ? 'text-ok' : stylTypu.ikona}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold leading-snug text-fg">
                          {TYP_LABEL[wydarzenie.typ] ?? wydarzenie.typ}
                          {wydarzenie.przeciwnik && (
                            <span className="font-normal text-fg-muted"> vs {wydarzenie.przeciwnik}</span>
                          )}
                        </div>
                        {/* Data i godzina stoją obok siebie — jedno spojrzenie
                            wystarcza, żeby wiedzieć kiedy i o której. */}
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-fg-soft">
                            <CalendarDays
                              aria-hidden="true"
                              className="h-3.5 w-3.5 flex-shrink-0 text-ok"
                            />
                            {formatDzienGodzinaPL(wydarzenie.data, wydarzenie.godzina)}
                          </span>
                          {znacznik && (
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest ${
                                znacznik.pilny
                                  ? 'border-ok-pill-line bg-ok-pill-bg text-ok-strong'
                                  : 'border-line bg-overlay-1 text-fg-muted'
                              }`}
                            >
                              {znacznik.etykieta}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-fg-muted">
                          {linkMapy ? (
                            <a
                              href={linkMapy}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-1 underline decoration-fg-faint decoration-dotted underline-offset-2 transition-colors hover:text-fg"
                              title="Otwórz miejsce w Mapach Google"
                            >
                              <MapPin aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{wydarzenie.miejsce}</span>
                              <span className="sr-only">(otwiera Mapy Google)</span>
                            </a>
                          ) : (
                            wydarzenie.miejsce && (
                              <span className="inline-flex min-w-0 items-center gap-1">
                                <MapPin aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                                <span className="truncate">{wydarzenie.miejsce}</span>
                              </span>
                            )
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
                              status={dziecko.status}
                              powod={dziecko.powod}
                              moznaZglosic={moznaZglosic}
                              widoczny={dziecko.widoczny}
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
        </>
      )}

      {/* Odświeżanie stoi na dole, a nie w nagłówku: nie zabiera miejsca
          powitaniu na wąskim telefonie, a po przewinięciu listy przycisk jest
          tam, gdzie kciuk. Automat co 20 s i tak pracuje w tle (patrz
          `AutoOdswiez`), więc przycisk jest tylko „chcę pewność teraz”. */}
      <div className="mt-6 flex justify-end">
        <AutoOdswiez />
      </div>
    </div>
  );
}
