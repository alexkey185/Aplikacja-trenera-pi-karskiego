import Link from 'next/link';
import { TABY_KLUBU, type TabKlubu } from '@/lib/klub';

/**
 * Przełącznik zakładek modułu `/klub`.
 *
 * Zakładka żyje w URL (`?tab=przeglad|raporty|obiekty|klub|dziennik`), więc
 * działa bez JS, można ją wysłać linkiem i odświeżyć bez utraty miejsca. Na
 * telefonie pigułki przewijają się w poziomie (`overflow-x-auto`) zamiast łamać
 * wiersz — przy 360 px pięć pełnych nazw nie mieści się w jednej linii.
 */
export function KlubTabs({ aktywna }: { aktywna: TabKlubu }) {
  return (
    <nav
      aria-label="Zakładki klubu"
      className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
    >
      {TABY_KLUBU.map((tab) => {
        const aktywnaTab = tab.id === aktywna;
        return (
          <Link
            key={tab.id}
            href={`/klub?tab=${tab.id}`}
            aria-current={aktywnaTab ? 'page' : undefined}
            className={`inline-flex min-h-11 flex-shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors ${
              aktywnaTab
                ? 'border-ok/40 bg-ok/15 text-ok'
                : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
