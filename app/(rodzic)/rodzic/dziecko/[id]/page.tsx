import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Trophy,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { getDzieckoSzczegoly } from '@/lib/rodzic';
import { znacznikDnia } from '@/lib/rodzic-czas';
import { getKontaktKadry, getKontaktTrenera } from '@/lib/trener-kontakt';
import { linkWhatsApp } from '@/lib/whatsapp';
import { formatDataKrotka, formatDzienMiesiacPL, isEventStartPassed } from '@/lib/dates';
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';
import { linkDoMapy } from '@/lib/mapa';
import { SKROT_TYPU_WYDARZENIA } from '@/lib/etykiety-wydarzen';
import { inicjalyZawodnika } from '@/lib/inicjaly';
import { ETYKIETA_OBECNOSCI, naStatusObecnosci } from '@/lib/statusy-obecnosci';
import {
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  etykietaPowoduNieobecnosci,
} from '@/lib/deklaracje';
import { AutoOdswiez } from '@/components/AutoOdswiez';
import { NotatkaWydarzenia } from '@/components/NotatkaWydarzenia';
import { ObecnoscSzybka } from '../../ObecnoscSzybka';

const TYP_LABEL: Record<string, string> = {
  trening: 'Trening',
  trening_motoryczny: 'Trening motoryczny',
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
  nieobecny: {
    label: 'Nieobecny',
    klasa: 'border-red-400/40 bg-red-500/20 text-danger-soft',
    ikona: XCircle,
  },
};

const POZIOMY_FREKWENCJI = [
  { klucz: 'obecny', label: 'Obecny', klasa: 'text-ok' },
  { klucz: 'nieobecny', label: 'Nieobecny', klasa: 'text-danger' },
] as const;

