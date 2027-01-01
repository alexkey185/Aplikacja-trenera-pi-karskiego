'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Trash2, Calendar, Repeat } from 'lucide-react';
import { usunTreningZakres } from './[id]/edytuj/actions';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { UsunieteWydarzenie } from '@/lib/kalendarz-usuwanie';

export function DeleteEventButton({
  id,
  cyklId,
  size = 'sm',
  variant = 'icon',
  onUsunieto,
}: {
  id: number;
  cyklId?: string | null;
  size?: 'sm' | 'md';
  variant?: 'icon' | 'tile';
  /**
   * Po udanym usunięciu (pojedynczego wydarzenia albo całej serii) — wołane
   * PRZED toastem, żeby rodzic (kalendarz) zdążył schować usunięte wiersze
   * i zamknąć modal dnia; toast „Wydarzenie usunięte” widać wtedy już nad
   * widokiem Planu. Przy błędzie nie jest wołane — modal zostaje otwarty.
   */
  onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;
}) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<'single' | 'all'>('single');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const isCyclic = !!cyklId;

  const btnClass =
    variant === 'tile'
      ? 'inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/5 hover:bg-red-500/15 border border-red-400/25 hover:border-red-400/50 text-danger-strong/80 hover:text-danger-soft text-xs font-semibold transition-all disabled:opacity-50'
      : size === 'md'
      ? 'w-9 h-9 rounded-xl bg-red-500/5 hover:bg-red-500/20 border border-red-400/20 hover:border-red-400/50 flex items-center justify-center text-danger/60 hover:text-danger-strong transition-all disabled:opacity-50'
      : 'w-8 h-8 rounded-lg bg-red-500/5 hover:bg-red-500/20 border border-red-400/20 hover:border-red-400/50 flex items-center justify-center text-danger/60 hover:text-danger-strong transition-all disabled:opacity-50';

  const iconClass =
    variant === 'tile' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  const handleDelete = () => {
    // Podwójne tapnięcie w „Usuń” nie może wysłać dwóch żądań — przycisk
    // potwierdzenia jest dodatkowo wyłączony przez `loading={isPending}`.
    if (isPending) return;

    const finalScope = isCyclic ? scope : 'single';
    startTransition(async () => {
      try {
        const result = await usunTreningZakres(id, finalScope);

        if ('error' in result) {
          toast.error('Nie udało się usunąć', {
            description: result.error,
          });
          return;
        }

        setOpen(false);

        // Najpierw sprzątamy widok (kalendarz chowa usunięte wiersze
        // i zamyka modal dnia), potem pokazujemy toast — ma się pojawić już
        // nad widokiem Planu, a nie nad wciąż otwartym modalem.
        onUsunieto?.({
          id,
          cyklId: finalScope === 'all' ? cyklId ?? null : null,
        });

        if (finalScope === 'all' && result.count > 1) {
          toast.success('Cała seria usunięta', {
            description: `Usunięto ${result.count} treningów z cyklu`,
          });
        } else {
          toast.success('Wydarzenie usunięte');
        }

        router.refresh();
      } catch (error) {
        // Wyjątek z Server Action w buildzie produkcyjnym ma zamaskowaną treść
        // (Next.js podmienia `message` na angielski komunikat techniczny), więc
        // do tosta idzie stały polski tekst, a oryginał trafia do konsoli.
        console.error('Błąd usuwania wydarzenia:', error);
        toast.error('Nie udało się usunąć wydarzenia', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        disabled={isPending}
        className={btnClass}
        title="Usuń wydarzenie"
        aria-label="Usuń wydarzenie"
      >
        <Trash2 className={iconClass} />
        {variant === 'tile' && <span className="hidden md:inline">Usuń</span>}
      </button>

      <ConfirmDialog
        open={open}
        title={isCyclic ? 'Usunąć z serii?' : 'Usunąć to wydarzenie?'}
        variant="danger"
        confirmLabel={
          isPending ? 'Usuwanie...' : isCyclic && scope === 'all' ? 'Usuń serię' : 'Usuń'
        }
        loading={isPending}
        onCancel={() => setOpen(false)}
        onConfirm={handleDelete}
        message={
          isCyclic ? (
            <div className="space-y-3">
              <p className="text-sm">
                Ten trening jest częścią <span className="font-bold text-fg">cyklu</span>. Co
                chcesz usunąć?
              </p>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setScope('single')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    scope === 'single'
                      ? 'bg-blue-500/15 border-blue-400/60 ring-1 ring-blue-400/30'
                      : 'bg-overlay-1 border-line hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-info" />
                    <div className="text-xs font-bold text-fg">Tylko ten dzień</div>
                  </div>
                  <div className="text-[10px] text-fg-muted leading-tight">
                    Usuwa wybrany trening
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    scope === 'all'
                      ? 'bg-purple-500/15 border-purple-400/60 ring-1 ring-purple-400/30'
                      : 'bg-overlay-1 border-line hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <Repeat className="w-3.5 h-3.5 text-fun" />
                    <div className="text-xs font-bold text-fg">Cała seria</div>
                  </div>
                  <div className="text-[10px] text-fg-muted leading-tight">
                    Usuwa wszystkie z cyklu
                  </div>
                </button>
              </div>
              <div className="bg-red-500/10 border border-red-400/30 rounded-lg p-2 text-xs text-danger-soft">
                ⚠️ Zostaną usunięte też wpisy obecności.{' '}
                <strong>Tej operacji nie można cofnąć.</strong>
              </div>
            </div>
          ) : (
            <>
              Usuną się też wszystkie wpisy obecności dla tego treningu.
              <br />
              <br />
              <span style={{ color: 'var(--color-danger)' }}>Tej operacji nie można cofnąć.</span>
            </>
          )
        }
      />
    </>
  );
}