'use client';

import { useActionState } from 'react';
import { Check, CircleX, Loader2, X } from 'lucide-react';
import {
  POWODY_NIEOBECNOSCI,
  STATUS_DEKLARACJI_LABEL,
  etykietaPowoduNieobecnosci,
  type RozstrzygniecieFrekwencji,
  type StatusDeklaracji,
} from '@/lib/deklaracje';
import { DEKLARACJA_NOTATKA_MAX } from '@/lib/schemas';
import { ustawDeklaracje, usunDeklaracje, type DeklaracjaState } from './actions';

/**
 * Obecny / Nieobecny prosto z listy wydarzeń.
 *
 * Stan domyślny jest **neutralny** — żaden przycisk nie jest zaznaczony,
 * bo „brak odpowiedzi” to nie to samo co „będzie”. Rodzic sam wybiera:
 *   • Obecny    → jeden klik, w bazie powstaje deklaracja `obecny`,
 *   • Nieobecny → jeden klik, deklaracja `nieobecny`; pod przyciskami
 *                 odsłania się lista powodów (Choroba / Wyjazd / …), którą
 *                 można uzupełnić w każdej chwili.
 *
 * Przełączanie w OBIE strony jest natychmiastowe: „Obecny” → „Nieobecny” i
 * „Nieobecny” → „Obecny” to jedno kliknięcie. Wcześniej przycisk „Nieobecny”
 * tylko rozwijał powody, a zapis wymagał wybrania jednego z nich — rodzic
 * musiał klikać dwa razy i nie widział, że status się w ogóle zmienił.
 *
 * Panel powodów pokazuje się WYŁĄCZNIE przy nieobecności, która jest jeszcze
 * widoczna (znika po kliknięciu „Obecny” oraz po korekcie trenera na „Obecny”),
 * więc nie wygląda, jakby obecny musiał wybrać powód.
 *
 * Drugi klik w zaznaczony „Obecny” cofa odpowiedź (powrót do neutralnego).
 * Przy nieobecności służy do tego „Wyczyść” w panelu powodów.
 *
 * Formularze to zwykłe `submit`, więc działają też bez JS.
 *
 * Podświetlony jest status WIDOCZNY (ostatni zapis: rodzic albo trener), a nie
 * wyłącznie własna deklaracja — trener koryguje listę tapnięciem, więc rodzic
 * musi widzieć jego decyzję bez zgadywania (`ostatniZapis`). Własne zgłoszenie
 * zostaje podane obok („Twoje zgłoszenie: …”), a każde kliknięcie zapisuje
 * nowszą deklarację i znowu wygrywa.
 *
 * Powód idzie za statusem, a nie za wierszem w bazie: gdy trener poprawi
 * zgłoszenie na „obecny”, panel powodów i dopisek „Nieobecność zgłoszona ·
 * Choroba” znikają. Zgłoszenie trenera (grudzień 2026): „dziecko przyszło,
 * trener zmienia na obecny, a u rodzica nadal widać powód (usunąć powód)”.
 */
const PRZYCISK =
  'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60';

/**
 * Stany przycisków „Obecny” / „Nieobecny”.
 *
 * Zgłoszenie (grudzień 2026): przyciski były wyblakłe — zaznaczenie miało
 * tylko tint 30% (dzielony z pigułkami), a niewybrany sąsiad był całkiem
 * szary. Ekran głównej akcji wyglądał jak formularz, a nie jak wybór
 * obecności. Teraz:
 *
 *  • brak deklaracji — oba przyciski niosą delikatny tint swojego koloru
 *    (`/15`) z ramką `/55` i tekstem `-strong` (>= 4,5:1 na tincie w obu
 *    motywach), więc zieleń i czerwień zapraszają do wyboru,
 *  • zaznaczony — pełne, nasycone wypełnienie z pary `-solid` + tekst `on-*`
 *    (kontrast AA w obu motywach: ciemny ok ~6,5:1, danger ~4,8:1;
 *    jasny ok ~5,0:1, danger ~6,5:1); hover zmienia tylko wypełnienie na
 *    `-solid-hover`, więc tekst nigdy nie traci kontrastu,
 *  • niewybrany, gdy druga opcja jest już wybrana — wyszarzony i neutralny
 *    (`surface-2` / `line` / `fg-muted` + `opacity-60`), bez koloru akcji.
 *    Aktywny wybór dominuje, a przycisk zostaje klikalny (bez `disabled`),
 *    żeby rodzic mógł zmienić zdanie jednym tapnięciem; na hover wraca do
 *    pełnego kontrastu (`surface-3` + `text-fg`).
 *
 * Wszystko na tokenach semantycznych, bez literalnych kolorów palety Tailwinda.
 */
