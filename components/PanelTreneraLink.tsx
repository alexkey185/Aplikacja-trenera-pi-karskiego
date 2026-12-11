import Link from 'next/link';
import { Shield } from 'lucide-react';
import { getDruzyny } from '@/lib/druzyny';

/**
 * Skrót „Panel trenera” w nagłówku `/rodzic/*`.
 *
 * Wydzielony do własnego komponentu, żeby layout mógł owinąć go `<Suspense>`
 * i oddać nagłówek oraz treść panelu bez czekania na to jedno zapytanie.
 * Wcześniej `getDruzyny()` stało wprost w layoucie, więc KAŻDE wejście rodzica
 * zaczynało się od dodatkowej rundy do bazy — tylko po to, żeby ustalić,
 * czy pokazać ikonę tarczy.
 *
 * Fallback jest pusty (`fallback={null}`) i to jest świadome: na telefonie
 * grupa po prawej rośnie w lewo, więc logo i treść nie drgną, gdy link
 * się dogra. Opiekun (bez roli trenera) nie widzi po nim pustego miejsca.
 */
export async function PanelTreneraLink() {
  const druzyny = await getDruzyny();
  const maPanelTrenera = druzyny.some((druzyna) => druzyna.rola !== 'rodzic');
  if (!maPanelTrenera) return null;

  return (
    <Link
      href="/dashboard"
      aria-label="Panel trenera"
      title="Panel trenera"
      className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-1/70 px-2.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
    >
      <Shield className="h-4 w-4" />
      <span className="hidden sm:inline">Panel trenera</span>
    </Link>
  );
}
