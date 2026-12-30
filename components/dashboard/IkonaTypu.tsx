import { Calendar as CalendarIcon, Dumbbell, Flame, Target, Trophy } from 'lucide-react';

/**
 * Ikona wydarzenia wg typu z bazy (`trening` | `trening_motoryczny` | `mecz` |
 * `sparing` | `turniej`). Wydzielone z widoków pulpitu, bo ten sam mapping był
 * potrzebny w trzech miejscach (lista tygodnia, nadchodzące, modal dnia).
 */
export function IkonaTypu({ typ, className }: { typ: string; className?: string }) {
  if (typ === 'mecz') return <Trophy className={className} />;
  if (typ === 'sparing') return <Flame className={className} />;
  if (typ === 'turniej') return <Target className={className} />;
  if (typ === 'trening_motoryczny') return <Dumbbell className={className} />;
  return <CalendarIcon className={className} />;
}
