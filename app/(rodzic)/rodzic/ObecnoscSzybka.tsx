'use client';

import { useActionState, useState } from 'react';
import { Check, CircleX, Loader2, X } from 'lucide-react';
import {
  POWODY_NIEOBECNOSCI,
  POWOD_LABEL,
  STATUS_DEKLARACJI_LABEL,
  type RozstrzygniecieFrekwencji,
  type StatusDeklaracji,
} from '@/lib/deklaracje';
import { ustawDeklaracje, usunDeklaracje, type DeklaracjaState } from './actions';

/**
 * Obecny / Nieobecny prosto z listy wydarzeń.
 *
 * Stan domyślny jest **neutralny** — żaden przycisk nie jest zaznaczony,
 * bo „brak odpowiedzi” to nie to samo co „będzie”. Rodzic sam wybiera:
 *   • Obecny    → jeden klik, w bazie powstaje deklaracja `obecny`,
 *   • Nieobecny → odsłania powody (Choroba / Wyjazd / …), wybór zapisuje
 *                 deklarację `nieobecny` wraz z powodem.
 *
 * Drugi klik w zaznaczony „Obecny” cofa odpowiedź (powrót do neutralnego).
 * Przy nieobecności służy do tego „Wyczyść” w panelu powodów.
 *
 * Panel powodów pokazuje się WYŁĄCZNIE przy nieobecności: wystarczy kliknąć
 * „Obecny”, żeby lista powodów zniknęła (wcześniej panel zostawał otwarty po
 * przełączeniu na obecność i wyglądało to, jakby obecny musiał wybrać powód).
 *
 * Formularze to zwykłe `submit`, więc działają też bez JS.
 */
const PRZYCISK =
  'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60';

const NEUTRALNY = 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg';
const WYBRANY_OBECNY = 'border-green-500/60 bg-green-500/20 text-ok-soft';
const WYBRANY_NIEOBECNY = 'border-red-500/60 bg-red-500/20 text-danger-soft';

export function ObecnoscSzybka({
  zawodnikId,
  treningId,
  imie,
  status,
  powod,
  moznaZglosic,
  widoczny,
}: {
  zawodnikId: number;
  treningId: number;
  imie: string;
  status: StatusDeklaracji | null;
  powod: string | null;
  /** `false`, gdy zajęcia już się zaczęły — wtedy obecność zapisuje trener. */
  moznaZglosic: boolean;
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
  const [powodyOtwarte, setPowodyOtwarte] = useState(false);

  const obecny = status === 'obecny';
  const nieobecny = status === 'nieobecny';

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
          ? `Zgłoszono nieobecność${powod ? ` (${POWOD_LABEL[powod] ?? 'Inne'})` : ''}`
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
            title={obecny ? `Cofnij deklarację obecności (${imie})` : `${imie} będzie na zajęciach`}
            className={`${PRZYCISK} ${obecny ? WYBRANY_OBECNY : NEUTRALNY}`}
          >
            {ustawianie ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden />
            )}
            Obecny
          </button>
        </form>

        <button
          type="button"
          aria-pressed={nieobecny}
          aria-expanded={powodyOtwarte && !obecny}
          title={`Zgłoś nieobecność (${imie})`}
          onClick={() => setPowodyOtwarte((otwarte) => !otwarte)}
          className={`${PRZYCISK} ${nieobecny ? WYBRANY_NIEOBECNY : NEUTRALNY}`}
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          Nieobecny
        </button>
      </div>

      {nieobecny && (
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger-soft">
          <CircleX className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          Nieobecność zgłoszona
          {powod ? ` · ${POWOD_LABEL[powod] ?? 'Inne'}` : ''}
        </p>
      )}

      {/* Trener zapisał obecność na liście (np. na wcześniejszych zajęciach)
          i to jego wpis jest widoczny — rodzic musi wiedzieć, że kolejne
          kliknięcie nadpisze go własną, nowszą deklaracją. */}
      {widoczny?.zrodlo === 'trener' && (
        <p className="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold text-fg-muted">
          Trener zapisał: {STATUS_DEKLARACJI_LABEL[widoczny.status]} · Twoje kliknięcie będzie
          nowsze.
        </p>
      )}

      {/* Powody tylko przy nieobecności — po kliknięciu „Obecny” panel znika,
          nawet jeśli wcześniej był otwarty (stan `powodyOtwarte` zostaje). */}
      {powodyOtwarte && !obecny && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface-2/60 p-2">
          <form action={ustawAkcja} className="flex flex-wrap items-center gap-1.5">
            {ukrytePola}
            <input type="hidden" name="status" value="nieobecny" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              Powód
            </span>
            {POWODY_NIEOBECNOSCI.map((powodnik) => (
              <button
                key={powodnik.value}
                type="submit"
                name="powod"
                value={powodnik.value}
                disabled={ustawianie}
                aria-pressed={nieobecny && powod === powodnik.value}
                className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                  nieobecny && powod === powodnik.value
                    ? 'border-red-400/60 bg-red-500/25 text-danger-soft'
                    : 'border-yellow-400/40 bg-yellow-500/15 text-warn-soft hover:bg-yellow-500/25'
                }`}
              >
                {powodnik.label}
              </button>
            ))}
            {ustawianie && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-warn-soft" aria-hidden />
            )}
          </form>

          {nieobecny && (
            <form action={usunAkcja}>
              {ukrytePola}
              <button
                type="submit"
                disabled={usuwanie}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-fg-muted transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-50"
              >
                {usuwanie && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
                Wyczyść
              </button>
            </form>
          )}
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
