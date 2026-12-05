'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { aktualizujProfil } from '@/app/(app)/ustawienia/actions';
import type { DruzynaRola } from '@/lib/druzyny-types';

export function ProfilForm({
  initialImie,
  initialNazwisko,
  email,
  rola,
}: {
  initialImie: string;
  initialNazwisko: string;
  email: string;
  rola: DruzynaRola | null;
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Imię
          </label>
          <input
            name="imie"
            type="text"
            defaultValue={initialImie}
            placeholder="np. Jan"
            className="w-full bg-[#1e293b] text-white border border-[#334155] rounded-xl px-4 py-2.5 outline-none focus:border-green-400/50 transition-colors"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Nazwisko
          </label>
          <input
            name="nazwisko"
            type="text"
            defaultValue={initialNazwisko}
            placeholder="np. Kowalski"
            className="w-full bg-[#1e293b] text-white border border-[#334155] rounded-xl px-4 py-2.5 outline-none focus:border-green-400/50 transition-colors"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Adres E-mail
        </label>
        <input
          type="email"
          value={email}
          disabled
          className="w-full bg-[#1e293b]/50 text-slate-400 border border-[#334155]/50 rounded-xl px-4 py-2.5 outline-none cursor-not-allowed"
        />
        <p className="text-[10px] text-slate-500 mt-1">Adresu e-mail nie można zmienić.</p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
          Rola w aktywnej drużynie
        </label>
        <div className="w-full bg-[#1e293b]/50 text-white border border-[#334155]/50 rounded-xl px-4 py-2.5">
          {etykietaRoli}
        </div>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 bg-green-500 hover:bg-green-400 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all disabled:opacity-60 disabled:cursor-wait"
        >
          <Save className="w-4 h-4" />
          {isPending ? 'Zapisywanie...' : 'Zapisz profil'}
        </button>
      </div>
    </form>
  );
}