'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { aktualizujDruzyna, usunDruzyna } from './actions';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ClubLogoUpload } from '@/components/ClubLogoUpload';
import { Users, Hash, Palette, Save, Check, Trash2, AlertTriangle, X } from 'lucide-react';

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

type Druzyna = {
  id: string;
  nazwa: string;
  rocznik: number | null;
  kolor: string;
  logo_url: string | null;
};

export function EdytujDruzynaForm({
  druzyna,
}: {
  druzyna: Druzyna;
}) {
  return (
    <form
        action={aktualizujDruzyna.bind(null, druzyna.id)}
        className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 space-y-5 animate-fadeIn shadow-2xl shadow-black/60"
      >
        <div className="pb-5 border-b border-line">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-3.5 h-3.5 text-fg-muted" />
            <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
              Logo drużyny
            </span>
          </div>
          <ClubLogoUpload druzynaId={druzyna.id} currentLogo={druzyna.logo_url} />
        </div>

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
              defaultValue={druzyna.nazwa}
              className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2"
            />
          </div>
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
              defaultValue={druzyna.rocznik ?? ''}
              placeholder="np. 2012"
              className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2"
            />
          </div>
        </label>

        <fieldset>
          <div className="flex items-center gap-2 mb-2">
            <Palette className="w-3.5 h-3.5 text-fg-muted" />
            <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">
              Kolor drużyny
            </span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {KOLORY.map((k) => (
              <label key={k.value} className="cursor-pointer" title={k.value}>
                <input
                  type="radio"
                  name="kolor"
                  value={k.value}
                  defaultChecked={druzyna.kolor === k.value}
                  className="peer sr-only"
                />
                <div
                  className={`relative w-10 h-10 rounded-xl ${k.bg} transition-all peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-offset-slate-900 ${k.ring} hover:scale-105 flex items-center justify-center`}
                >
                  <Check
                    className="w-5 h-5 text-fg opacity-0 peer-checked:opacity-100 transition-opacity"
                    strokeWidth={3}
                  />
                </div>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex gap-2 pt-2">
          <Link
            href="/druzyny"
            className="flex-1 flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" />
            Anuluj
          </Link>
          <button
            type="submit"
            className="group flex-1 flex items-center justify-center gap-2 bg-gradient-to-br from-ok-solid to-ok-solid-hover hover:from-ok-solid-hover hover:to-ok-solid-hover text-on-ok font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5 text-sm md:text-base"
          >
            <Save className="w-4 h-4 group-hover:scale-110 transition-transform flex-shrink-0" />
            <span>
              Zapisz<span className="hidden sm:inline"> zmiany</span>
            </span>
          </button>
        </div>
    </form>
  );
}

export function DruzynaDangerZone({
  druzyna,
  liczbaZawodnikow,
  liczbaTreningow,
  czyWlasciciel,
}: {
  druzyna: Druzyna;
  liczbaZawodnikow: number;
  liczbaTreningow: number;
  /**
   * Usuwanie drużyny należy wyłącznie do właściciela (`druzyny.user_id`).
   * Zaproszony kierownik (`admin`) widzi tylko informację — RLS
   * `teams_delete_owner` i akcja `usunDruzyna` i tak by odmówiły.
   */
  czyWlasciciel: boolean;
}) {
  const [openDelete, setOpenDelete] = useState(false);
  const deleteFormRef = useRef<HTMLFormElement>(null);
  const maDane = liczbaZawodnikow > 0 || liczbaTreningow > 0;

  return (
    <>
      <section className="bg-red-500/[0.03] backdrop-blur-md border border-red-400/20 rounded-3xl p-5 animate-fadeIn shadow-2xl shadow-black/60">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-danger" />
          <h3 className="text-xs font-bold text-danger/90 uppercase tracking-widest">
            Strefa niebezpieczna
          </h3>
        </div>
        {czyWlasciciel ? (
          <>
            <p className="text-xs text-fg-muted mb-4 leading-relaxed">
              Usunięcie drużyny jest nieodwracalne. Kaskadowo usunie wszystkich jej zawodników,
              treningi i wpisy obecności.
            </p>
            <button
              type="button"
              onClick={() => setOpenDelete(true)}
              className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-400/30 hover:border-red-400/50 text-danger-strong hover:text-danger-soft font-semibold py-3.5 rounded-2xl text-sm transition-all"
            >
              <Trash2 className="w-4 h-4" />
              Usuń drużynę
            </button>
          </>
        ) : (
          <p className="text-xs text-fg-muted leading-relaxed">
            Usunięcie drużyny jest dostępne wyłącznie dla jej właściciela. Jako kierownik
            możesz edytować dane drużyny i zarządzać sztabem.
          </p>
        )}
      </section>

      <form ref={deleteFormRef} action={usunDruzyna} className="hidden">
        <input type="hidden" name="id" value={druzyna.id} />
      </form>

      <ConfirmDialog
        open={openDelete}
        title="Usunąć drużynę?"
        variant="danger"
        confirmLabel="Usuń trwale"
        cancelLabel="Anuluj"
        message={
          <div className="space-y-3">
            <p className="text-sm">
              Drużyna <strong className="text-fg">{druzyna.nazwa}</strong> zostanie usunięta nieodwracalnie.
            </p>
            {maDane && (
              <div className="bg-red-500/10 border border-red-400/30 rounded-xl p-3 text-xs space-y-1">
                <div className="text-danger-strong font-bold uppercase tracking-wider text-[10px]">
                  Zostaną usunięte:
                </div>
                {liczbaZawodnikow > 0 && (
                  <div className="flex items-center gap-2 text-fg/80">
                    <span className="text-danger font-bold">•</span>
                    <span>
                      <strong className="text-danger-strong">{liczbaZawodnikow}</strong>{' '}
                      {liczbaZawodnikow === 1 ? 'zawodnik' : 'zawodników'}{' '}
                      z całą historią obecności
                    </span>
                  </div>
                )}
                {liczbaTreningow > 0 && (
                  <div className="flex items-center gap-2 text-fg/80">
                    <span className="text-danger font-bold">•</span>
                    <span>
                      <strong className="text-danger-strong">{liczbaTreningow}</strong>{' '}
                      {liczbaTreningow === 1 ? 'trening' : 'treningów'} i mecze
                    </span>
                  </div>
                )}
              </div>
            )}
            <p className="text-danger font-bold text-sm">
              Tej operacji nie można cofnąć.
            </p>
          </div>
        }
        onCancel={() => setOpenDelete(false)}
        onConfirm={() => {
          deleteFormRef.current?.requestSubmit();
          setOpenDelete(false);
        }}
      />
    </>
  );
}