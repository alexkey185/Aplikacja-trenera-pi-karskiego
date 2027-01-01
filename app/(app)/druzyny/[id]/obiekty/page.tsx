import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';

import { createClient } from '@/lib/supabase/server';
import { getDruzyny } from '@/lib/druzyny';
import { pobierzObiektyDruzyny } from '@/lib/obiekty-dane';
import { ObiektyKlient } from './ObiektyKlient';

/**
 * Baza adresów obiektów sportowych drużyny (`/druzyny/[id]/obiekty`).
 *
 * Zarządza nią wyłącznie kierownik (właściciel drużyny albo rola `admin`).
 * Trener, który wejdzie tu z adresu w pasku, dostaje ten sam ekran w trybie
 * tylko do odczytu — z komunikatem, kto tu rządzi. Rodzica nie wpuszczamy:
 * nie ma tej drużyny na liście `getDruzyny()`.
 */
export default async function ObiektyDruzynyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!id) notFound();

  const druzyny = await getDruzyny();
  const druzyna = druzyny.find((d) => d.id === id);
  if (!druzyna) redirect('/druzyny');

  const supabase = await createClient();
  const obiekty = await pobierzObiektyDruzyny(supabase, id);
  const czyKierownik = druzyna.rola === 'admin';

  return (
    <div className="max-w-2xl">
      <header className="mb-6 flex items-center gap-3 animate-fadeIn">
        <Link
          href={`/druzyny/${id}/edytuj`}
          className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold leading-tight text-fg">Obiekty i adresy boisk</h1>
          <p className="text-xs text-fg-muted truncate">
            {druzyna.rocznik ? `${druzyna.rocznik} · ` : ''}
            {druzyna.nazwa}
          </p>
        </div>
      </header>

      <div className="mb-4 flex items-start gap-2 rounded-2xl border border-line bg-surface-1 p-3 text-[11px] leading-snug text-fg-muted">
        <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-ok" />
        <span>
          Te obiekty podpowiadają się trenerom w formularzu wydarzenia (pole „Miejsce”).
          Trener zawsze może też wpisać własny adres.
        </span>
      </div>

      {czyKierownik ? (
        <ObiektyKlient druzynaId={id} obiekty={obiekty} />
      ) : (
        <section className="space-y-3">
          <p className="rounded-2xl border border-line bg-surface-2 px-3 py-2.5 text-xs text-fg-soft">
            Listą obiektów zarządza kierownik drużyny.
          </p>
          {obiekty.length === 0 ? (
            <p className="text-xs text-fg-muted">Kierownik nie dodał jeszcze żadnego obiektu.</p>
          ) : (
            <ul className="space-y-2">
              {obiekty.map((obiekt) => (
                <li
                  key={obiekt.id}
                  className="rounded-2xl border border-line bg-surface-1 px-3 py-2.5"
                >
                  <p className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-fg truncate">{obiekt.nazwa}</span>
                    {obiekt.czy_domowy && (
                      <span className="flex-shrink-0 rounded-full border border-ok-pill-line bg-ok-pill-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ok-strong">
                        Domowy
                      </span>
                    )}
                  </p>
                  {obiekt.adres && (
                    <p className="mt-0.5 text-[11px] text-fg-muted">{obiekt.adres}</p>
                  )}
                  {obiekt.notatki && (
                    <p className="mt-1 text-[11px] text-fg-soft">{obiekt.notatki}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
