'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Clock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { KopiujWiadomosc } from '@/components/KopiujWiadomosc';
import { komunikatWydarzenia } from '@/lib/komunikat-wydarzenia';
import type { PresetInformacji } from '@/lib/presety-informacji';
import { ustawPresetWydarzenia } from '../../actions';

/**
 * Pasek „1-klik na boisku” na ekranie wydarzenia.
 *
 * Trener nie ma czasu na pisanie z telefonu w ręku: jedno tapnięcie dopisuje
 * gotową informację do `treningi.notatki` (rodzic widzi ją na karcie
 * wydarzenia) i wysyła push do rodziców drużyny. Obok stoi „Kopiuj na
 * WhatsApp” — dla rodziców bez pusha albo gdy trener woli napisać na czacie.
 */
export function SzybkieAkcje({
  id,
  typ,
  data,
  godzina,
  notatki,
}: {
  id: number;
  typ: string;
  data: string;
  godzina: string | null;
  notatki: string | null;
}) {
  const router = useRouter();
  const [trwa, setTrwa] = useState<PresetInformacji | null>(null);

  const ustaw = async (preset: PresetInformacji) => {
    setTrwa(preset);
    try {
      const wynik = await ustawPresetWydarzenia(id, preset);
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się dopisać informacji');
    } finally {
      setTrwa(null);
    }
  };

  return (
    <section className="mb-4 rounded-3xl border border-line bg-surface-1/80 p-3 animate-fadeIn sm:p-4">
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
        Szybkie akcje
      </h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void ustaw('hala')}
          disabled={trwa !== null}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-60"
        >
          {trwa === 'hala' ? (
            <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin" aria-hidden />
          ) : (
            <Building2 className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          )}
          Hala (halówki)
        </button>
        <button
          type="button"
          onClick={() => void ustaw('zbior')}
          disabled={trwa !== null}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-60"
        >
          {trwa === 'zbior' ? (
            <Loader2 className="h-3.5 w-3.5 flex-shrink-0 animate-spin" aria-hidden />
          ) : (
            <Clock className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          )}
          Zbiórka 15 min wcześniej
        </button>
        <KopiujWiadomosc tekst={komunikatWydarzenia({ typ, data, godzina, notatki })} />
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-fg-muted">
        Dopisek trafia do informacji dla rodziców (widać go na karcie wydarzenia)
        i leci powiadomienie push do rodziców drużyny.
      </p>
    </section>
  );
}
