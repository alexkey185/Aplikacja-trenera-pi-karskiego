import { Megaphone } from 'lucide-react';

import { aktywneOgloszenia, opisWaznosci, type Ogloszenie } from '@/lib/ogloszenia';
import { formatDataKrotka } from '@/lib/dates';

/**
 * Kompaktowa karta „Ogłoszenia” na górze panelu rodzica.
 *
 * Maksymalnie 3 najnowsze aktywne ogłoszenia drużyn dzieci: treść, data
 * dodania i — gdy rodzic ma dzieci w więcej niż jednej drużynie — nazwa
 * drużyny. Brak aktywnych ogłoszeń = brak karty (żadnej pustej ramki).
 * To informacja jednokierunkowa: bez komentarzy i bez „nieprzeczytanych”.
 */
export function OgloszeniaRodzica({
  ogloszenia,
  pokazDruzyna = false,
}: {
  ogloszenia: readonly Ogloszenie[];
  /** Rodzic z dziećmi w kilku drużynach musi wiedzieć, kogo dotyczy wpis. */
  pokazDruzyna?: boolean;
}) {
  const aktywne = aktywneOgloszenia(ogloszenia);
  if (aktywne.length === 0) return null;

  return (
    <section className="animate-fadeIn" data-testid="ogloszenia-rodzica">
      <div className="mb-3 flex items-center gap-2">
        <Megaphone className="h-3.5 w-3.5 text-info" aria-hidden />
        <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Ogłoszenia</h2>
      </div>
      <ul className="space-y-2">
        {aktywne.map((ogloszenie) => {
          const waznosc = opisWaznosci(ogloszenie.wygasaAt);
          return (
            <li
              key={ogloszenie.id}
              className="rounded-2xl border border-info/30 bg-info/10 px-3.5 py-3"
            >
              <p className="whitespace-pre-line break-words text-sm leading-relaxed text-fg">
                {ogloszenie.tresc}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-fg-muted">
                <span>{formatDataKrotka(ogloszenie.createdAt.slice(0, 10))}</span>
                {pokazDruzyna && ogloszenie.druzynaNazwa ? (
                  <span className="truncate">· {ogloszenie.druzynaNazwa}</span>
                ) : null}
                {waznosc ? <span>· {waznosc}</span> : null}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
