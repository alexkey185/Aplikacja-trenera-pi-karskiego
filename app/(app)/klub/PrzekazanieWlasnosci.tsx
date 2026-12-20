'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { przekazWlasnosc } from './actions';

type Kierownik = { userId: string; email: string | null; name: string | null };
type DruzynaDoPrzekazania = { id: string; nazwa: string; kierownicy: Kierownik[] };

/**
 * Przekazanie roli Właściciela drużyny wybranemu kierownikowi.
 *
 * Właściwa operacja (weryfikacja właściciela, rola `admin` nowego właściciela,
 * UPDATE `druzyny.user_id`, przepisanie sztabu, wpis w `audit_log`) dzieje się
 * w jednej transakcji RPC `transfer_team_ownership` — tutaj jest tylko jawne
 * potwierdzenie (rozwiń + zaznacz świadomość + potwierdź), żeby nie dało się
 * przekazać własności jednym przypadkowym kliknięciem.
 */
export function PrzekazanieWlasnosci({ druzyny }: { druzyny: DruzynaDoPrzekazania[] }) {
  const router = useRouter();
  const [wybor, setWybor] = useState<{ druzynaId: string; newOwnerId: string } | null>(null);
  const [potwierdzone, setPotwierdzone] = useState(false);
  const [trwa, startTransition] = useTransition();

  function anuluj() {
    setWybor(null);
    setPotwierdzone(false);
  }

  function potwierdz() {
    if (!wybor || !potwierdzone || trwa) return;
    startTransition(async () => {
      const wynik = await przekazWlasnosc(wybor.druzynaId, wybor.newOwnerId);
      if (wynik.error) {
        toast.error('Nie udało się przekazać własności', { description: wynik.error });
        return;
      }
      toast.success('Własność drużyny została przekazana');
      anuluj();
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
      <div className="mb-2 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-ok" aria-hidden />
        <h2 className="text-sm font-bold text-fg">Przekaż rolę Właściciela</h2>
      </div>
      <p className="mb-4 text-xs text-fg-muted">
        Widoczne tylko dla drużyn, których jesteś właścicielem i które mają aktywnego
        kierownika. Po przekazaniu nowy właściciel przejmuje kontrolę nad drużyną, a Ty
        zostajesz w sztabie jako kierownik.
      </p>

      <ul className="space-y-3">
        {druzyny.map((druzyna) => (
          <li key={druzyna.id} className="rounded-xl border border-line bg-overlay-1 p-3">
            <p className="text-sm font-bold text-fg">{druzyna.nazwa}</p>
            <ul className="mt-2 space-y-2">
              {druzyna.kierownicy.map((kierownik) => {
                const wlasnieTen =
                  wybor?.druzynaId === druzyna.id && wybor?.newOwnerId === kierownik.userId;
                const opis = kierownik.name
                  ? `${kierownik.name}${kierownik.email ? ` (${kierownik.email})` : ''}`
                  : (kierownik.email ?? 'Kierownik');
                return (
                  <li
                    key={kierownik.userId}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="min-w-0 break-words text-sm text-fg-soft">{opis}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWybor({ druzynaId: druzyna.id, newOwnerId: kierownik.userId });
                        setPotwierdzone(false);
                      }}
                      disabled={trwa}
                      className="min-h-10 flex-shrink-0 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg transition-colors hover:bg-overlay-2 disabled:opacity-50"
                    >
                      Przekaż rolę Właściciela
                    </button>
                    {wlasnieTen && (
                      <div className="w-full rounded-xl border border-danger/30 bg-danger/10 p-3">
                        <p className="text-xs text-fg-soft">
                          Przekazujesz własność drużyny{' '}
                          <strong className="text-fg">{druzyna.nazwa}</strong> na konto{' '}
                          <strong className="text-fg">{opis}</strong>. Tej operacji nie da się
                          cofnąć jednym kliknięciem.
                        </p>
                        <label className="mt-2 flex items-start gap-2 text-xs font-semibold text-fg">
                          <input
                            type="checkbox"
                            checked={potwierdzone}
                            onChange={(e) => setPotwierdzone(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-ok-solid"
                          />
                          Rozumiem, że tracę rolę Właściciela i zostaję kierownikiem.
                        </label>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={anuluj}
                            disabled={trwa}
                            className="min-h-10 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg transition-colors hover:bg-overlay-2 disabled:opacity-50"
                          >
                            Anuluj
                          </button>
                          <button
                            type="button"
                            onClick={potwierdz}
                            disabled={!potwierdzone || trwa}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-danger-solid px-3 text-xs font-bold text-on-danger transition-colors hover:bg-danger-solid-hover disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {trwa && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                            Potwierdź przekazanie
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
