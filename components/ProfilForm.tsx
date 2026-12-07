'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { aktualizujProfil } from '@/lib/profil-akcje';
import type { DruzynaRola } from '@/lib/druzyny-types';

/**
 * Formularz profilu dla obu paneli.
 *
 * Różnica między trenerem a rodzicem to jedno pole: rola w aktywnej drużynie.
 * Trener przekazuje `rola` (także `null` — wtedy pokazujemy „Brak aktywnej
 * drużyny”), rodzic nie przekazuje nic i pola po prostu nie ma.
 */
export function ProfilForm({
  initialImie,
  initialNazwisko,
  email,
  rola,
}: {
  initialImie: string;
  initialNazwisko: string;
  email: string;
  rola?: DruzynaRola | null;
}) {
  const [isPending, startTransition] = useTransition();
  const etykietaRoli =
    rola === 'admin' ? 'Kierownik' : rola === 'trener' ? 'Trener' : 'Brak aktywnej drużyny';

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await aktualizujProfil(formData);
      if (res?.error) {
        toast.error('Błąd', { description: res.error });
      } else if (res?.success) {
        toast.success('Profil zaktualizowany');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-fg-muted">
            Imię
          </label>
          <input
            name="imie"
            type="text"
            defaultValue={initialImie}
            placeholder="np. Jan"
            className="w-full rounded-xl border border-surface-3 bg-surface-2 px-4 py-2.5 text-fg outline-none transition-colors focus:border-green-400/50"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-fg-muted">
            Nazwisko
          </label>
          <input
            name="nazwisko"
            type="text"
            defaultValue={initialNazwisko}
            placeholder="np. Kowalski"
            className="w-full rounded-xl border border-surface-3 bg-surface-2 px-4 py-2.5 text-fg outline-none transition-colors focus:border-green-400/50"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-fg-muted">
          Adres E-mail
        </label>
        <input
          type="email"
          value={email}
          disabled
          className="w-full cursor-not-allowed rounded-xl border border-surface-3/50 bg-surface-2/50 px-4 py-2.5 text-fg-muted outline-none"
        />
        <p className="mt-1 text-[10px] text-fg-muted">Adresu e-mail nie można zmienić.</p>
      </div>

      {rola !== undefined && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-fg-muted">
            Rola w aktywnej drużynie
          </label>
          <div className="w-full rounded-xl border border-surface-3/50 bg-surface-2/50 px-4 py-2.5 text-fg">
            {etykietaRoli}
          </div>
        </div>
      )}

      <div className="pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-fg transition-all hover:bg-green-400 disabled:cursor-wait disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {isPending ? 'Zapisywanie...' : 'Zapisz profil'}
        </button>
      </div>
    </form>
  );
}
