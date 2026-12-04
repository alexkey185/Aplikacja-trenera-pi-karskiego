'use client';

import Link from 'next/link';
import { dodajDruzyna } from './actions';
import { Check, Hash, Palette, Save, Users, X } from 'lucide-react';
import { SubmitButton } from '@/components/SubmitButton';

const KOLORY = [
  { value: 'green', bg: 'bg-green-500', ring: 'peer-checked:ring-green-400' },
  { value: 'blue', bg: 'bg-blue-500', ring: 'peer-checked:ring-blue-400' },
  { value: 'purple', bg: 'bg-purple-500', ring: 'peer-checked:ring-purple-400' },
  { value: 'orange', bg: 'bg-orange-500', ring: 'peer-checked:ring-orange-400' },
  { value: 'red', bg: 'bg-red-500', ring: 'peer-checked:ring-red-400' },
  { value: 'yellow', bg: 'bg-yellow-500', ring: 'peer-checked:ring-yellow-400' },
  { value: 'pink', bg: 'bg-pink-500', ring: 'peer-checked:ring-pink-400' },
  { value: 'slate', bg: 'bg-slate-500', ring: 'peer-checked:ring-slate-400' },
];

export function NowaDruzynaForm({
  onCancel,
}: {
  onCancel?: () => void;
}) {
  return (
    <form
      action={dodajDruzyna}
      className="bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-3xl p-6 space-y-5 animate-fadeIn shadow-2xl shadow-black/60"
    >
      <label className="block group">
        <div className="flex items-center gap-2 mb-1.5">
          <Users className="w-3.5 h-3.5 text-white/50 group-focus-within:text-green-400 transition-colors" />
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">
            Nazwa drużyny <span className="text-green-400 ml-1">*</span>
          </span>
        </div>
        <div className="bg-white/5 border border-white/15 focus-within:border-green-400/60 focus-within:bg-white/10 rounded-xl px-3 transition-all">
          <input
            name="nazwa"
            type="text"
            required
            maxLength={80}
            placeholder="np. Orły 2012"
            className="w-full bg-transparent border-0 outline-none text-white placeholder:text-white/40 py-2"
          />
        </div>
      </label>

      <label className="block group">
        <div className="flex items-center gap-2 mb-1.5">
          <Hash className="w-3.5 h-3.5 text-white/50 group-focus-within:text-green-400 transition-colors" />
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">
            Rocznik
          </span>
        </div>
        <div className="bg-white/5 border border-white/15 focus-within:border-green-400/60 focus-within:bg-white/10 rounded-xl px-3 transition-all">
          <input
            name="rocznik"
            type="number"
            min={1900}
            max={2100}
            placeholder="np. 2012"
            className="w-full bg-transparent border-0 outline-none text-white placeholder:text-white/40 py-2"
          />
        </div>
      </label>

      <fieldset>
        <div className="flex items-center gap-2 mb-2">
          <Palette className="w-3.5 h-3.5 text-white/50" />
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">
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
                <Check className="w-5 h-5 text-white opacity-0 peer-checked:opacity-100 transition-opacity" strokeWidth={3} />
              </div>
            </label>
          ))}
        </div>
        <p className="text-[10px] text-white/40 mt-2">
          Kolor pojawi się jako odznaka drużyny w przełączniku.
        </p>
      </fieldset>

      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white/70 hover:text-white font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </button>
        ) : (
          <Link
            href="/druzyny"
            className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white/70 hover:text-white font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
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
