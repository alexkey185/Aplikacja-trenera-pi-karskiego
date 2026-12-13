'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { dodajDruzyna } from './actions';
import { AlertCircle, Check, Hash, Palette, Save, Users, X } from 'lucide-react';
import { SubmitButton } from '@/components/SubmitButton';
import type { FormState } from '@/lib/action-result';

const KOLORY = [
  { value: 'green', bg: 'bg-green-500', ring: 'peer-checked:ring-green-400' },
  { value: 'blue', bg: 'bg-blue-500', ring: 'peer-checked:ring-blue-400' },
  { value: 'purple', bg: 'bg-purple-500', ring: 'peer-checked:ring-purple-400' },
  { value: 'orange', bg: 'bg-orange-500', ring: 'peer-checked:ring-orange-400' },
  { value: 'red', bg: 'bg-red-500', ring: 'peer-checked:ring-red-400' },
  { value: 'yellow', bg: 'bg-yellow-500', ring: 'peer-checked:ring-yellow-400' },
  { value: 'pink', bg: 'bg-pink-500', ring: 'peer-checked:ring-pink-400' },
  { value: 'slate', bg: 'bg-slate-500', ring: 'peer-checked:ring-fg-faint' },
];

export function NowaDruzynaForm({
  onCancel,
}: {
  onCancel?: () => void;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(dodajDruzyna, null);
  const err = state?.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 space-y-5 animate-fadeIn shadow-2xl shadow-black/60"
    >
      {state?.error && (
        <div className="bg-red-500/15 border border-red-400/40 rounded-xl p-3 flex items-start gap-2 text-xs text-danger-soft">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{state.error}</span>
        </div>
      )}
      <label className="block group">
        <div className="flex items-center gap-2 mb-1.5">
          <Users className="w-3.5 h-3.5 text-fg-muted group-focus-within:text-ok transition-colors" />
          <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
            Nazwa drużyny <span className="text-ok ml-1">*</span>
          </span>
        </div>
        <div className="field-frame bg-overlay-1 border border-line focus-within:border-green-400/60 focus-within:bg-overlay-2 focus-within:ring-2 focus-within:ring-green-400/20 rounded-xl px-3 transition-all">
          <input
            name="nazwa"
            type="text"
            required
            maxLength={80}
            placeholder="np. Orły 2012"
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.nazwa ? 'text-danger' : ''}`}
          />
        </div>
        {err.nazwa && <p className="text-[10px] text-danger mt-1">{err.nazwa}</p>}
      </label>

      <label className="block group">
        <div className="flex items-center gap-2 mb-1.5">
          <Hash className="w-3.5 h-3.5 text-fg-muted group-focus-within:text-ok transition-colors" />
          <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
            Rocznik
          </span>
        </div>
        <div className="field-frame bg-overlay-1 border border-line focus-within:border-green-400/60 focus-within:bg-overlay-2 focus-within:ring-2 focus-within:ring-green-400/20 rounded-xl px-3 transition-all">
          <input
            name="rocznik"
            type="number"
            min={1900}
            max={2100}
            placeholder="np. 2012"
            className={`w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 ${err.rocznik ? 'text-danger' : ''}`}
          />
        </div>
        {err.rocznik && <p className="text-[10px] text-danger mt-1">{err.rocznik}</p>}
      </label>

      <fieldset>
        <div className="flex items-center gap-2 mb-2">
          <Palette className="w-3.5 h-3.5 text-fg-muted" />
          <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
            Kolor drużyny
          </span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {KOLORY.map((kolor, index) => (
            <label key={kolor.value} className="cursor-pointer" title={kolor.value}>
              <input
                type="radio"
                name="kolor"
                value={kolor.value}
                defaultChecked={index === 0}
                className="peer sr-only"
              />
              <div
                className={`relative w-10 h-10 rounded-xl ${kolor.bg} transition-all peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-offset-slate-900 ${kolor.ring} hover:scale-105 flex items-center justify-center`}
              >
                <Check className="w-5 h-5 text-fg opacity-0 peer-checked:opacity-100 transition-opacity" strokeWidth={3} />
              </div>
            </label>
          ))}
        </div>
        <p className="text-[10px] text-fg-faint mt-2">
          Kolor pojawi się jako odznaka drużyny w przełączniku.
        </p>
      </fieldset>

      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </button>
        ) : (
          <Link
            href="/druzyny"
            className="flex-1 flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </Link>
        )}
        <div className="flex-1">
          <SubmitButton loadingLabel="Tworzenie...">
            <Save className="w-4 h-4 flex-shrink-0" />
            <span>Utwórz drużynę</span>
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
