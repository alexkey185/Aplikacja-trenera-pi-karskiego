'use client';

import { useActionState, useMemo, useState } from 'react';
import Link from 'next/link';
import { dodajTrening } from './actions';
import {
  AlertCircle,
  Calendar as CalendarIcon, Clock, MapPin, Trophy, FileText,
  Save, Repeat, ExternalLink, X, Home, Plane,
} from 'lucide-react';
import { TimePicker } from '@/components/TimePicker';
import { DatePicker } from '@/components/DatePicker';
import { Select } from '@/components/Select';
import { FormField } from '@/components/FormField';
import { SubmitButton } from '@/components/SubmitButton';
import { CzasTrwaniaPicker } from '@/components/CzasTrwaniaPicker';
import type { FormState } from '@/lib/action-result';

export function NowyTreningForm({
  defaultData,
  onCancel,
}: {
  defaultData?: string;
  onCancel?: () => void;
}) {
  // `useActionState` zamiast akcji rzucającej wyjątkiem: odrzucenie zapisu
  // (zajęta godzina, brak daty końcowej) pokazuje się nad formularzem, a nie
  // jako ekran „Coś poszło nie tak”.
  const [state, formAction] = useActionState<FormState, FormData>(dodajTrening, null);

  const dzis = defaultData ?? new Date().toLocaleDateString('sv-SE');
  const zaMiesiac = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toLocaleDateString('sv-SE');
  })();

  const [data, setData] = useState(dzis);
  const [typ, setTyp] = useState('trening');
  const [isHome, setIsHome] = useState(true);
  const [cykl, setCykl] = useState('nie_powtarzaj');
  const [dataDo, setDataDo] = useState(zaMiesiac);
  const [miejsce, setMiejsce] = useState('');
  // `null` = „Brak” (domyślnie): rodzic widzi samą godzinę startu, jak dotąd.
  const [czasTrwania, setCzasTrwania] = useState<number | null>(null);

  // Seria cykliczna działa dla obu rodzajów treningu (zwykłego i motorycznego).
  // Motoryczny nie pokazuje pól meczowych (`isMecz`), bo gra się dla niego
  // identycznie jak dla `trening` — bez przeciwnika i bez wyniku.
  const cyklDostepny = typ === 'trening' || typ === 'trening_motoryczny';
  const isMecz = typ === 'mecz' || typ === 'sparing'; 

  const mapsUrl = miejsce.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(miejsce.trim())}`
    : null;

  const info = useMemo(() => {
    if (!cyklDostepny || cykl === 'nie_powtarzaj') return null;

    const startDate = new Date(data + 'T00:00:00');
    const endDate = new Date(dataDo + 'T00:00:00');

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return 'Wybierz poprawną datę.';
    if (endDate < startDate) return 'Data końcowa musi być po dacie startu.';

    const stepDays = cykl === 'co_2_tygodnie' ? 14 : 7;
    const diffDays = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const liczba = Math.floor(diffDays / stepDays) + 1;

    if (liczba < 2) return 'Data końcowa daje tylko 1 wystąpienie.';
    if (liczba > 52) return `Zbyt dużo wystąpień (${liczba}).`;

    const format = (d: Date) => d.toLocaleDateString('pl-PL', { day: '2-digit', month: 'long', year: 'numeric' });
    const slowo = liczba === 1 ? 'wydarzenie' : liczba < 5 ? 'wydarzenia' : 'wydarzeń';
    return `Zostanie utworzonych ${liczba} ${slowo} - od ${format(startDate)} do ${format(endDate)}.`;
  }, [cyklDostepny, cykl, data, dataDo]);

  return (
    <form action={formAction} className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-5 animate-fadeIn shadow-2xl">
      {state?.error && (
        <div
          role="alert"
          className="bg-red-500/15 border border-red-400/40 rounded-xl p-3 flex items-start gap-2 text-xs text-danger-soft"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{state.error}</span>
        </div>
      )}

      <input type="hidden" name="is_home" value={isHome ? 'true' : 'false'} />
      
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <FormField icon={CalendarIcon} label="Data" required>
          <DatePicker name="data" value={data} onChange={setData} required />
        </FormField>
        <FormField icon={Clock} label="Godzina" required>
          <TimePicker name="godzina" defaultValue="18:00" />
        </FormField>
      </div>

      <CzasTrwaniaPicker wartosc={czasTrwania} onChange={setCzasTrwania} />

      <FormField icon={Trophy} label="Typ wydarzenia" required>
        <Select
          name="typ"
          value={typ}
          onChange={(v) => {
            setTyp(v);
            if (v !== 'trening' && v !== 'trening_motoryczny') setCykl('nie_powtarzaj');
          }}
          options={[
            { value: 'trening', label: 'Trening' },
            { value: 'trening_motoryczny', label: 'Trening motoryczny' },
            { value: 'mecz', label: 'Mecz' },
            { value: 'sparing', label: 'Sparing' },
            { value: 'turniej', label: 'Turniej' },
          ]}
        />
      </FormField>

      {/* POKAZUJEMY TYLKO DLA MECZU I SPARINGU */}
      {isMecz && (
        <div className="space-y-3 sm:space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-3.5 h-3.5 text-fg-muted" />
              <span className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Miejsce rozgrywki</span>
            </div>
            <div className="flex bg-surface-2/50 border border-surface-3 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setIsHome(true)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all ${isHome ? 'bg-green-500 text-fg shadow-lg' : 'text-fg-muted hover:text-fg'}`}
              >
                <Home className="w-4 h-4" /> U Siebie (Dom)
              </button>
              <button
                type="button"
                onClick={() => setIsHome(false)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all ${!isHome ? 'bg-orange-500 text-fg shadow-lg' : 'text-fg-muted hover:text-fg'}`}
              >
                <Plane className="w-4 h-4" /> Na Wyjeździe
              </button>
            </div>
          </div>
        </div>
      )}

      <FormField icon={MapPin} label="Dokładny adres / obiekt">
        <div className="flex items-center gap-1.5 w-full">
          <input
            name="miejsce"
            value={miejsce}
            onChange={(e) => setMiejsce(e.target.value)}
            placeholder="np. Boisko Orlik"
            autoComplete="off" // Zmieniono z new-password na off, aby zablokować autouzupełnianie
            spellCheck={false}
            className="flex-1 bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 min-w-0"
          />
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="w-7 h-7 rounded-lg bg-overlay-1 hover:bg-green-500/20 border border-line flex items-center justify-center text-fg-muted hover:text-ok transition-all flex-shrink-0">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </FormField>

      {/* POKAZUJEMY TYLKO DLA MECZU I SPARINGU */}
      {isMecz && (
        <FormField icon={Trophy} label="Przeciwnik (dla meczu/sparingu)">
          <input 
            name="przeciwnik" 
            placeholder="np. Orzeł Warszawa" 
            autoComplete="off" 
            spellCheck={false} 
            className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2" 
          />
        </FormField>
      )}

      {/*
        „Notatka” to w bazie `treningi.notatki`, a od 2026-12-25 czyta ją
        rodzic na trzech ekranach (`/rodzic`, karta dziecka, kalendarz).
        Etykieta mówi to wprost, żeby nie trafiła tu prywatna uwaga o zawodniku
        — od tego jest `zawodnicy.notatki` („Notatki trenera” u kadry).
      */}
      <FormField
        icon={FileText}
        label="Informacja dla rodziców / notatka"
        hint="Widzą to rodzice zawodników — nie wpisuj tu prywatnych uwag."
      >
        <textarea 
          name="notatki" 
          rows={3} 
          placeholder="np. Zbiórka 17:30 pod szatnią" 
          spellCheck={false} 
          className="w-full bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 resize-none" 
        />
      </FormField>

      {cyklDostepny && (
        <div className="pt-4 sm:pt-5 border-t border-surface-2 space-y-3 sm:space-y-4">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 text-ok" />
            <span className="text-xs font-bold text-fg-muted uppercase tracking-widest">Cykliczność</span>
            <span className="text-[10px] text-fg-muted ml-auto">(trening i motoryczny)</span>
          </div>

          <FormField icon={Repeat} label="Powtarzaj">
            <Select name="cykl" value={cykl} onChange={setCykl} options={[
              { value: 'nie_powtarzaj', label: 'Nie powtarzaj (jednorazowo)' },
              { value: 'co_tydzien', label: 'Co tydzień' },
              { value: 'co_2_tygodnie', label: 'Co 2 tygodnie' },
            ]} />
          </FormField>

          {cykl !== 'nie_powtarzaj' && (
            <FormField icon={CalendarIcon} label="Do kiedy" required>
              <DatePicker name="data_do" value={dataDo} onChange={setDataDo} required />
            </FormField>
          )}

          {info && (
            <div className={`rounded-xl px-4 py-3 text-xs flex items-start gap-2 border ${info.startsWith('Zostanie') ? 'bg-green-500/10 border-green-400/30 text-ok-strong' : 'bg-yellow-500/10 border-yellow-400/30 text-warn-strong'}`}>
              <Repeat className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-2 bg-surface-2 hover:bg-surface-3 border border-surface-3 text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base"
          >
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </button>
        ) : (
          <Link href="/kalendarz" className="flex-1 flex items-center justify-center gap-2 bg-surface-2 hover:bg-surface-3 border border-surface-3 text-fg font-bold py-3.5 rounded-2xl transition-all text-sm md:text-base">
            <X className="w-4 h-4 flex-shrink-0" /> Anuluj
          </Link>
        )}
        <div className="flex-1">
          <SubmitButton icon={Save} label="Zapisz wydarzenie" loadingLabel="Zapisywanie..." />
        </div>
      </div>
    </form>
  );
}