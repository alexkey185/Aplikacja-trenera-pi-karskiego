import Image from 'next/image';
import { powitanieTrenera } from '@/lib/dashboard-prezentacja';
import type { DruzynaPulpitu } from '@/lib/dashboard-types';

/**
 * Kompaktowy nagłówek mobilnego pulpitu: herb drużyny i powitanie.
 *
 * Wcześniej powitanie stało w osobnej karcie z ramką i licznikami. Teraz to
 * niski wiersz na górze ekranu — bez tła karty, bez licznika dzisiejszych
 * wydarzeń i bez pigułki „X wydarzeń do końca tygodnia”. Liczba zajęć dnia
 * należy do karty „Dziś” poniżej, a cały plan tygodnia mieści się w jednym
 * harmonogramie.
 *
 * Brak herbu nie pokazuje technicznego napisu „Logo”: w zaokrąglonym kwadracie
 * pojawia się monogram drużyny albo tarcza `T.` marki Talent.
 */
export function PodsumowanieDniaMobile({
  imieTrenera = null,
  druzyna = null,
}: {
  /** Imię trenera z metadanych konta — powitanie personalne zamiast ogólnego. */
  imieTrenera?: string | null;
  /** Aktywna drużyna: herb albo monogram w kwadracie obok powitania. */
  druzyna?: DruzynaPulpitu | null;
}) {
  return (
    <section aria-label="Powitanie" className="mb-3 flex items-center gap-3">
      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface-2">
        {druzyna?.logoUrl ? (
          <Image
            src={druzyna.logoUrl}
            alt=""
            width={44}
            height={44}
            className="h-full w-full object-contain p-1"
          />
        ) : (
          <span
            aria-hidden="true"
            className="text-sm font-black leading-none tracking-tight text-ok"
          >
            {monogramDruzyny(druzyna?.nazwa)}
          </span>
        )}
      </div>
      <h2 className="min-w-0 truncate text-lg font-black leading-tight text-fg">
        {powitanieTrenera(imieTrenera, false)}
      </h2>
    </section>
  );
}

/**
 * Dwie pierwsze litery nazwy drużyny (bez rocznika), a przy braku nazwy —
 * tarcza `T.`. Dzięki temu kwadrat nigdy nie jest pusty i nie zawiera napisu
 * „Logo”, który wcześniej bywał technicznym fallbackiem.
 */
function monogramDruzyny(nazwa?: string | null): string {
  const slowa =
    nazwa
      ?.trim()
      .split(/\s+/)
      .filter((slowo) => slowo && !/^\d{4}$/.test(slowo)) ?? [];
  const litery = slowa
    .map((slowo) => slowo.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return litery || 'T.';
}
