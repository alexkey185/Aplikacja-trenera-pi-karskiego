'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Mail, Save, Shield } from 'lucide-react';
import { aktualizujProfil } from '@/lib/profil-akcje';
import type { DruzynaRola } from '@/lib/druzyny-types';

/**
 * Formularz profilu dla obu paneli.
 *
 * Różnica między trenerem a rodzicem to jedno pole: rola w aktywnej drużynie.
 * Trener przekazuje `rola` (także `null` — wtedy pokazujemy „Brak aktywnej
 * drużyny”), rodzic nie przekazuje nic i pola po prostu nie ma.
 *
 * E-mail i rola są tylko do odczytu, więc NIE udają pól formularza: e-mail to
 * wiersz informacyjny, a rola plakietka. Wcześniej oba miały tło i ramkę
 * identyczną jak edytowalne imię/nazwisko, co na telefonie myliło (użytkownik
 * klikał w „pole”, które nic nie robi).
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

      {/* Adres e-mail: wiersz informacyjny, nie pole — nie da się go zmienić. */}
      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-fg-muted">
          Adres E-mail
        </span>
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-line bg-overlay-1/40 px-4 py-2.5 text-sm text-fg-soft">
          <Mail className="h-4 w-4 flex-shrink-0 text-fg-muted" aria-hidden />
          <span className="min-w-0 break-all">{email}</span>
        </div>
        <p className="mt-1 text-[10px] text-fg-muted">Adresu e-mail nie można zmienić.</p>
      </div>

      {rola !== undefined && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            Rola w aktywnej drużynie
          </span>
          {/* Plakietka, a nie pole: rola wynika z drużyny, nie z formularza. */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              rola === null
                ? 'border-line bg-overlay-1 text-fg-muted'
                : 'border-green-400/30 bg-green-500/10 text-ok'
            }`}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {etykietaRoli}
          </span>
        </div>
      )}

      <div className="pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-500 px-5 py-2.5 text-sm font-bold text-fg transition-all hover:bg-green-400 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          <Save className="w-4 h-4" />
          {isPending ? 'Zapisywanie...' : 'Zapisz profil'}
        </button>
      </div>
    </form>
  );
}
