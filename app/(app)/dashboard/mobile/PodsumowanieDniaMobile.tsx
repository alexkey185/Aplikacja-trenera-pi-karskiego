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
 * pojawia się tarcza `T.` marki Talent (ikona PWA z ciemnym tłem), wypełniająca
 * cały kafelek od krawędzi do krawędzi — bez jasnej ramki, tła i paddingu.
 */
export function PodsumowanieDniaMobile({
  imieTrenera = null,
  druzyna = null,
}: {
  /** Imię trenera z metadanych konta — powitanie personalne zamiast ogólnego. */
  imieTrenera?: string | null;
  /** Aktywna drużyna: herb albo tarcza `T.` w kwadracie obok powitania. */
  druzyna?: DruzynaPulpitu | null;
}) {
  return (
    <section aria-label="Powitanie" className="mb-3 flex items-center gap-3">
      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl">
        {druzyna?.logoUrl ? (
          <Image
            src={druzyna.logoUrl}
            alt=""
            width={44}
            height={44}
            className="block h-full w-full object-cover"
          />
        ) : (
          // Ikona PWA (sygnet `t.` marki Talent) to pełny ciemny kafel marki
          // od krawędzi do krawędzi — jako zwykły <img> nie przechodzi przez
          // optymalizator SVG Nexta i nie wymaga `dangerouslyAllowSVG`.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/icons/icon.svg"
            alt=""
            width={44}
            height={44}
            className="block h-full w-full object-cover"
          />
        )}
      </div>
      <h2 className="min-w-0 truncate text-lg font-black leading-tight text-fg">
        {powitanieTrenera(imieTrenera, false)}
      </h2>
    </section>
  );
}
