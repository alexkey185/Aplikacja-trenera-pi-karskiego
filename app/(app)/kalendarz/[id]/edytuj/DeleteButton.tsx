'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { usunTreningZakres } from './actions';
import { Trash2, Calendar, Repeat } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';

export function DeleteButton({
  id,
  cyklId,
}: {
  id: number;
  cyklId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<'single' | 'all'>('single');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const isCyclic = !!cyklId;

  const handleDelete = () => {
    const finalScope = isCyclic ? scope : 'single';
    setOpen(false);
    startTransition(async () => {
      try {
        const result = await usunTreningZakres(id, finalScope);

        if ('error' in result) {
          toast.error('Nie udało się usunąć', {
            description: result.error,
          });
          return;
        }

        if (finalScope === 'all' && result.count > 1) {
          toast.success('Cała seria usunięta', {
            description: `Usunięto ${result.count} treningów z cyklu`,
          });
        } else {
          toast.success('Trening usunięty');
        }

        router.push('/kalendarz');
        router.refresh();
      } catch (error) {
        // Wyjątek z Server Action w buildzie produkcyjnym ma zamaskowaną treść
        // (Next.js podmienia `message` na angielski komunikat techniczny), więc
        // do tosta idzie stały polski tekst, a oryginał trafia do konsoli.
        console.error('Błąd usuwania treningu:', error);
        toast.error('Nie udało się usunąć', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={isPending}
        className="group flex items-center justify-center gap-2 bg-gradient-to-br from-red-500 to-red-700 hover:from-red-400 hover:to-red-600 text-fg font-bold px-6 py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-red-500/50 hover:-translate-y-0.5 border border-line-strong disabled:opacity-70 disabled:cursor-wait"
      >
        <Trash2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
        {isPending ? 'Usuwanie...' : 'Usuń'}
      </button>

      <ConfirmDialog
        open={open}
        title={isCyclic ? 'Usunąć z serii?' : 'Usunąć to wydarzenie?'}
        variant="danger"
        confirmLabel={isPending ? 'Usuwanie...' : scope === 'all' && isCyclic ? 'Usuń serię' : 'Usuń'}
        cancelLabel="Anuluj"
        loading={isPending}
        onCancel={() => setOpen(false)}
        onConfirm={handleDelete}
        message={
          isCyclic ? (
            <div className="space-y-3">
              <p className="text-sm">
                Ten trening jest częścią <span className="font-bold text-fg">cyklu</span>. Co chcesz usunąć?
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
             <p className="text-sm">
              Czy na pewno chcesz usunąć to wydarzenie? Zostaną usunięte też wpisy obecności.{' '}
              <strong className="text-danger">Tej operacji nie można cofnąć.</strong>
            </p>
          )
        }
      />
    </>
  );
}