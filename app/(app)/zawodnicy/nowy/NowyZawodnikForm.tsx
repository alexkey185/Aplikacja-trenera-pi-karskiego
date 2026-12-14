'use client';

import { useActionState } from 'react';
import { FormField } from '@/components/FormField';
import { Select } from '@/components/Select';
import { SubmitButton } from '@/components/SubmitButton';
import { User, Trophy, Hash, Phone, FileText, AlertCircle, X } from 'lucide-react';
import { dodajZawodnika } from './actions';
import type { FormState } from '@/lib/action-result';

export function NowyZawodnikForm({ onCancel }: { onCancel?: () => void }) {
  const [state, formAction] = useActionState<FormState, FormData>(dodajZawodnika, null);

  const err = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-5 animate-fadeIn shadow-2xl shadow-black/60">
      
      {state?.error && (
        <div className="bg-red-500/15 border border-red-400/40 rounded-xl p-3 flex items-start gap-2 text-xs text-danger-soft">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{state.error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <FormField icon={User} label="Imię" required>
          <input 
            name="imie" 
            placeholder="np. Kamil" 
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.imie ? 'text-danger' : ''}`} 
          />
          {err.imie && <p className="text-[10px] text-danger mt-1">{err.imie}</p>}
        </FormField>

        <FormField icon={User} label="Nazwisko" required>
          <input 
            name="nazwisko" 
            placeholder="np. Nowak" 
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.nazwisko ? 'text-danger' : ''}`} 
          />
          {err.nazwisko && <p className="text-[10px] text-danger mt-1">{err.nazwisko}</p>}
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <FormField icon={Trophy} label="Rocznik">
          <input 
            name="rocznik" 
            type="number" 
            placeholder="2012" 
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.rocznik ? 'text-danger' : ''}`} 
          />
          {err.rocznik && <p className="text-[10px] text-danger mt-1">{err.rocznik}</p>}
        </FormField>

        <FormField icon={Hash} label="Numer">
          <input 
            name="numer" 
            type="number" 
            placeholder="7" 
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.numer ? 'text-danger' : ''}`} 
          />
          {err.numer && <p className="text-[10px] text-danger mt-1">{err.numer}</p>}
        </FormField>
      </div>

      <FormField icon={Trophy} label="Pozycja">
        <Select
          name="pozycja"
          defaultValue=""
          options={[
            { value: '', label: '- wybierz -' },
            { value: 'Bramkarz', label: 'Bramkarz' },
            { value: 'Obrońca', label: 'Obrońca' },
            { value: 'Pomocnik', label: 'Pomocnik' },
            { value: 'Napastnik', label: 'Napastnik' },
          ]}
        />
      </FormField>

      <FormField icon={Phone} label="Kontakt do rodzica">
        <input name="kontakt_rodzica" type="tel" placeholder="600 100 200" className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2" />
      </FormField>

      <FormField icon={FileText} label="Notatki">
        <textarea name="notatki" rows={3} placeholder="np. Dobra gra lewą nogą" className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 resize-none" />
      </FormField>

      <div className="flex flex-col gap-2 pt-2 sm:flex-row">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </button>
        )}
        <div className="flex-1">
          <SubmitButton icon={User} label="Zapisz zawodnika" loadingLabel="Zapisywanie..." />
        </div>
      </div>
    </form>
  );
}