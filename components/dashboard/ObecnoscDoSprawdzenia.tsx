import Link from 'next/link';
import { ArrowRight, ClipboardCheck } from 'lucide-react';
import type { AttendanceToCheck } from '@/lib/dashboard-types';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import { formatTypWydarzenia } from '@/lib/dashboard-prezentacja';

/**
 * Sekcja „Obecność do sprawdzenia” — identyczna w widoku mobilnym i desktopowym
 * (różni się tylko gęstością i etykietą akcji, dlatego `wariant`).
 *
 * Wcześniej ten sam blok był przeklejony w obu plikach pulpitu, więc każda
 * zmiana treści wymagała dwóch edycji.
 */
export function ObecnoscDoSprawdzenia({
  wydarzenia,
  wariant,
}: {
  wydarzenia: AttendanceToCheck[];
  wariant: 'mobile' | 'desktop';
}) {
  if (wydarzenia.length === 0) return null;

  const mobile = wariant === 'mobile';

  return (
    <section
      aria-label="Obecność do sprawdzenia"
      className={`rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5 md:p-4 ${
        mobile ? 'mb-3' : 'mb-5'
      }`}
    >
      <div className="flex items-start gap-3">
        <ClipboardCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-warn-strong" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-warn-soft">Obecność do sprawdzenia</h2>
          <p className="mt-1 text-xs text-warn-soft/70">
            Po terminie bez wpisów obecności: {wydarzenia.length}.
          </p>
        </div>
      </div>
      <div className={`mt-2 md:mt-3 ${mobile ? 'space-y-1.5' : 'space-y-2'}`}>
        {wydarzenia.map((wydarzenie) => (
          <Link
            key={wydarzenie.id}
            href={linkObecnosci(wydarzenie.id, 'pulpit')}
            prefetch={false}
            className={`flex items-center justify-between gap-3 rounded-xl bg-surface-0/40 px-3 py-2 md:py-2.5 text-fg/90 ${
              mobile
                ? 'gap-2 text-xs active:bg-surface-1'
                : 'text-sm transition-colors hover:bg-surface-0/70'
            }`}
          >
            <span className="min-w-0 truncate">
              {new Date(wydarzenie.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                day: 'numeric',
                month: 'short',
              })}
              {' · '}
              {wydarzenie.godzina.slice(0, 5)}
              {' · '}
              {formatTypWydarzenia(wydarzenie.typ)}
              {wydarzenie.przeciwnik && ` vs ${wydarzenie.przeciwnik}`}
              {wydarzenie.druzyna_nazwa && ` · ${wydarzenie.druzyna_nazwa}`}
            </span>
            {mobile ? (
              <ArrowRight className="h-4 w-4 flex-shrink-0 text-warn-strong" />
            ) : (
              <span className="flex flex-shrink-0 items-center gap-1 text-xs font-semibold text-warn-strong">
                Uzupełnij
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
