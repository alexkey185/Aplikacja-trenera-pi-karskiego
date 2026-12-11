'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

/**
 * Co ile milisekund odświeżać dane w tle. Jedno miejsce dla wszystkich
 * ekranów obecności — podpis „Lista odświeża się sama co 20 s” w formularzu
 * trenera bierze tę samą wartość, więc tekst nie może się rozjechać z pracą
 * automatycznego odświeżania.
 */
export const INTERWAL_ODSWIEZANIA_MS = 20_000;

/**
 * Odświeżanie ekranu: automatyczne co `interwalMs` I ręcznym przyciskiem.
 *
 * Ustalenie z trenerem (grudzień 2026): obecność zgłaszają dwie strony i obie
 * muszą widzieć zmianę drugiej bez przeładowywania strony. Dotąd wystarczało
 * unieważnienie tras (`revalidatePath`) po zapisie, ale to działa tylko u tego,
 * kto kliknął — rodzic, który otworzył panel i odłożył telefon, patrzył na
 * stan sprzed decyzji trenera (i odwrotnie). Sam przycisk też nie wystarcza:
 * nikt nie odświeża ekranu, którego nie pilnuje. Dlatego są OBA wyjścia —
 * automat co 20 s oraz „Odśwież” dla kogoś, kto chce mieć pewność teraz.
 *
 * Szczegóły, które mają znaczenie w praktyce:
 *  • `router.refresh()` tylko odświeża dane serwerowe (RSC) — nie gubi stanu
 *    klienta, nie przewija listy i nie zamyka panelu powodów,
 *  • w ukrytej karcie automat stoi (bateria i limit zapytań), a po powrocie do
 *    karty odświeża od razu — to najczęstszy moment, w którym dane są stare,
 *  • `focus` i `online` robią to samo, bo telefon po odblokowaniu też wraca
 *    „z zewnątrz”,
 *  • godzina ostatniego odświeżenia powstaje dopiero po stronie klienta —
 *    wypisana w HTML-u z serwera rozjeżdżałaby hydratację.
 */
export function AutoOdswiez({
  interwalMs = INTERWAL_ODSWIEZANIA_MS,
  wariant = 'pelny',
  className = '',
}: {
  /** Co ile milisekund odświeżać w tle (domyślnie 20 s). */
  interwalMs?: number;
  /** `pelny` — przycisk z podpisem i godziną, `kompaktowy` — sama ikona. */
  wariant?: 'pelny' | 'kompaktowy';
  className?: string;
}) {
  const router = useRouter();
  const [odswiezanie, startTransition] = useTransition();
  const [ostatnio, setOstatnio] = useState<string | null>(null);

  const odswiez = useCallback(() => {
    startTransition(() => {
      router.refresh();
      setOstatnio(
        new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }),
      );
    });
  }, [router]);

  useEffect(() => {
    const zegar = window.setInterval(() => {
      // Ukryta karta = nikt nie patrzy; odświeżymy po powrocie (`visibilitychange`).
      if (document.visibilityState === 'visible') odswiez();
    }, interwalMs);

    const poPowrocie = () => {
      if (document.visibilityState === 'visible') odswiez();
    };

    document.addEventListener('visibilitychange', poPowrocie);
    window.addEventListener('focus', poPowrocie);
    window.addEventListener('online', poPowrocie);

    return () => {
      window.clearInterval(zegar);
      document.removeEventListener('visibilitychange', poPowrocie);
      window.removeEventListener('focus', poPowrocie);
      window.removeEventListener('online', poPowrocie);
    };
  }, [interwalMs, odswiez]);

  const sekundy = Math.round(interwalMs / 1000);

  return (
    <div className={`flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        onClick={odswiez}
        disabled={odswiezanie}
        aria-label="Odśwież dane"
        title={`Odśwież teraz — dane odświeżają się też same co ${sekundy} s`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-2.5 text-[11px] font-semibold text-fg-muted transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-60"
      >
        <RefreshCw
          aria-hidden="true"
          className={`h-3.5 w-3.5 flex-shrink-0 ${odswiezanie ? 'animate-spin' : ''}`}
        />
        {wariant === 'pelny' && 'Odśwież'}
      </button>
      {wariant === 'pelny' && (
        <span
          aria-live="polite"
          className="px-0.5 text-[10px] font-medium leading-none text-fg-faint"
        >
          {ostatnio ? `Aktualne na ${ostatnio}` : `Odświeża się co ${sekundy} s`}
        </span>
      )}
    </div>
  );
}
