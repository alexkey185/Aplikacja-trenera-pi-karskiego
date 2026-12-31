'use client';

import Link from 'next/link';
import { MapPin, Clock, ClipboardCheck, Pencil } from 'lucide-react';
import { DeleteEventButtonLazy } from '@/components/DeleteEventButtonLazy';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import { getKolorBadge, getKolorBorder, formatTypWydarzenia } from '@/lib/dashboard-prezentacja';
import type { UsunieteWydarzenie } from '@/lib/kalendarz-usuwanie';
import { linkDoMapy } from '@/lib/mapa';

type EventCardProps = {
  /**
   * Po udanym usunięciu wydarzenia (albo serii) — kalendarz trenera chowa je
   * lokalnie i zamyka modal dnia. Opcjonalne: pulpit nie korzysta z tego.
   */
  onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;
  trening: {
    id: number;
    godzina: string;
    typ: string;
    przeciwnik?: string | null;
    miejsce?: string | null;
    is_home?: boolean | null;
    cykl_id?: string | null;
    wynik_gospodarzy?: number | null;
    wynik_gosci?: number | null;
    druzyna_nazwa?: string | null;
    druzyna_kolor?: string | null;
    /** Trener odwołał zajęcia — kafelek zostaje, ale z plakietką ODWOŁANE. */
    odwolany?: boolean | null;
    powod_odwolania?: string | null;
  };
  variant?: 'full' | 'compact';
};

/**
 * Kafelek jednego wydarzenia (modal dnia na pulpicie).
 *
 * Nie pokazuje liczników obecności: przy przycisku „Obecność” dopisywały się
 * one słownie („Ob.: 1 Nieob.: 2”), przez co dolny wiersz kafelka puchł,
 * a same liczby i tak trzeba było odczytywać z listy. Frekwencja jest teraz
 * w „Nadchodzące” (pigułka fajka/krzyżyk/zegar — `PigulkaFrekwencji`), a pełne
 * dane są o jedno kliknięcie dalej, na liście obecności.
 */
export function EventCard({ trening, variant = 'full', onUsunieto }: EventCardProps) {
  const isMecz = trening.typ === 'mecz' || trening.typ === 'sparing' || trening.typ === 'turniej';
  // Miejsce z planu jest adresem, po który trener i tak sięga w Mapach —
  // link oszczędza przepisywania go na telefonie. Gdy pole jest puste,
  // nie ma czego wyszukiwać (`linkDoMapy` zwraca `null`) i zostaje sam tekst.
  const linkMapy = linkDoMapy(trening.miejsce);

  return (
    <div className={`bg-surface-2/60 border border-surface-3/50 border-l-4 ${getKolorBorder(trening.druzyna_kolor)} rounded-2xl p-3 md:p-4 flex flex-col gap-2 shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            {trening.druzyna_nazwa && (
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getKolorBadge(trening.druzyna_kolor)}`}>
                {trening.druzyna_nazwa}
              </span>
            )}
            
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-fg">
              <span className={trening.odwolany ? 'text-fg-muted line-through' : undefined}>
                {formatTypWydarzenia(trening.typ)}
                {trening.przeciwnik && <span className="text-fg-muted font-medium">vs. {trening.przeciwnik}</span>}
              </span>
              {trening.odwolany && <PlakietkaOdwolane />}
            </div>
          </div>

          {trening.odwolany && (
            <p className="mb-1 text-xs text-danger">
              {trening.powod_odwolania
                ? `Powód odwołania: ${trening.powod_odwolania}`
                : 'Zajęcia odwołane przez trenera.'}
            </p>
          )}
          
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted mt-1">
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {trening.godzina}</span>
            {linkMapy ? (
              <a
                href={linkMapy}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 items-center gap-1 underline decoration-fg-faint decoration-dotted underline-offset-2 transition-colors hover:text-fg hover:decoration-fg-muted"
                title="Otwórz miejsce w Mapach Google"
              >
                <MapPin className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{trening.miejsce}</span>
                <span className="sr-only">(otwiera Mapy Google w nowej karcie)</span>
              </a>
            ) : (
              trening.miejsce && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {trening.miejsce}
                </span>
              )
            )}
          </div>
        </div>
        
        <div className="flex items-start gap-2 flex-shrink-0">
          {isMecz && trening.wynik_gospodarzy !== null && trening.wynik_gosci !== null && (
            <div className="bg-surface-1 border border-surface-3 rounded-lg px-3 py-1 text-center">
               <div className="text-[10px] text-fg-muted uppercase tracking-widest font-bold mb-0.5">Wynik</div>
               <div className="text-lg font-black text-fg leading-none">
                 {trening.wynik_gospodarzy} : {trening.wynik_gosci}
               </div>
             </div>
          )}

          {variant === 'full' && (
            <div className="flex items-center gap-1.5">
              <Link
                href={`/kalendarz/${trening.id}/edytuj`}
                className="w-8 h-8 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-400/20 hover:border-blue-400/50 flex items-center justify-center text-info transition-colors"
                title="Edytuj wydarzenie"
                aria-label="Edytuj wydarzenie"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Link>

              <DeleteEventButtonLazy
                id={trening.id}
                cyklId={trening.cykl_id}
                size="sm"
                variant="icon"
                onUsunieto={onUsunieto}
              />
            </div>
          )}
        </div>
      </div>

      {variant === 'full' && (
        <div className="flex items-center gap-2 mt-2 pt-3 border-t border-surface-3/50">
          <Link
            href={`/kalendarz/${trening.id}/obecnosc`}
            className="flex-1 flex items-center justify-center gap-1.5 bg-green-500/10 hover:bg-green-500/20 text-ok text-xs font-bold py-2 rounded-lg transition-colors"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Obecność
          </Link>
        </div>
      )}
    </div>
  );
}