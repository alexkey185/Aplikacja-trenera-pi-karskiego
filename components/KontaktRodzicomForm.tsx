'use client';

import { useActionState } from 'react';
import { Loader2 } from 'lucide-react';

import { zapiszKontaktRodzicom, type KontaktRodzicomState } from '@/lib/kontakt-akcje';

/**
 * Sekcja „Kontakt dla rodziców” w Ustawieniach trenera/kierownika.
 *
 * Numer telefonu (`type="tel"`) i przełącznik zgody. Zgoda jest domyślnie
 * WYŁĄCZONA — nikt nie ujawnia numeru bez świadomej decyzji, a rodzic przy
 * wyłączonej zgodzie widzi wyłącznie dotychczasowy kontakt e-mailowy.
 */
export function KontaktRodzicomForm({
  telefon,
  pokazuj,
}: {
  telefon: string;
  pokazuj: boolean;
}) {
  const [stan, akcja, trwa] = useActionState<KontaktRodzicomState, FormData>(
    zapiszKontaktRodzicom,
    null,
  );

  return (
    <form action={akcja} className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Numer telefonu (opcjonalnie)
        </span>
        <input
          type="tel"
          name="telefon_kontaktowy"
          defaultValue={telefon}
          maxLength={24}
          inputMode="tel"
          autoComplete="tel"
          placeholder="np. 600 100 200"
          className="min-h-[44px] w-full rounded-xl border border-line bg-surface-2 px-3 text-base text-fg placeholder:text-fg-faint md:text-sm"
        />
      </label>

      <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold text-fg-soft">
        <input
          type="checkbox"
          name="pokazuj_telefon_rodzicow"
          defaultChecked={pokazuj}
          className="h-4 w-4"
        />
        Pokazuj mój numer rodzicom
      </label>

      <p className="text-[11px] leading-relaxed text-fg-muted">
        Rodzic widzi wtedy przyciski „Zadzwoń”, „SMS” i „WhatsApp” na karcie dziecka.
        Bez tej zgody zostaje sam e-mail.
      </p>

      <button
        type="submit"
        disabled={trwa}
        className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 rounded-xl border border-line bg-overlay-1 px-4 text-xs font-bold text-fg transition-colors hover:bg-overlay-2 disabled:opacity-60"
      >
        {trwa && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
        Zapisz kontakt
      </button>

      {stan?.error && (
        <p role="alert" className="text-[11px] font-semibold text-danger-strong">
          {stan.error}
        </p>
      )}
      {stan?.ok && <p className="text-[11px] font-semibold text-ok">{stan.ok}</p>}
    </form>
  );
}
