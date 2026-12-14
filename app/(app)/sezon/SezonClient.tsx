'use client';

import { useState, type KeyboardEvent } from 'react';
import { Check, X, Edit2, Trophy, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { zapiszWynikMeczu } from './actions';
import {
  MAX_CYFR_W_WYNIKU,
  normalizujWynik,
  opisPary,
  opisRezultatu,
  paraMeczu,
  wynikDlaNas,
} from '@/lib/sezon-para';

export type MeczSezon = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  is_home: boolean | null;
  wynik_gospodarzy: number | null;
  wynik_gosci: number | null;
};

const formatDzien = (iso: string) => {
  const date = new Date(iso + 'T00:00:00');
  // Zwraca np. "Sob, 14 Lis"
  const formatted = date.toLocaleDateString('pl-PL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};

/**
 * Lista meczów sezonu.
 *
 * `nazwaDruzyny` to nazwa aktywnej drużyny — bez niej wiersz pokazywał tylko
 * przeciwnika i nie było wiadomo, kto jest gospodarzem. Pełną parę („gospodarz
 * vs gość”) składa `paraMeczu`.
 */
export function SezonClient({
  mecze,
  nazwaDruzyny,
}: {
  mecze: MeczSezon[];
  nazwaDruzyny: string | null;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [gospInput, setGospInput] = useState<string>('');
  const [goscInput, setGoscInput] = useState<string>('');
  const [isPending, setIsPending] = useState(false);

  // Grupowanie po miesiącach
  const grouped = mecze.reduce((acc, mecz) => {
    const dateObj = new Date(mecz.data + 'T00:00:00');
    const monthYear = dateObj.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    const key = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
    
    if (!acc[key]) acc[key] = [];
    acc[key].push(mecz);
    return acc;
  }, {} as Record<string, MeczSezon[]>);

  const startEdit = (mecz: MeczSezon) => {
    setEditingId(mecz.id);
    setGospInput(mecz.wynik_gospodarzy !== null ? String(mecz.wynik_gospodarzy) : '');
    setGoscInput(mecz.wynik_gosci !== null ? String(mecz.wynik_gosci) : '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setGospInput('');
    setGoscInput('');
  };

  const handleSave = async (id: number) => {
    setIsPending(true);
    // Wartości są już oczyszczone przez `normalizujWynik` (same cyfry, maks. 2),
    // więc `parseInt` nie ma tu czego odrzucać.
    const gosp = gospInput === '' ? null : parseInt(gospInput, 10);
    const gosc = goscInput === '' ? null : parseInt(goscInput, 10);
    
    const res = await zapiszWynikMeczu(id, gosp, gosc);
    
    setIsPending(false);
    
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Wynik zaktualizowany');
      setEditingId(null);
    }
  };

  // Enter zapisuje, Escape anuluje — trener na klawiaturze nie musi odrywać
  // rąk od pól, żeby trafić w przycisk.
  const obsluzKlawisz = (e: KeyboardEvent<HTMLInputElement>, id: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleSave(id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  if (Object.keys(grouped).length === 0) {
    return (
      <div className="bg-surface-1/80 border border-line rounded-3xl p-12 text-center shadow-xl shadow-black/40">
        <div className="w-16 h-16 rounded-3xl bg-surface-2/70 border border-line flex items-center justify-center mx-auto mb-4">
          <Trophy className="w-8 h-8 text-fg-muted" strokeWidth={1.5} />
        </div>
        <h3 className="font-bold text-lg mb-2 text-fg drop-shadow">Brak meczów w sezonie</h3>
        <p className="text-sm text-fg-soft">Dodaj mecz lub sparing w kalendarzu, aby pojawił się tutaj.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-fadeIn pb-10">
      {Object.entries(grouped).map(([miesiac, lista]) => (
        <div key={miesiac}>
          <div className="text-xs font-bold text-fg-faint uppercase tracking-widest mb-3 pl-1">
            {miesiac}
          </div>
          <div className="space-y-2">
            {lista.map((mecz) => {
              const isEditing = editingId === mecz.id;
              const isDom = mecz.is_home ?? true;
              // Para liczona raz na wiersz: kolejność stron zależy od tego, czy
              // gramy u siebie, czy na wyjeździe.
              const para = paraMeczu({
                naszaNazwa: nazwaDruzyny,
                przeciwnik: mecz.przeciwnik,
                isHome: isDom,
              });
              // Wynik czytany z NASZEJ strony: na wyjeździe nasze gole siedzą w
              // drugiej kolumnie, więc 1:3 (Legia — KS Wielopole) to zwycięstwo,
              // a nie porażka. Kolor mówi o naszej drużynie, nie o gospodarzu.
              const wynik = wynikDlaNas({
                isHome: isDom,
                wynikGospodarzy: mecz.wynik_gospodarzy,
                wynikGosci: mecz.wynik_gosci,
              });

              // Kolorystyka przycisku z wynikiem
              let scoreBtnClass = 'bg-overlay-1 text-fg-muted border-line hover:border-line-strong';
              if (wynik?.rezultat === 'wygrana') scoreBtnClass = 'bg-green-500/15 text-ok border-green-500/30 hover:bg-green-500/25';
              else if (wynik?.rezultat === 'porazka') scoreBtnClass = 'bg-red-500/15 text-danger border-red-500/30 hover:bg-red-500/25';
              else if (wynik?.rezultat === 'remis') scoreBtnClass = 'bg-yellow-500/15 text-warn border-yellow-500/30 hover:bg-yellow-500/25';

              return (
                <div 
                  key={mecz.id} 
                  role="group"
                  aria-label={opisPary(para)}
                  className="flex items-center justify-between gap-3 p-3 md:p-4 rounded-xl bg-surface-1/60 border border-line-soft hover:border-line transition-all text-sm overflow-hidden"
                >
                  {/* LEWA STRONA: Info */}
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] md:text-xs text-fg-muted font-medium">
                      <span>{formatDzien(mecz.data)}</span>
                      <span>•</span>
                      <span>{mecz.godzina}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        {mecz.typ === 'mecz' ? <Trophy className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                        <span className="capitalize">{mecz.typ}</span>
                      </span>
                    </div>
                    
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`text-[11px] font-black w-4 h-4 rounded-md flex items-center justify-center flex-shrink-0 ${isDom ? 'bg-green-500/20 text-ok' : 'bg-orange-500/20 text-warn'}`}
                        title={isDom ? 'Mecz u siebie' : 'Mecz na wyjeździe'}
                      >
                        {isDom ? 'D' : 'W'}
                      </span>
                      {/* Gospodarz zawsze pierwszy — tak samo jak w wyniku
                          (wynik_gospodarzy : wynik_gosci). Nazwę pary niesie
                          `aria-label` całego wiersza. */}
                      <span className="flex min-w-0 items-center gap-1.5 text-sm md:text-base">
                        <span className="truncate font-semibold text-fg">{para.gospodarz}</span>
                        <span className="flex-shrink-0 text-[10px] font-medium uppercase tracking-wider text-fg-faint">
                          vs
                        </span>
                        <span className="truncate font-semibold text-fg">{para.gosc}</span>
                      </span>
                    </div>
                  </div>

                  {/* PRAWA STRONA: Wynik / Edycja */}
                  <div className="flex flex-shrink-0 items-center justify-end">
                    {isEditing ? (
                      /* Ramka edycji: dwie klawiszo-podobne cyfry z podpisami stron
                         i wyraźnym „:”, obok zapis/anulowanie. Pola są tekstowe
                         z `inputMode="numeric"` — na telefonie otwiera się
                         klawiatura cyfr, a wartość czyści `normalizujWynik`
                         (tylko cyfry, maks. 2), więc nie da się wpisać „123”. */
                      <div className="flex items-center gap-2 rounded-2xl border border-line-strong bg-surface-2/70 p-1.5 shadow-lg shadow-black/30">
                        <div className="flex items-end gap-1">
                          <label className="flex flex-col items-center gap-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wide text-fg-faint">
                              Gosp.
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={MAX_CYFR_W_WYNIKU}
                              autoComplete="off"
                              enterKeyHint="done"
                              aria-label={`Wynik gospodarzy (${para.gospodarz})`}
                              title={`Wynik gospodarzy: ${para.gospodarz} (maks. ${MAX_CYFR_W_WYNIKU} cyfry)`}
                              value={gospInput}
                              onChange={(e) => setGospInput(normalizujWynik(e.target.value))}
                              onFocus={(e) => e.currentTarget.select()}
                              onKeyDown={(e) => obsluzKlawisz(e, mecz.id)}
                              placeholder="-"
                              className="h-11 w-11 rounded-xl border border-line-soft bg-surface-0 text-center text-lg font-black text-fg outline-none transition-colors placeholder:font-bold placeholder:text-fg-faint/70 focus:border-green-500/60 focus:bg-green-500/10 md:h-10 md:w-11 md:text-xl"
                              autoFocus
                            />
                          </label>
                          <span className="pb-2 text-sm font-black text-fg-faint">:</span>
                          <label className="flex flex-col items-center gap-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wide text-fg-faint">
                              Gość
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={MAX_CYFR_W_WYNIKU}
                              autoComplete="off"
                              enterKeyHint="done"
                              aria-label={`Wynik gości (${para.gosc})`}
                              title={`Wynik gości: ${para.gosc} (maks. ${MAX_CYFR_W_WYNIKU} cyfry)`}
                              value={goscInput}
                              onChange={(e) => setGoscInput(normalizujWynik(e.target.value))}
                              onFocus={(e) => e.currentTarget.select()}
                              onKeyDown={(e) => obsluzKlawisz(e, mecz.id)}
                              placeholder="-"
                              className="h-11 w-11 rounded-xl border border-line-soft bg-surface-0 text-center text-lg font-black text-fg outline-none transition-colors placeholder:font-bold placeholder:text-fg-faint/70 focus:border-green-500/60 focus:bg-green-500/10 md:h-10 md:w-11 md:text-xl"
                            />
                          </label>
                        </div>
                        <div className="flex items-center gap-1.5 border-l border-line pl-2">
                          <button
                            onClick={() => handleSave(mecz.id)}
                            disabled={isPending}
                            aria-label="Zapisz wynik"
                            title="Zapisz wynik"
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-500/20 text-ok transition-colors hover:bg-green-500/40 disabled:opacity-50 md:h-10 md:w-10"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={cancelEdit}
                            disabled={isPending}
                            aria-label="Anuluj edycję wyniku"
                            title="Anuluj edycję wyniku"
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/20 text-danger transition-colors hover:bg-red-500/40 disabled:opacity-50 md:h-10 md:w-10"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Rezultat słownie: kolor nie może być jedynym nośnikiem
                         informacji (daltoniści, czytniki ekranu, testy). */
                      <button
                        onClick={() => startEdit(mecz)}
                        className={`group flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold text-sm transition-all md:min-h-0 md:py-2 md:text-base ${scoreBtnClass}`}
                        title="Kliknij, aby edytować wynik"
                        aria-label={
                          wynik
                            ? `Wynik ${mecz.wynik_gospodarzy} : ${mecz.wynik_gosci} — ${opisRezultatu(wynik.rezultat)}`
                            : 'Wpisz wynik'
                        }
                      >
                        {wynik ? (
                          <span className="tabular-nums">
                            {mecz.wynik_gospodarzy} : {mecz.wynik_gosci}
                          </span>
                        ) : (
                          <span className="text-xs opacity-70">Wpisz wynik</span>
                        )}
                        <Edit2 className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}