export default async function KartaDziecka({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) notFound();

  const dane = await getDzieckoSzczegoly(idNum);
  if (!dane) notFound();

  const { dziecko, historia, deklaracje, nadchodzace } = dane;
  const frekwencja = dziecko.frekwencja;
  // Awatar: numer z koszulki, a bez numeru — inicjały (wspólne z panelem
  // rodzica i kartą u trenera). Sam myślnik czytał się jak brakująca ikona.
  const inicjaly = inicjalyZawodnika(dziecko.imie, dziecko.nazwisko);

  // E-mail trenera nie jest widoczny przez RLS dla rodzica — patrz
  // komentarz w `lib/trener-kontakt.ts`. Brak kontaktu = brak sekcji.
  const kontaktTrenera = await getKontaktTrenera(dziecko.druzynaId);
  // Kontakt kadry z podziałem na role (trener / kierownik). Numery telefonów
  // pojawiają się tylko przy zgodzie `pokazuj_telefon_rodzicow = true`.
  const kontaktKadry = await getKontaktKadry(dziecko.druzynaId);

  // Deklaracja odpowiadająca konkretnym zajęciom (o ile rodzic już odpowiedział).
  const deklaracjaDla = (treningId: number) =>
    deklaracje.find((deklaracja) => deklaracja.treningId === treningId) ?? null;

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
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold leading-tight text-fg drop-shadow-lg">
            {dziecko.imie} {dziecko.nazwisko}
          </h1>
          <p className="truncate text-xs text-fg-muted">{dziecko.druzynaNazwa}</p>
        </div>
        {/* Trener zmienia obecność w trakcie zajęć — karta dziecka odświeża
            się sama, żeby rodzic widział jego wpis bez przeładowania. */}
        <AutoOdswiez wariant="kompaktowy" className="flex-shrink-0" />
      </header>

      <section className="relative mb-5 overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 animate-fadeIn">
        <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-3xl" />
        <div className="relative flex items-start gap-4">
          {/* Kwadrat z numerem (albo inicjałami) jest NEUTRALNY — ten sam styl
              co karta dziecka na pulpicie rodzica. Wcześniej nosił gradient
              koloru drużyny i przy czerwonej drużynie wyglądał jak ostrzeżenie
              obok „Nieobecny”; kolor drużyny zostaje w kalendarzu i u trenera. */}
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-2 text-2xl font-extrabold tabular-nums text-fg">
            {dziecko.numer != null ? (
              <span>{dziecko.numer}</span>
            ) : (
              <span className="tracking-wide">{inicjaly}</span>
            )}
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
                    ? `${frekwencja.obecny} z ${frekwencja.total} zajęć`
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

        <div className="relative mt-3 grid grid-cols-2 gap-2">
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
              const deklaracja = deklaracjaDla(wydarzenie.id);
              const moznaZglosic = !isEventStartPassed(wydarzenie.data, wydarzenie.godzina);
              const znacznik = znacznikDnia(wydarzenie.data, wydarzenie.godzina);
              // Adres zajęć prowadzi wprost do Map — rodzic nie musi go
              // przepisywać z ekranu na telefonie.
              const linkMapy = linkDoMapy(wydarzenie.miejsce);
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
                    {/* Kafelek rośnie w poziomie tylko wtedy, gdy jest przedział
                        (`17:00–18:30`): wysokość zostaje `h-11`, więc karta nie
                        robi się wyższa, a wiersz nie zawija godziny do nowej linii. */}
                    <div className="flex h-11 min-w-11 flex-shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-overlay-1 px-1.5">
                      <span className="text-[10px] font-bold uppercase text-ok">
                        {SKROT_TYPU_WYDARZENIA[wydarzenie.typ] ?? 'Wyd'}
                      </span>
                      <span className="whitespace-nowrap text-[10px] tabular-nums text-fg-muted">
                        {formatujPrzedzialGodzin(
                          wydarzenie.godzina,
                          wydarzenie.czasTrwaniaMin,
                        )}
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
                        {/* „Wtorek, 8 grudnia” — dzień tygodnia z wielkiej,
                            miesiąc z małej litery. Wcześniej `capitalize`
                            robiło z tego „Wtorek, 8 Grudnia”. */}
                        <span>{formatDzienMiesiacPL(wydarzenie.data)}</span>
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
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{wydarzenie.miejsce}</span>
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Informacja od trenera (`treningi.notatki`) — ten sam blok
                      co w panelu i kalendarzu rodzica. */}
                  <NotatkaWydarzenia notatki={wydarzenie.notatki} className="mt-2" />

                  <div className="mt-2">
                    <ObecnoscSzybka
                      zawodnikId={dziecko.id}
                      treningId={wydarzenie.id}
                      imie={dziecko.imie}
                      status={deklaracja?.status ?? null}
                      powod={deklaracja?.powod ?? null}
                      moznaZglosic={moznaZglosic}
                      widoczny={wydarzenie.widoczny}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(kontaktKadry.length > 0 || kontaktTrenera) && (
        <section className="mb-6 animate-fadeIn" data-testid="kontakt-kadry">
          <div className="rounded-2xl border border-line bg-surface-1/80 p-4 shadow-lg shadow-black/30">
            <h2 className="text-[10px] uppercase tracking-widest text-fg-muted">
              Kontakt — trener i kierownik
            </h2>
            <ul className="mt-2 space-y-2">
              {kontaktKadry.map((osoba) => {
                const wa = osoba.telefon
                  ? linkWhatsApp(osoba.telefon, 'Dzień dobry!')
                  : null;
                return (
                <li
                  key={`${osoba.rola}-${osoba.email ?? osoba.telefon}`}
                  className="rounded-xl border border-line bg-overlay-1 px-3 py-2.5"
                >
                  <div className="text-[11px] font-bold text-fg-soft">
                    {osoba.rola === 'kierownik'
                      ? 'Kierownik — formalności'
                      : 'Trener — sprawy bieżące'}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {osoba.telefon && (
                      <>
                        <a
                          href={`tel:+${osoba.telefon}`}
                          className="inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                        >
                          Zadzwoń
                        </a>
                        <a
                          href={`sms:+${osoba.telefon}`}
                          className="inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                        >
                          SMS
                        </a>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                          >
                            WhatsApp
                          </a>
                        )}
                      </>
                    )}
                    {osoba.email && (
                      <a
                        href={`mailto:${osoba.email}`}
                        className="inline-flex min-h-[44px] touch-manipulation items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        E-mail
                      </a>
                    )}
                  </div>
                </li>
                );
              })}

              {/* Kadra bez kompletu danych w metadanych (starsze konta) — zostaje
                  dotychczasowy kontakt e-mailowy do trenera. */}
              {kontaktKadry.length === 0 && kontaktTrenera && (
                <li className="flex items-center gap-3 rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] uppercase tracking-widest text-fg-muted">
                      Kontakt do trenera
                    </div>
                    <div className="truncate text-sm font-semibold text-fg">{kontaktTrenera}</div>
                  </div>
                  <a
                    href={`mailto:${kontaktTrenera}`}
                    className="inline-flex min-h-[44px] flex-shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Napisz
                  </a>
                </li>
              )}
            </ul>
          </div>
        </section>
      )}

      <section className="mb-6 animate-fadeIn">
        <div className="mb-3 flex items-center gap-2">
          <CalendarX2 className="h-3.5 w-3.5 text-warn" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Twoje deklaracje obecności
          </h2>
        </div>

        {deklaracje.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface-1/60 px-4 py-4 text-sm text-fg-muted">
            Nie odpowiedziałeś jeszcze na żadne zajęcia. Deklarację możesz zmienić najpóźniej do
            godziny rozpoczęcia — potem obecność zapisuje trener.
          </p>
        ) : (
          <ul className="space-y-2">
            {deklaracje.map((deklaracja) => {
              // Status na karcie = ostatni zapis (`ostatniZapis`), tak jak na
              // liście obecności. Trener koryguje zgłoszenie tapnięciem, więc
              // rodzic musi zobaczyć jego decyzję — nie własne, nieaktualne już
              // zgłoszenie.
              const widoczny = deklaracja.widoczny;
              const status = widoczny?.status ?? deklaracja.status;
              const poTrenerze = widoczny?.zrodlo === 'trener';
              // Powód liczy ten sam helper co lista obecności trenera: `null`,
              // gdy widoczny status nie jest nieobecnością. Trener poprawia
              // zgłoszenie na „obecny” → powód znika także tutaj.
              const powodWidoczny = etykietaPowoduNieobecnosci(status, deklaracja.powod);
              const opisDeklaracji =
                status === 'nieobecny'
                  ? (powodWidoczny ?? 'Zgłoszona nieobecność')
                  : 'Zgłoszona obecność';
              const opis = poTrenerze
                ? `Trener zapisał: ${STATUS_DEKLARACJI_LABEL[status]}${
                    deklaracja.status !== status
                      ? ` · Twoje zgłoszenie: ${STATUS_DEKLARACJI_LABEL[deklaracja.status]}`
                      : ''
                  }`
                : opisDeklaracji;
              return (
                <li
                  key={deklaracja.id}
                  className="rounded-2xl border border-line bg-surface-1/80 px-4 py-3 shadow-lg shadow-black/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-fg">
                        {TYP_LABEL[deklaracja.typ] ?? deklaracja.typ} ·{' '}
                        {formatDataKrotka(deklaracja.data)},{' '}
                        {formatujPrzedzialGodzin(deklaracja.godzina, deklaracja.czasTrwaniaMin)}
                      </div>
                      <div className="text-[11px] text-fg-muted">{opis}</div>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_DEKLARACJI_KLASA[status]}`}
                    >
                      {STATUS_DEKLARACJI_LABEL[status]}
                    </span>
                  </div>
                </li>
              );
            })}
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
                const stan = naStatusObecnosci(wpis.status);
                const status = (stan ? STATUSY[stan] : undefined) ?? {
                  label: ETYKIETA_OBECNOSCI.nieobecny,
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
                      <div className="whitespace-nowrap text-[11px] tabular-nums text-fg-muted">
                        {formatDataKrotka(wpis.data)} ·{' '}
                        {formatujPrzedzialGodzin(wpis.godzina, wpis.czasTrwaniaMin)}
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