const NEUTRALNY_OBECNY =
  'border-ok/55 bg-ok/15 text-ok-strong hover:border-ok/80 hover:bg-ok/25';
const NEUTRALNY_NIEOBECNY =
  'border-danger/55 bg-danger/15 text-danger-strong hover:border-danger/80 hover:bg-danger/25';
const WYBRANY_OBECNY =
  'border-ok-solid bg-ok-solid text-on-ok hover:border-ok-solid-hover hover:bg-ok-solid-hover';
const WYBRANY_NIEOBECNY =
  'border-danger-solid bg-danger-solid text-on-danger hover:border-danger-solid-hover hover:bg-danger-solid-hover';
const WYSZARZONY =
  'border-line bg-surface-2 text-fg-muted opacity-60 hover:bg-surface-3 hover:text-fg hover:opacity-100';

export function ObecnoscSzybka({
  zawodnikId,
  treningId,
  imie,
  status,
  powod,
  moznaZglosic,
  widoczny,
  notatka,
}: {
  zawodnikId: number;
  treningId: number;
  imie: string;
  status: StatusDeklaracji | null;
  powod: string | null;
  /** `false`, gdy zajęcia już się zaczęły — wtedy obecność zapisuje trener. */
  moznaZglosic: boolean;
  /** Dopiska rodzica dla trenera („Odbierze dziadek”), `null` = brak. */
  notatka?: string | null;
  /**
   * Widoczny status = ostatni zapis (`ostatniZapis`). Trener odhacza obecność
   * dopiero na zajęciach, ale może też poprawić listę wcześniej — wtedy to jego
   * wpis jest na liście, a nie deklaracja rodzica. Bez tego pola rodzic
   * widziałby swoje zgłoszenie i nie wiedział, że zostało nadpisane.
   */
  widoczny?: RozstrzygniecieFrekwencji | null;
}) {
  const [ustawState, ustawAkcja, ustawianie] = useActionState<DeklaracjaState, FormData>(
    ustawDeklaracje,
    null,
  );
  const [usunState, usunAkcja, usuwanie] = useActionState<DeklaracjaState, FormData>(
    usunDeklaracje,
    null,
  );

  /**
   * Widoczny status = ostatni zapis (`ostatniZapis`), a nie tylko własna
   * deklaracja. Ustalenie z trenerem (grudzień 2026): skoro na liście
   * obecności trener może poprawić zgłoszenie rodzica, to rodzic musi
   * zobaczyć tę samą decyzję u siebie. Wcześniej podświetlona zostawała
   * jego deklaracja i efekt był mylący — u rodzica „Obecny”, a u trenera
   * „Nieobecny”.
   */
  const biezacy = widoczny?.status ?? status;
  const obecny = biezacy === 'obecny';
  const nieobecny = biezacy === 'nieobecny';
  /**
   * Powody i „Wyczyść” należą do WŁASNEJ deklaracji rodzica, nie do wpisu
   * trenera — trener nie wybiera powodu, a „Wyczyść” kasuje zgłoszenie
   * rodzica, więc nie może się pokazać, gdy rodzic nic nie zgłosił.
   */
  const zgloszonaNieobecnosc = status === 'nieobecny';
  /**
   * …i tylko wtedy, gdy ta nieobecność jest jeszcze WIDOCZNA. Gdy trener
   * zapisał „obecny” (dziecko przyszło, poprawił zgłoszenie), powód jest już
   * historią — rodzic widział zielone „Obecny” i podświetlone „Sprawy
   * rodzinne” jednocześnie (zgłoszenie trenera, grudzień 2026). Ta sama reguła
   * co na liście obecności (`etykietaPowoduNieobecnosci`).
   */
  const widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny';
  /**
   * Etykietę powodu liczy ten sam helper co lista obecności trenera — `null`,
   * gdy widoczny status nie jest nieobecnością, więc „obecny” nigdy nie
   * dociąga starego powodu.
   */
  const etykietaPowodu = etykietaPowoduNieobecnosci(biezacy, powod);
  /**
   * Klik w podświetlony status cofa własną deklarację (akcja robi DELETE),
   * ale tylko wtedy, gdy to naprawdę ona jest widoczna. Gdy status pochodzi
   * od trenera, pierwszy klik zapisuje deklarację rodzica od nowa.
   */
  const cofniecie = status !== null && status === biezacy;

  const ukrytePola = (
    <>
      <input type="hidden" name="zawodnikId" value={zawodnikId} />
      <input type="hidden" name="treningId" value={treningId} />
    </>
  );

  if (!moznaZglosic) {
    // Po starcie zajęć rozstrzyga lista obecności trenera, ale jeśli trener
    // jeszcze nic nie zapisał, zostaje deklaracja rodzica — pokazujemy więc
    // widoczny status (ostatni zapis), a nie samo zgłoszenie.
    const trenerZapisal = widoczny?.zrodlo === 'trener' ? widoczny.status : null;
    const opis = trenerZapisal
      ? `Trener zapisał: ${STATUS_DEKLARACJI_LABEL[trenerZapisal]}`
      : status === 'obecny'
        ? 'Zgłoszono obecność'
        : status === 'nieobecny'
          ? `Zgłoszono nieobecność${etykietaPowodu ? ` (${etykietaPowodu})` : ''}`
          : null;

    return (
      <p className="inline-flex min-h-11 flex-1 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 text-[11px] font-semibold text-fg-muted">
        {opis ? `${opis} · ` : ''}Zajęcia już się zaczęły — obecność zapisuje trener.
      </p>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="flex items-stretch gap-2">
        <form action={ustawAkcja} className="flex flex-1 items-stretch">
          {ukrytePola}
          <input type="hidden" name="status" value="obecny" />
          <button
            type="submit"
            disabled={ustawianie}
            aria-pressed={obecny}
            title={
              cofniecie && obecny
                ? `Cofnij deklarację obecności (${imie})`
                : `${imie} będzie na zajęciach`
            }
            className={`${PRZYCISK} ${obecny ? WYBRANY_OBECNY : nieobecny ? WYSZARZONY : NEUTRALNY_OBECNY}`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden />
            Obecny
          </button>
        </form>

        {/* „Nieobecny” zapisuje od razu (jeden klik) — wcześniej tylko
            rozwijał powody, więc przełączenie z „Obecny” wymagało dwóch
            kliknięć i wyboru powodu. Powody są opcjonalne i stoją niżej. */}
        <form action={ustawAkcja} className="flex flex-1 items-stretch">
          {ukrytePola}
          <input type="hidden" name="status" value="nieobecny" />
          <button
            type="submit"
            disabled={ustawianie}
            aria-pressed={nieobecny}
            title={`Zgłoś nieobecność (${imie})`}
            className={`${PRZYCISK} ${nieobecny ? WYBRANY_NIEOBECNY : obecny ? WYSZARZONY : NEUTRALNY_NIEOBECNY}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Nieobecny
          </button>
        </form>
      </div>

      {/* Jeden wskaźnik dla OBU przycisków: obracająca się ikona tylko na
          „Obecny” sugerowała, że zapisuje się niewłaściwy status. */}
      {ustawianie && (
        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-muted">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          Zapisywanie…
        </p>
      )}

      {/* Czerwony dopisek opisuje WŁASNE zgłoszenie, więc znika, gdy widoczny
          status pochodzi od trenera — inaczej ekran mówił jednocześnie
          „Obecny” (podświetlony przycisk) i „Nieobecność zgłoszona”. */}
      {widocznaNieobecnosc && widoczny?.zrodlo !== 'trener' && (
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger-soft">
          <CircleX className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          Nieobecność zgłoszona
          {etykietaPowodu ? ` · ${etykietaPowodu}` : ''}
        </p>
      )}

      {/* Ostatni zapis może należeć do trenera — np. poprawił zgłoszenie rodzica
          na liście obecności. Wtedy status na górze pokazuje jego decyzję
          (podświetlony przycisk), a rodzic musi wiedzieć, że to nie jego
          zgłoszenie i że kolejne kliknięcie będzie nowsze. */}
      {widoczny?.zrodlo === 'trener' && (
        <p className="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-fg-muted">
          Trener zapisał: {STATUS_DEKLARACJI_LABEL[widoczny.status]}
          {status && status !== widoczny.status
            ? ` · Twoje zgłoszenie: ${STATUS_DEKLARACJI_LABEL[status]}`
            : ''}
          {' · '}Twoje kliknięcie będzie nowsze.
        </p>
      )}

      {/* Powody tylko przy widocznej nieobecności — po kliknięciu „Obecny”
          (przez rodzica albo przez trenera na liście obecności) panel znika
          razem ze statusem, więc obecny nigdy nie dostaje listy powodów.
          Układ 2: nagłówek z „Wyczyść” i równa siatka 2×2 — cztery powody
          w dwóch wierszach zamiast trzech nierównych. */}
      {widocznaNieobecnosc && (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2/60 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
              Powód
            </span>
            <form action={usunAkcja}>
              {ukrytePola}
              <button
                type="submit"
                disabled={usuwanie}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-fg-muted transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-50"
              >
                {usuwanie && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
                Wyczyść
              </button>
            </form>
          </div>

          <form action={ustawAkcja} className="flex flex-col gap-1.5">
            {ukrytePola}
            <input type="hidden" name="status" value="nieobecny" />
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {POWODY_NIEOBECNOSCI.map((powodnik) => (
                <button
                  key={powodnik.value}
                  type="submit"
                  name="powod"
                  value={powodnik.value}
                  disabled={ustawianie}
                  aria-pressed={powod === powodnik.value}
                  className={`inline-flex min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-lg border px-2 text-[11px] font-semibold leading-tight transition-colors disabled:opacity-50 ${
                    powod === powodnik.value
                      ? 'border-danger-solid bg-danger-solid text-on-danger'
                      : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
                  }`}
                >
                  {powodnik.label}
                </button>
              ))}
            </div>
            {ustawianie && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-warn-strong" aria-hidden />
            )}
          </form>
        </div>
      )}

      {/* Powód nie jest obowiązkowy — inaczej przełączenie na „Nieobecny”
          znowu wymagałoby dwóch kliknięć. */}
      {widocznaNieobecnosc && !powod && (
        <p className="text-[11px] font-medium text-fg-muted">
          Powód jest opcjonalny — możesz go wybrać teraz albo później.
        </p>
      )}

      {/* Tagi 1-klik (tylko przy „Obecny”) i zwijana dopiska dla trenera.
          Dyskretne, żeby nie rozdmuchać karty: rodzic, który nie chce nic
          dopisywać, nie widzi nawet pola. `maxLength` pilnuje limitu 100
          znaków — ten sam jest `CHECK` w bazie i Zod w akcji. */}
      {(obecny || widocznaNieobecnosc) && (
        <div className="flex flex-col gap-1.5">
          {obecny && (
            <div className="flex flex-wrap gap-1.5">
              {['Spóźni się', 'Wcześniejsze wyjście'].map((tag) => (
                <form key={tag} action={ustawAkcja}>
                  {ukrytePola}
                  <input type="hidden" name="status" value="obecny" />
                  <input type="hidden" name="notatka" value={tag} />
                  <button
                    type="submit"
                    disabled={ustawianie}
                    aria-pressed={notatka === tag}
                    className={`inline-flex min-h-[36px] touch-manipulation items-center justify-center whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      notatka === tag
                        ? 'border-ok/60 bg-ok/15 text-ok-strong'
                        : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
                    }`}
                  >
                    {tag}
                  </button>
                </form>
              ))}
            </div>
          )}

          <details className="group">
            <summary className="cursor-pointer list-none text-[11px] font-semibold text-fg-muted hover:text-fg">
              {notatka ? `Dopiska: ${notatka}` : '+ Dopiska dla trenera'}
            </summary>
            <form action={ustawAkcja} className="mt-1.5 flex items-end gap-1.5">
              {ukrytePola}
              <input
                type="hidden"
                name="status"
                value={obecny ? 'obecny' : 'nieobecny'}
              />
              <input
                type="text"
                name="notatka"
                defaultValue={notatka ?? ''}
                maxLength={DEKLARACJA_NOTATKA_MAX}
                placeholder="np. Odbierze dziadek"
                autoComplete="off"
                className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-line bg-overlay-1 px-2.5 text-base text-fg placeholder:text-fg-faint md:text-sm"
              />
              <button
                type="submit"
                disabled={ustawianie}
                className="inline-flex min-h-[40px] touch-manipulation items-center justify-center whitespace-nowrap rounded-lg border border-line bg-overlay-1 px-3 text-[11px] font-bold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-50"
              >
                Zapisz
              </button>
            </form>
          </details>
        </div>
      )}

      {(ustawState?.error || usunState?.error) && (
        <p role="alert" className="text-[11px] font-semibold text-danger-strong">
          {ustawState?.error ?? usunState?.error}
        </p>
      )}
    </div>
  );
}
