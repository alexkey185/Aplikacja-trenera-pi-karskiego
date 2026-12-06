'use client';

import Link from 'next/link';
import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';
import { CalendarX2, Check, ExternalLink, Loader2, Undo2, X } from 'lucide-react';
import { rozpatrzNieobecnosc, type DecyzjaState } from '@/lib/nieobecnosci-akcje';
import {
  POWOD_LABEL,
  STATUS_NIEOBECNOSCI_KLASA,
  STATUS_NIEOBECNOSCI_LABEL,
  type StatusNieobecnosci,
  type ZgloszenieWidokTrenera,
} from '@/lib/nieobecnosci';
import { formatDataKrotka } from '@/lib/dates';

function DecyzjaForm({ id, status }: { id: string; status: StatusNieobecnosci }) {
  const [state, action, pending] = useActionState<DecyzjaState, FormData>(
    rozpatrzNieobecnosc,
    null,
  );

  // Wynik akcji pokazujemy toastem: na pulpicie rozpatrzona pozycja znika
  // z listy, więc komunikat w miejscu formularza byłby niewidoczny.
  useEffect(() => {
    if (state?.ok) toast.success(state.ok);
    if (state?.error) toast.error(state.error);
  }, [state]);

  const bazowe =
    'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

  const rozpatrzone = status !== 'zgloszone';
  const przeciwna: 'zaakceptowane' | 'odrzucone' =
    status === 'zaakceptowane' ? 'odrzucone' : 'zaakceptowane';

  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />

      {rozpatrzone ? (
        <>
          <button
            type="submit"
            name="decyzja"
            value={przeciwna}
            disabled={pending}
            className={`${bazowe} ${
              przeciwna === 'zaakceptowane'
                ? 'border-green-400/40 bg-green-500/15 text-ok-soft hover:bg-green-500/25'
                : 'border-red-400/40 bg-red-500/15 text-danger-soft hover:bg-red-500/25'
            }`}
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : przeciwna === 'zaakceptowane' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            Zmień na {przeciwna === 'zaakceptowane' ? 'akceptację' : 'odrzucenie'}
          </button>
          <button
            type="submit"
            name="decyzja"
            value="cofnij"
            disabled={pending}
            className={`${bazowe} border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2`}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Cofnij decyzję
          </button>
        </>
      ) : (
        <>
          <button
            type="submit"
            name="decyzja"
            value="zaakceptowane"
            disabled={pending}
            className={`${bazowe} border-green-400/40 bg-green-500/15 text-ok-soft hover:bg-green-500/25`}
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Akceptuj
          </button>
          <button
            type="submit"
            name="decyzja"
            value="odrzucone"
            disabled={pending}
            className={`${bazowe} border-red-400/40 bg-red-500/15 text-danger-soft hover:bg-red-500/25`}
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            Odrzuć
          </button>
        </>
      )}
    </form>
  );
}


function zakresDat(z: ZgloszenieWidokTrenera): string {
  return z.dataOd === z.dataDo
    ? formatDataKrotka(z.dataOd)
    : `${formatDataKrotka(z.dataOd)} – ${formatDataKrotka(z.dataDo)}`;
}

/**
 * Sekcja „Zgłoszenia nieobecności” — wspólna dla strony obecności
 * (`/kalendarz/[id]/obecnosc`) i pulpitu trenera.
 *
 * `pokazWydarzenie` dodaje link do zajęć, z których zgłoszenie pochodzi
 * (pulpit); na stronie obecności byłby zbędny.
 */
export function ZgloszeniaNieobecnosci({
  zgloszenia,
  pokazWydarzenie = false,
  tytul = 'Zgłoszenia nieobecności',
}: {
  zgloszenia: ZgloszenieWidokTrenera[];
  pokazWydarzenie?: boolean;
  tytul?: string;
}) {
  if (zgloszenia.length === 0) return null;

  const oczekujace = zgloszenia.filter((z) => z.status === 'zgloszone').length;

  return (
    <section className="mb-5 animate-fadeIn rounded-2xl border border-line bg-surface-1/80 p-4 shadow-xl shadow-black/40 backdrop-blur-md">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CalendarX2 className="h-4 w-4 flex-shrink-0 text-warn-soft" />
        <h2 className="text-sm font-bold text-fg">{tytul}</h2>
        <span className="text-[11px] text-fg-muted">
          {zgloszenia.length === 1 ? '1 zgłoszenie' : `${zgloszenia.length} zgłoszeń`}
        </span>
        {oczekujace > 0 && (
          <span className="ml-auto rounded-full border border-yellow-400/40 bg-yellow-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warn-soft">
            {oczekujace} do decyzji
          </span>
        )}
      </div>

      <ul className="space-y-2">
        {zgloszenia.map((z) => {
          const klasa =
            STATUS_NIEOBECNOSCI_KLASA[z.status] ?? STATUS_NIEOBECNOSCI_KLASA.zgloszone;
          return (
            <li key={z.id} className="rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-fg">{z.zawodnik}</div>
                  <div className="mt-0.5 text-[11px] text-fg-muted">
                    {POWOD_LABEL[z.powod] ?? 'Inne'} · {zakresDat(z)} · zgłoszono{' '}
                    {formatDataKrotka(z.zgloszonoAt.slice(0, 10))}
                  </div>
                  {z.komentarz && (
                    <p className="mt-1 break-words text-[11px] italic text-fg-soft">
                      „{z.komentarz}”
                    </p>
                  )}
                  {pokazWydarzenie && z.wydarzenie && (
                    <Link
                      href={`/kalendarz/${z.wydarzenie.id}/obecnosc`}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-info-strong hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {z.wydarzenie.typ === 'mecz' ? 'Mecz' : 'Trening'} ·{' '}
                      {formatDataKrotka(z.wydarzenie.data)}, {z.wydarzenie.godzina.slice(0, 5)}
                    </Link>
                  )}
                </div>
                <span
                  className={`flex-shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${klasa}`}
                >
                  {STATUS_NIEOBECNOSCI_LABEL[z.status]}
                </span>
              </div>
              <DecyzjaForm id={z.id} status={z.status} />
            </li>
          );
        })}
      </ul>

      {oczekujace > 0 && (
        <p className="mt-3 text-[11px] text-fg-faint">
          Akceptacja automatycznie wpisuje „usprawiedliwiony” w liście obecności (chyba że zawodnik
          jest już oznaczony jako obecny).
        </p>
      )}
    </section>
  );
}
