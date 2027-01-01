'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { aktualizujTrening } from './actions';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  Calendar as CalendarIcon, Clock, MapPin, Trophy, FileText, Save, Repeat, X, Home, Plane,
} from 'lucide-react';
import { TimePicker } from '@/components/TimePicker';
import { DatePicker } from '@/components/DatePicker';
import { Select } from '@/components/Select';
import { FormField } from '@/components/FormField';
import { PoleMiejsca } from '@/components/PoleMiejsca';
import { CzasTrwaniaPicker } from '@/components/CzasTrwaniaPicker';
import { komunikatZapisania } from '@/lib/etykiety-wydarzen';
import type { ObiektDoWyboru } from '@/lib/obiekty';

type Trening = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  /** Powiązanie z bazą obiektów (`null` = miejsce wpisane ręcznie). */
  obiekt_id?: string | null;
  notatki: string | null;
  cykl_id: string | null;
  is_home: boolean | null;
  /** Opcjonalny czas trwania w minutach (`null` = „Brak”). */
  czas_trwania_min: number | null;
  /** Trener odwołał zajęcia — formularz dostaje o tym informację w nagłówku. */
  odwolany?: boolean | null;
  powod_odwolania?: string | null;
};

export function EdytujForm({
  trening,
  obiekty = [],
  linkObiektow = null,
}: {
  trening: Trening;
  /** Obiekty sportowe drużyny wydarzenia — podpowiedzi w polu „Miejsce”. */
  obiekty?: ObiektDoWyboru[];
  /** Link „Zarządzaj obiektami →” (tylko dla kierownika drużyny). */
  linkObiektow?: string | null;
}) {
  const router = useRouter();
  const [showScopeModal, setShowScopeModal] = useState(false);
  const [pendingScope, setPendingScope] = useState<'single' | 'all'>('single');
  const [formData, setFormData] = useState<FormData | null>(null);
  const [saving, setSaving] = useState(false);
  const [typ, setTyp] = useState(trening.typ);
  const [isHome, setIsHome] = useState(trening.is_home ?? true);
  // Bieżąca wartość z bazy; `null` (kolumna pusta) = „Brak”.
  const [czasTrwania, setCzasTrwania] = useState<number | null>(trening.czas_trwania_min);

  const isCyclic = !!trening.cykl_id;
  const isMecz = typ === 'mecz' || typ === 'sparing';

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);

    if (isCyclic) {
      setFormData(fd);
      setPendingScope('single');
      setShowScopeModal(true);
      return;
    }
    void submitWithScope('single', fd);
  };

  const submitWithScope = async (scope: 'single' | 'all', fd: FormData) => {
    setSaving(true);
    try {
      const result = await aktualizujTrening(trening.id, scope, fd);

      // Akcja zwraca `{ error }` zamiast rzucać: wyjątek z Server Action ma
      // w buildzie produkcyjnym zamaskowaną treść (Next.js podmienia `message`
      // na angielski komunikat techniczny), więc błąd dotarłby do tosta w tej
      // postaci. Tędy wracają wszystkie polskie komunikaty: walidacja, kolizja,
      // limit operacji i błędy zapisu z `getErrorMessage()`.
      if ('error' in result) {
        setSaving(false);
        toast.error('Nie udało się zapisać', { description: result.error });
        return;
      }

      setShowScopeModal(false);
      setFormData(null);
      if (result.scope === 'all') {
        toast.success('Cała seria zapisana');
      } else {
        // Typ bierzemy z odpowiedzi serwera — toast ma opisywać to, co
        // faktycznie poszło do bazy, a nie domysł formularza.
        toast.success(komunikatZapisania(result.typ));
      }
      router.push('/kalendarz');
      router.refresh();
    } catch (err) {
      // Nieoczekiwany wyjątek (np. zerwane połączenie): w produkcji treść
      // wyjątku z Server Action jest zamaskowana, więc do tosta idzie stały
      // polski tekst, a oryginał trafia wyłącznie do konsoli.
      console.error('[EdytujForm] nieoczekiwany błąd zapisu:', err);
      setSaving(false);
      toast.error('Nie udało się zapisać', {
        description: 'Sprawdź połączenie i spróbuj ponownie.',
      });
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-5 animate-fadeIn shadow-2xl shadow-black/60">
        <input type="hidden" name="is_home" value={isHome ? 'true' : 'false'} />
        
        {isCyclic && (
          <div className="bg-purple-500/10 border border-purple-400/30 rounded-2xl p-3 flex items-start gap-2 text-xs text-fun-strong">
            <Repeat className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Ten trening jest częścią <span className="font-bold">cyklu</span>. Przy zapisie wybierzesz zakres zmian.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <FormField icon={CalendarIcon} label="Data" required>
            <DatePicker name="data" defaultValue={trening.data} required />
          </FormField>
          <FormField icon={Clock} label="Godzina" required>
            <TimePicker name="godzina" defaultValue={trening.godzina} />
          </FormField>
        </div>
        <CzasTrwaniaPicker wartosc={czasTrwania} onChange={setCzasTrwania} />

        <FormField icon={Trophy} label="Typ wydarzenia" required>
          <Select name="typ" value={typ} onChange={setTyp} options={[
            { value: 'trening', label: 'Trening' },
            { value: 'trening_motoryczny', label: 'Trening motoryczny' },
            { value: 'mecz', label: 'Mecz' },
            { value: 'sparing', label: 'Sparing' },
            { value: 'turniej', label: 'Turniej' },
          ]} />
        </FormField>

        {isMecz && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-3.5 h-3.5 text-fg-muted" />
              <span className="text-xs font-semibold text-fg-soft uppercase tracking-wider">Miejsce rozgrywki</span>
            </div>
            <div className="flex bg-overlay-1 border border-line rounded-xl p-1">
              <button type="button" onClick={() => setIsHome(true)} className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all ${isHome ? 'bg-green-500 text-fg shadow-lg' : 'text-fg-muted hover:text-fg'}`}>
                <Home className="w-4 h-4" /> U Siebie (Dom)
              </button>
              <button type="button" onClick={() => setIsHome(false)} className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all ${!isHome ? 'bg-orange-500 text-fg shadow-lg' : 'text-fg-muted hover:text-fg'}`}>
                <Plane className="w-4 h-4" /> Na Wyjeździe
              </button>
            </div>
          </div>
        )}

        {/* Pole „Miejsce” z podpowiedziami z bazy obiektów. Gdy wcześniej
            podpięty obiekt został usunięty przez kierownika, `obiekt_id` jest
            `null` i w polu normalnie widać zapisany tekst `treningi.miejsce`. */}
        <PoleMiejsca
          obiekty={obiekty}
          miejscePoczatkowe={trening.miejsce}
          obiektIdPoczatkowy={trening.obiekt_id ?? null}
          label={isMecz ? 'Miejsce rozgrywki' : 'Miejsce'}
          linkZarzadzania={linkObiektow}
        />

        {/* Motoryka nie ma rywala ani wyniku (tak jak zwykły trening w formularzu
            dodawania) — przy edycji ukrywamy pole tylko dla tego typu, żeby
            historycznych treningów nie dało się przypadkiem wyczyścić. */}
        {typ !== 'trening_motoryczny' && (
          <FormField icon={Trophy} label="Przeciwnik">
            <input name="przeciwnik" defaultValue={trening.przeciwnik ?? ''} autoComplete="new-password" spellCheck={false} className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2" />
          </FormField>
        )}

        {/* Ta sama treść, co w formularzu nowego wydarzenia (`treningi.notatki`
            czyta rodzic na trzech ekranach) — etykieta i podpowiedź muszą być
            identyczne, żeby trener nie pomylił pola z „Notatkami trenera”
            o zawodniku. */}
        <FormField
          icon={FileText}
          label="Informacja dla rodziców / notatka"
          hint="Widzą to rodzice zawodników — nie wpisuj tu prywatnych uwag."
        >
          <textarea
            name="notatki"
            rows={3}
            defaultValue={trening.notatki ?? ''}
            placeholder="np. Zbiórka 17:30 pod szatnią"
            spellCheck={false}
            className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 resize-none"
          />
        </FormField>

        {/* Checkbox „Powiadom rodziców” — domyślnie zaznaczony, bo trener
            zmieniający plan zwykle chce, żeby rodzice o tym wiedzieli. Push
            i tak poleci WYŁĄCZNIE przy zmianie daty, godziny albo miejsca
            (`czyIstotnaZmianaPlanu`): poprawa literówki w nocie nie wyśle nic.
            Przy edycji serii leci jeden zbiorczy alert, nie seria. */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line bg-overlay-1 px-3 py-2.5">
          <input
            type="checkbox"
            name="powiadom"
            value="true"
            defaultChecked
            className="mt-0.5 h-4 w-4 flex-shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-fg">Powiadom rodziców</span>
            <span className="block text-[11px] leading-snug text-fg-muted">
              {isCyclic
                ? 'Push poleci tylko przy zmianie godziny lub miejsca — dla całej serii jako jedno powiadomienie.'
                : 'Push poleci tylko przy zmianie daty, godziny lub miejsca.'}
            </span>
          </span>
        </label>

        <div className="flex gap-2 pt-2">
          <Link href="/kalendarz" className="flex-1 flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base">
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </Link>
          <button type="submit" disabled={saving} className="group flex-1 flex items-center justify-center gap-2 bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all disabled:opacity-70 text-sm md:text-base">
            <Save className="w-4 h-4 flex-shrink-0" />
            <span>{saving ? 'Zapisywanie...' : 'Zapisz zmiany'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={showScopeModal}
        title="Zmienić całą serię?"
        variant="warning"
        confirmLabel={saving ? 'Zapisywanie...' : 'Zapisz'}
        cancelLabel="Anuluj"
        loading={saving}
        message={
          <div className="space-y-3">
            <p className="text-sm">Ten trening jest częścią cyklu. Co chcesz zmienić?</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button type="button" onClick={() => setPendingScope('single')} className={`p-3 rounded-xl border text-left transition-all ${pendingScope === 'single' ? 'bg-blue-500/15 border-blue-400/60' : 'bg-overlay-1 border-line'}`}>
                <div className="text-xs font-bold text-fg mb-1">Tylko ten dzień</div>
              </button>
              <button type="button" onClick={() => setPendingScope('all')} className={`p-3 rounded-xl border text-left transition-all ${pendingScope === 'all' ? 'bg-purple-500/15 border-purple-400/60' : 'bg-overlay-1 border-line'}`}>
                <div className="text-xs font-bold text-fg mb-1">Cała seria</div>
              </button>
            </div>
          </div>
        }
        onCancel={() => { setShowScopeModal(false); setFormData(null); }}
        onConfirm={() => { if (formData) void submitWithScope(pendingScope, formData); }}
      />
    </>
  );
}