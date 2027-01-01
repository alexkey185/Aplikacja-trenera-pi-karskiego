import Link from 'next/link';
import { headers } from 'next/headers';
import { Activity, CalendarDays, FileDown, MapPin, Sparkles, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { daneProfilu } from '@/lib/profil';
import { getRodzicPanel } from '@/lib/rodzic';
import { NAGLOWEK_WARMUP_WEWNETRZNY, czyWartoscWarmup } from '@/lib/warmup';
import { obudzBazeWarmup } from '@/lib/warmup-baza';
import { formatDzienGodzinaPL, isEventStartPassed } from '@/lib/dates';
import { inicjalyZawodnika } from '@/lib/inicjaly';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { linkDoMapy } from '@/lib/mapa';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import { NotatkaWydarzenia } from '@/components/NotatkaWydarzenia';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import { OgloszeniaRodzica } from '@/components/OgloszeniaRodzica';
import { AutoOdswiez } from '@/components/AutoOdswiez';
import { ObecnoscSzybka } from './ObecnoscSzybka';
import { DokonczZaproszenie } from './DokonczZaproszenie';
import { getNiedokonczoneZaproszenie } from './niedokonczone-zaproszenie';

const TYP_LABEL: Record<string, string> = {
  trening: 'Trening',
  trening_motoryczny: 'Trening motoryczny',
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
  // Motoryka: błękit z tokenów motywu — ten sam akcent co w kalendarzu trenera.
  trening_motoryczny: { ramka: 'border-motor/40 bg-motor/10', ikona: 'text-motor' },
  mecz: { ramka: 'border-warn/40 bg-warn/10', ikona: 'text-warn' },
  sparing: { ramka: 'border-fun/40 bg-fun/10', ikona: 'text-fun' },
  turniej: { ramka: 'border-info/40 bg-info/10', ikona: 'text-info' },
};

// Panel rodzica czyta sesję i RPC, więc nigdy nie może być cache'owany —
// także ścieżka warmup musi za każdym razem uderzyć w świeżą bazę.
export const dynamic = 'force-dynamic';

export default async function RodzicPage() {
  // Warmup z crona (patrz `lib/warmup.ts`): bez sesji, bez danych dziecka —
  // jedno minimalne zapytanie do bazy i minimalny komponent z `no-store`.
  if (czyWartoscWarmup((await headers()).get(NAGLOWEK_WARMUP_WEWNETRZNY))) {
    await obudzBazeWarmup();
    return (
      <div data-warmup="ok" className="p-4 text-sm text-fg">
        ok
      </div>
    );
  }

  const panel = await getRodzicPanel();
  const { dzieci, wydarzenia, ogloszenia } = panel;
  const wieleDruzyn = new Set(dzieci.map((dziecko) => dziecko.druzynaId)).size > 1;

  // Powitanie po imieniu, gdy rodzic je ma w profilu (to samo źródło co
  // formularz w Ustawieniach: `auth.users.raw_user_meta_data.imie`). Brak
  // imienia — także konto z samym „tata”/„mama” — wraca do „Cześć!”.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const imieRodzica = daneProfilu(user?.user_metadata ?? null).imie?.trim() ?? '';
  const powitanie = imieRodzica
    ? `Cześć, ${imieRodzica.charAt(0).toUpperCase()}${imieRodzica.slice(1)}!`
    : 'Cześć!';

  // Rodzic, który przerwał rejestrację przed ostatnim kliknięciem, trafiał tutaj
  // na „poproś trenera o nowy link” — choć token zaproszenia nadal siedzi
  // w metadanych jego konta i sam link często działa. Pytamy o to tylko wtedy,
  // gdy naprawdę nie ma podpiętego dziecka (jeden zbędny request mniej).
  const niedokonczone = dzieci.length === 0 ? await getNiedokonczoneZaproszenie() : null;

  return (
    <div className="w-full">
      <div className="mt-3 mb-5 animate-fadeIn sm:mb-6">
        {/* Powitanie: `Cześć, [Imię]!` gdy imię jest w profilu, inaczej `Cześć!`.
            Herb klubu stoi w górnym wierszu obok wordmarka `talent.`, więc
            powitanie zajmuje pełną szerokość ekranu. */}
        <h1 className="text-2xl font-bold leading-tight text-fg drop-shadow-lg md:text-3xl">
          {powitanie}
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Tu zobaczysz swoje dzieci, ich frekwencję i najbliższe wydarzenia.
        </p>
      </div>

      {dzieci.length === 0 ? (
        <>
          {niedokonczone && <DokonczZaproszenie zaproszenie={niedokonczone} />}
          <section className="relative overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-6 text-center shadow-xs animate-fadeIn sm:p-8">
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
          <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-6">
            <div className="animate-fadeIn lg:sticky lg:top-6">
              <section className="mb-5 lg:mb-0">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-ok" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
                {dzieci.length === 1 ? 'Twoje dziecko' : 'Twoje dzieci'}
              </h2>
            </div>
            <div className="space-y-3">
              {dzieci.map((dziecko) => {
                const frekwencja = dziecko.frekwencja;
                const inicjaly = inicjalyZawodnika(dziecko.imie, dziecko.nazwisko);
                return (
                  <Link
                    key={dziecko.id}
                    href={`/rodzic/dziecko/${dziecko.id}`}
                    aria-label={`Karta zawodnika ${dziecko.imie} ${dziecko.nazwisko}`}
                    className="group relative block overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-4 shadow-xs backdrop-blur-md transition-colors hover:border-green-500/40 hover:bg-surface-1 sm:p-5"
                  >
                    <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-3xl" />
                    <div className="relative flex items-start gap-4">
                      {/* Kwadrat z numerem (albo inicjałami) jest NEUTRALNY:
                          wcześniej nosił gradient koloru drużyny, a przy
                          czerwonej drużynie wyglądał jak ostrzeżenie obok
                          „Nieobecny”. Kolor drużyny zostaje tam, gdzie niesie
                          informację (kropki w kalendarzu, panel trenera) —
                          tutaj liczy się tylko numer. */}
                      <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-2 text-xl font-extrabold tabular-nums text-fg">
                        {/* Numer z koszulki, a gdy go nie ma — inicjały.
                            Sam myślnik czytał się jak brakująca ikona. */}
                        {dziecko.numer != null ? (
                          <span>{dziecko.numer}</span>
                        ) : (
                          <span className="tracking-wide">{inicjaly}</span>
                        )}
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
                              <CalendarDays className="h-3 w-3" /> {dziecko.rocznik}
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
            {/* Desktop: kompaktowa karta ogłoszeń w lewej kolumnie, pod kartą
                dziecka. Na telefonie tę rolę przejmuje jednoliniowy pasek
                niżej — na 360 px lista ogłoszeń spychała dzisiejsze zajęcia
                poza pierwszy widok. Brak aktywnych ogłoszeń = nic nie
                renderujemy (żadnej pustej ramki). */}
            <div className="mt-5 hidden lg:block">
              <OgloszeniaRodzica
                ogloszenia={ogloszenia}
                pokazDruzyna={wieleDruzyn}
                wariant="karta"
              />
            </div>
            </div>
            <div className="min-w-0">
          {/* Telefon: jeden wiersz z najnowszym ogłoszeniem, klikalny w pełną
              listę (arkusz dolny). */}
          <div className="lg:hidden">
            <OgloszeniaRodzica
              ogloszenia={ogloszenia}
              pokazDruzyna={wieleDruzyn}
              wariant="pasek"
            />
          </div>
          <section className="animate-fadeIn">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-ok" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
                  Najbliższe wydarzenia
                </h2>
              </div>
              {/* Plan tygodnia do wydruku / PDF — przy sekcji najbliższych
                  zajęć, a nie w górnym nagłówku: na telefonie nagłówek ma
                  zostać samym powitaniem. `flex-wrap` w wierszu sprawia, że na
                  360 px link spada pod nagłówek zamiast go rozpychać. */}
              <Link
                href="/rodzic/kalendarz/eksport"
                className="ml-auto inline-flex min-h-[44px] touch-manipulation items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
              >
                <FileDown className="h-4 w-4 shrink-0 text-ok" aria-hidden />
                Plan tygodnia (PDF / Druk)
              </Link>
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
                  // Odwołane zajęcia to ta sama sytuacja: akcja `ustawDeklaracje`
                  // odrzuca zapis, więc przyciski byłyby tylko pułapką.
                  const moznaZglosic =
                    !wydarzenie.odwolany &&
                    !isEventStartPassed(wydarzenie.data, wydarzenie.godzina);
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
                    className={`rounded-2xl px-3.5 py-3 shadow-xs sm:px-4 ${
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
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <div
                            className={`min-w-0 truncate text-[15px] font-semibold leading-snug ${
                              wydarzenie.odwolany ? 'text-fg-muted line-through' : 'text-fg'
                            }`}
                          >
                            {TYP_LABEL[wydarzenie.typ] ?? wydarzenie.typ}
                            {wydarzenie.przeciwnik && (
                              <span className="font-normal text-fg-muted"> vs {wydarzenie.przeciwnik}</span>
                            )}
                          </div>
                          {wydarzenie.odwolany && <PlakietkaOdwolane />}
                        </div>
                        {wydarzenie.odwolany && (
                          <p className="mt-1 text-[11px] leading-tight text-danger">
                            {wydarzenie.powodOdwolania
                              ? `Powód odwołania: ${wydarzenie.powodOdwolania}`
                              : 'Zajęcia odwołane przez trenera.'}
                          </p>
                        )}
                        {/* Data i godzina stoją obok siebie — jedno spojrzenie
                            wystarcza, żeby wiedzieć kiedy i o której. Gdy trener
                            ustawił czas trwania, w miejscu godziny startu stoi
                            przedział („17:00–18:30”) — bez dodatkowej pigułki. */}
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold tabular-nums text-fg-soft">
                            <CalendarDays
                              aria-hidden="true"
                              className="h-3.5 w-3.5 flex-shrink-0 text-ok"
                            />
                            {formatDzienGodzinaPL(
                              wydarzenie.data,
                              wydarzenie.godzina,
                              wydarzenie.czasTrwaniaMin,
                            )}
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
                          {wieleDruzyn && (
                            <span className="truncate text-fg-faint">{wydarzenie.druzynaNazwa}</span>
                          )}
                        </div>
                        {/* Informacja od trenera (`treningi.notatki`) — np.
                            zbiórka 17:30. Ten sam blok co na karcie dziecka
                            i w kalendarzu (`NotatkaWydarzenia`). */}
                        <NotatkaWydarzenia notatki={wydarzenie.notatki} className="mt-2" />
                      </div>
                    </div>

                    {/* Obecność oznaczana od razu tutaj — bez wchodzenia w kartę
                        dziecka. Przy dwójce dzieci z tej samej drużyny każde ma
                        własny komplet przycisków podpisany imieniem. */}
                    {wydarzenie.dzieci.length > 0 && !wydarzenie.odwolany && (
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
            </div>
          </div>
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
