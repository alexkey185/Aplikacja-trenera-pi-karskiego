'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Loader2, Megaphone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { KopiujWiadomosc } from '@/components/KopiujWiadomosc';
import { dodajOgloszenie, usunOgloszenie } from '@/lib/ogloszenia-akcje';
import {
  aktywneOgloszenia,
  tekstOgloszeniaNaWhatsApp,
  type Ogloszenie,
} from '@/lib/ogloszenia';
import { OGLOSZENIE_TRESC_MAX } from '@/lib/schemas';

/**
 * Zwijany panel „Ogłoszenie dla rodziców” na Pulpicie trenera.
 *
 * Jedno miejsce, w którym kadra pisze krótką informację do rodziców drużyny
 * (max 280 znaków) i wybiera, jak długo ma być widoczna. Bez nowej zakładki
 * w nawigacji i bez czatu — ogłoszenie ląda na górze panelu rodzica, a przy
 * zaznaczonym „Wyślij push” leci też powiadomienie.
 *
 * Lista pod formularzem pokazuje aktywne ogłoszenia z akcjami: „Kopiuj na
 * WhatsApp” (dla rodziców bez pusha) i „Usuń”.
 */
export function OgloszenieDlaRodzicow({
  druzyny,
  ogloszenia,
}: {
  /** Drużyny, w których użytkownik jest kadrą (admin / trener). */
  druzyny: { id: string; nazwa: string }[];
  ogloszenia: Ogloszenie[];
}) {
  const router = useRouter();
  const [otwarte, setOtwarte] = useState(false);
  const [druzynaId, setDruzynaId] = useState(druzyny[0]?.id ?? '');
  const [tresc, setTresc] = useState('');
  const [dniWaznosci, setDniWaznosci] = useState<number | null>(7);
  const [wyslijPush, setWyslijPush] = useState(true);
  const [trwa, setTrwa] = useState(false);

  const aktywne = aktywneOgloszenia(ogloszenia, 5);
  if (druzyny.length === 0) return null;

  const opublikuj = async () => {
    if (!tresc.trim()) {
      toast.error('Napisz treść ogłoszenia.');
      return;
    }
    setTrwa(true);
    try {
      const wynik = await dodajOgloszenie({ druzynaId, tresc, dniWaznosci, wyslijPush });
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      setTresc('');
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się opublikować ogłoszenia');
    } finally {
      setTrwa(false);
    }
  };

  const usun = async (id: string) => {
    setTrwa(true);
    try {
      const wynik = await usunOgloszenie(id);
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się usunąć ogłoszenia');
    } finally {
      setTrwa(false);
    }
  };

  return (
    <section
      className="mb-3 rounded-2xl border border-line bg-surface-1/80 animate-fadeIn"
      data-testid="ogloszenie-dla-rodzicow"
    >
      <button
        type="button"
        onClick={() => setOtwarte((poprzednie) => !poprzednie)}
        aria-expanded={otwarte}
        className="flex min-h-[44px] w-full touch-manipulation items-center gap-2 rounded-2xl px-4 py-3 text-left"
      >
        <Megaphone className="h-4 w-4 flex-shrink-0 text-info" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-fg">
          Ogłoszenie dla rodziców
        </span>
        {aktywne.length > 0 && (
          <span className="rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-info">
            {aktywne.length}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 flex-shrink-0 text-fg-muted transition-transform ${otwarte ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {otwarte && (
        <div className="border-t border-line px-4 py-3">
          {druzyny.length > 1 && (
            <label className="mb-2 block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Drużyna
              </span>
              <select
                value={druzynaId}
                onChange={(e) => setDruzynaId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-line bg-surface-1 px-3 text-base text-fg md:text-sm"
              >
                {druzyny.map((druzyna) => (
                  <option key={druzyna.id} value={druzyna.id}>
                    {druzyna.nazwa}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
              Treść (max {OGLOSZENIE_TRESC_MAX} znaków)
            </span>
            <textarea
              value={tresc}
              onChange={(e) => setTresc(e.target.value.slice(0, OGLOSZENIE_TRESC_MAX))}
              rows={3}
              maxLength={OGLOSZENIE_TRESC_MAX}
              placeholder="np. W piątek zajęcia na hali — proszę o buty halowe."
              className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-base text-fg placeholder:text-fg-faint md:text-sm"
            />
            <span className="mt-1 block text-right text-[11px] tabular-nums text-fg-muted">
              {tresc.length}/{OGLOSZENIE_TRESC_MAX}
            </span>
          </label>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {[3, 7, 14].map((dni) => (
              <button
                key={dni}
                type="button"
                onClick={() => setDniWaznosci(dni)}
                aria-pressed={dniWaznosci === dni}
                className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  dniWaznosci === dni
                    ? 'border-info/50 bg-info/15 text-info'
                    : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
                }`}
              >
                {dni} dni
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDniWaznosci(null)}
              aria-pressed={dniWaznosci === null}
              className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-colors ${
                dniWaznosci === null
                  ? 'border-info/50 bg-info/15 text-info'
                  : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
              }`}
            >
              Bez terminu
            </button>
          </div>

          <label className="mt-2 flex min-h-[44px] items-center gap-2 text-xs font-semibold text-fg-soft">
            <input
              type="checkbox"
              checked={wyslijPush}
              onChange={(e) => setWyslijPush(e.target.checked)}
              className="h-4 w-4"
            />
            Wyślij push do rodziców
          </label>

          <button
            type="button"
            onClick={() => void opublikuj()}
            disabled={trwa}
            className="mt-2 inline-flex min-h-[44px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-60"
          >
            {trwa && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Opublikuj
          </button>

          {aktywne.length > 0 && (
            <ul className="mt-4 space-y-2">
              {aktywne.map((ogloszenie) => (
                <li
                  key={ogloszenie.id}
                  className="rounded-xl border border-line bg-overlay-1 px-3 py-2"
                >
                  <p className="whitespace-pre-line break-words text-xs leading-relaxed text-fg">
                    {ogloszenie.tresc}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <KopiujWiadomosc
                      tekst={tekstOgloszeniaNaWhatsApp({
                        tresc: ogloszenie.tresc,
                        druzynaNazwa: ogloszenie.druzynaNazwa,
                      })}
                    />
                    <button
                      type="button"
                      onClick={() => void usun(ogloszenie.id)}
                      disabled={trwa}
                      className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 whitespace-nowrap rounded-xl border border-danger-pill-line bg-danger-pill-bg px-3 text-xs font-semibold text-danger-strong transition-colors hover:bg-danger-solid hover:text-on-danger disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                      Usuń
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
