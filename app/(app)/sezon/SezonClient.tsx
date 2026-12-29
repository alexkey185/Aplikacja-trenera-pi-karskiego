'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { X, Edit2, Trophy, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { zapiszWynikMeczu } from './actions';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import {
  MAX_CYFR_W_WYNIKU,
  normalizujWynik,
  opisPary,
  opisRezultatu,
  paraMeczu,
  wynikDlaNas,
} from '@/lib/sezon-para';
import { bilansSezonu, procentWygranych, type BilansSezonu } from '@/lib/sezon-bilans';
import { wydarzenieZakonczone } from '@/lib/sezon-termin';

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
 * Jedna linia bilansu (mecze albo sparingi): „3 W · 1 R · 1 P”, bramki
 * i skuteczność. Kolor tylko wzmacnia liczby — obok nich stoją litery W/R/P,
 * więc czytnik ekranu i daltonista czytają to samo.
 */
function BilansWiersz({ etykieta, bilans }: { etykieta: string; bilans: BilansSezonu }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-fg-faint">
        {etykieta}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-fg-soft">
        <span className="whitespace-nowrap">
          <b className="tabular-nums text-ok">{bilans.wygrane}</b> W
          <span className="text-fg-muted"> · </span>
          <b className="tabular-nums text-warn">{bilans.remisy}</b> R
          <span className="text-fg-muted"> · </span>
          <b className="tabular-nums text-danger">{bilans.porazki}</b> P
        </span>
        <span className="whitespace-nowrap">
          Bramki{' '}
          <b className="tabular-nums text-fg">
            {bilans.bramkiZdobyte}:{bilans.bramkiStracone}
          </b>
        </span>
        <span className="whitespace-nowrap">
          Skuteczność <b className="tabular-nums text-fg">{procentWygranych(bilans)}%</b>
        </span>
      </div>
    </div>
  );
}

/**
 * Jeden wiersz drużyny w mobilnym układzie karty (gospodarz / gość).
 *
 * Aktywna drużyna ma kropkę w swoim kolorze i pogrubioną nazwę, przeciwnik
 * zostaje `font-medium`. Brak wpisanego przeciwnika to nie ucięte „Nieznany…”,
 * a pełny, wyciszony opis kursywą (`Rywal do uzupełnienia`) — bez `truncate`,
 * bo to zaproszenie do uzupełnienia danych, a nie długa nazwa.
 */
function WierszDruzyny({
  nazwa,
  aktywna,
  placeholder,
  kolorKropki,
}: {
  nazwa: string;
  aktywna: boolean;
  placeholder: boolean;
  kolorKropki: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {/* Kropka rezerwuje miejsce także w wierszu przeciwnika, żeby obie
          nazwy startowały z tej samej pionowej linii. */}
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${aktywna ? kolorKropki : 'bg-transparent'}`}
      />
      <span
        className={
          placeholder
            ? 'min-w-0 italic text-fg-muted'
            : `min-w-0 truncate ${aktywna ? 'font-bold text-fg' : 'font-medium text-fg'}`
        }
      >
        {nazwa}
      </span>
    </div>
  );
}


/**
 * Lista meczów sezonu.
 *
 * `nazwaDruzyny` to nazwa aktywnej drużyny — bez niej wiersz pokazywał tylko
 * przeciwnika i nie było wiadomo, kto jest gospodarzem. Pełną parę („gospodarz
 * vs gość”) składa `paraMeczu`.
 *
 * Na telefonie (`< md`) karta ma kompaktowy układ dwuwierszowy w stylu
 * Flashscore: pasek metadanych (data z godziną w jednej linii + typ i D/W),
 * pod nim drużyny jedna pod drugą (gospodarz, gość) i wąski slot wyniku
 * (`w-[76px]`) po prawej. Wcześniej przycisk „Wpisz wynik ✏️” zabierał niemal
 * połowę szerokości karty, więc obie nazwy w jednej linii ucinały się do
 * „KS Wiel…” / „Nieznany…”, a data łamała się na dwa wiersze. Od `md` układ
 * zostaje bez zmian (jedna linia: data i para po lewej, wynik po prawej).
 */
export function SezonClient({
  mecze,
  nazwaDruzyny,
  kolorDruzyny = null,
}: {
  mecze: MeczSezon[];
  nazwaDruzyny: string | null;
  /** Kolor aktywnej drużyny z bazy (kropka przy jej nazwie na karcie). */
  kolorDruzyny?: string | null;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [gospInput, setGospInput] = useState<string>('');
  const [goscInput, setGoscInput] = useState<string>('');
  const [isPending, setIsPending] = useState(false);
  const goscRef = useRef<HTMLInputElement>(null);

  // Grupowanie po miesiącach
  const grouped = mecze.reduce((acc, mecz) => {
    const dateObj = new Date(mecz.data + 'T00:00:00');
    const monthYear = dateObj.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    const key = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
    
    if (!acc[key]) acc[key] = [];
    acc[key].push(mecz);
    return acc;
  }, {} as Record<string, MeczSezon[]>);

  // Bilans liczony z tych samych wierszy, które strona już pobrała — sparingi
  // osobno, żeby „6-0-0” z samych sparingów nie udawało bilansu meczowego.
  const bilansMeczow = bilansSezonu(mecze, 'mecz');
  const bilansSparingow = bilansSezonu(mecze, 'sparing');
  const maWyniki = bilansMeczow.mecze + bilansSparingow.mecze > 0;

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

  // Po wpisaniu dwóch cyfr w polu gospodarzy kursor od razu przeskakuje do
  // gości — tak samo jak po naciśnięciu Tab. Dzięki temu wynik wpisuje się
  // płynnie: „2”, „1” → goście, „0” → Enter.
  const zmienGospodarzy = (wartosc: string) => {
    const oczyszczony = normalizujWynik(wartosc);
    setGospInput(oczyszczony);
    if (oczyszczony.length === MAX_CYFR_W_WYNIKU) {
      goscRef.current?.focus();
    }
  };

  const poleWynikuClass =
    'h-10 w-12 rounded-xl border border-line-strong bg-surface-0 text-center text-base font-bold tabular-nums text-fg outline-none transition-colors placeholder:text-fg-faint/50 focus:outline-none focus:border-ok focus:ring-2 focus:ring-ok/20';

  const kolorKropki = getKolorDruzyny(kolorDruzyny);

  if (Object.keys(grouped).length === 0) {
    return (
      <div className="bg-surface-1/80 border border-line rounded-3xl p-12 text-center shadow-xl shadow-shadow/40">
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
      {maWyniki && (
        <section
          aria-label="Bilans sezonu"
          className="rounded-2xl border border-line bg-surface-1/70 p-4 md:p-5"
        >
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
            {bilansMeczow.mecze > 0 && <BilansWiersz etykieta="Mecze" bilans={bilansMeczow} />}
            {bilansSparingow.mecze > 0 && (
              <BilansWiersz etykieta="Sparingi" bilans={bilansSparingow} />
            )}
          </div>
        </section>
      )}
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
              // Brak przeciwnika to nie „Nieznany…”, a zaproszenie do
              // uzupełnienia danych (patrz `PRZECIWNIK_ZAPASOWY`).
              const brakPrzeciwnika = !mecz.przeciwnik?.trim();
              // Zaległy (rozegrany bez wyniku) vs zaplanowany — liczone w czasie
              // polskim, żeby mecz o 23:30 nie „przeskoczył” dnia na UTC.
              const zakonczony = wydarzenieZakonczone(mecz.data, mecz.godzina);

              // Kolorystyka slotu z wynikiem — wyłącznie tokeny motywu.
              let scoreBtnClass = 'bg-overlay-1 text-fg-muted border-line hover:border-line-strong';
              if (wynik?.rezultat === 'wygrana') scoreBtnClass = 'bg-ok/15 text-ok border-ok/30 hover:bg-ok/25';
              else if (wynik?.rezultat === 'porazka') scoreBtnClass = 'bg-danger/15 text-danger border-danger/30 hover:bg-danger/25';
              else if (wynik?.rezultat === 'remis') scoreBtnClass = 'bg-warn/15 text-warn border-warn/30 hover:bg-warn/25';

              // Telefon (`< md`): zaległy mecz zachęca przerywaną ramką,
              // zaplanowany zostaje wyciszony — żeby styczeń 2027 nie krzyczał
              // tak samo jak mecz sprzed tygodnia bez wyniku. Desktop bez zmian.
              const stanMobilny = wynik
                ? ''
                : zakonczony
                  ? 'max-md:border-dashed max-md:border-line-strong max-md:text-fg-soft'
                  : 'max-md:border-line-soft max-md:bg-transparent max-md:text-fg-faint';

              return (
                <div
                  key={mecz.id}
                  role="group"
                  aria-label={opisPary(para)}
                  className="rounded-xl bg-surface-1/60 border border-line-soft hover:border-line transition-all text-sm overflow-hidden p-3 md:p-4 md:flex md:items-center md:justify-between md:gap-3"
                >
                  {/* Pasek metadanych — tylko telefon (`< md`): data z godziną
                      w jednej linii po lewej (`whitespace-nowrap`, żeby przy
                      360 px nie łamała się na „Niedz., 20 / gru”), typ i D/W
                      po prawej. */}
                  <div className="mb-2 flex items-center justify-between gap-2 border-b border-line/60 pb-2 md:hidden">
                    <span className="whitespace-nowrap text-xs tabular-nums text-fg-muted">
                      {formatDzien(mecz.data)} · {mecz.godzina.slice(0, 5)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-fg-soft">
                        {mecz.typ === 'mecz' ? (
                          <Trophy className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Shield className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span className="capitalize">{mecz.typ}</span>
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-black leading-none ${isDom ? 'bg-ok/20 text-ok' : 'bg-warn/20 text-warn'}`}
                        title={isDom ? 'Mecz u siebie' : 'Mecz na wyjeździe'}
                      >
                        {isDom ? 'D' : 'W'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 md:min-w-0 md:flex-1">
                    <div className="min-w-0 flex-1">
                      {/* TELEFON: drużyny jedna pod drugą — gospodarz, potem
                          gość. Nazwy mają pełną szerokość karty (slot wyniku ma
                          stałe 76 px), więc „KS Wielopole 2014”, „Ruch
                          Chorzów” i „Zuch Orzepowice” mieszczą się w całości. */}
                      <div className="space-y-1.5 md:hidden">
                        <WierszDruzyny
                          nazwa={para.gospodarz}
                          aktywna={isDom}
                          placeholder={!isDom && brakPrzeciwnika}
                          kolorKropki={kolorKropki}
                        />
                        <WierszDruzyny
                          nazwa={para.gosc}
                          aktywna={!isDom}
                          placeholder={isDom && brakPrzeciwnika}
                          kolorKropki={kolorKropki}
                        />
                      </div>

                      {/* DESKTOP (`>= md`): bez zmian — data i pełna para
                          w jednej linii obok plakietki D/W. */}
                      <div className="hidden flex-col gap-1 md:flex">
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
                            className={`text-[11px] font-black w-4 h-4 rounded-md flex items-center justify-center flex-shrink-0 ${isDom ? 'bg-ok/20 text-ok' : 'bg-warn/20 text-warn'}`}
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
                    </div>


                    {/* PRAWA STRONA (telefon): kompaktowy slot wyniku o stałej
                        szerokości `w-[76px]` i celu dotyku 48 px — karty nie
                        „skaczą” szerokością między stanami (wynik / zaległy /
                        zaplanowany). Desktop odzyskuje dotychczasowy przycisk. */}
                    {!isEditing && (
                      <div className="flex shrink-0 items-center justify-end">
                        <button
                          type="button"
                          onClick={() => startEdit(mecz)}
                          className={`group flex min-h-[48px] w-[76px] shrink-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 font-bold text-sm transition-all md:min-h-0 md:w-auto md:flex-row md:gap-1.5 md:px-3 md:py-2 md:text-base ${scoreBtnClass} ${stanMobilny}`}
                          title={
                            wynik
                              ? 'Kliknij, aby edytować wynik'
                              : zakonczony
                                ? 'Wpisz wynik'
                                : 'Mecz zaplanowany — kliknij, aby wpisać wynik'
                          }
                          aria-label={
                            wynik
                              ? `Wynik ${mecz.wynik_gospodarzy} : ${mecz.wynik_gosci} — ${opisRezultatu(wynik.rezultat)} (edytuj wynik)`
                              : 'Wpisz wynik'
                          }
                        >
                          {wynik ? (
                            <>
                              {/* Desktop: zwarty zapis „3 : 1”. Telefon: dwie
                                  cyfry jedna pod drugą, wyrównane do wierszy
                                  gospodarza i gościa. */}
                              <span className="hidden tabular-nums md:inline">
                                {mecz.wynik_gospodarzy} : {mecz.wynik_gosci}
                              </span>
                              <span className="flex flex-col items-center gap-0.5 tabular-nums leading-none md:hidden">
                                <span>{mecz.wynik_gospodarzy}</span>
                                <span>{mecz.wynik_gosci}</span>
                              </span>
                            </>
                          ) : zakonczony ? (
                            <>
                              <span className="text-xs tabular-nums opacity-80 md:hidden">– : –</span>
                              <span className="hidden text-xs opacity-70 md:inline">Wpisz wynik</span>
                            </>
                          ) : (
                            <>
                              <span className="text-xs opacity-70 md:hidden">Plan.</span>
                              <span className="hidden text-xs opacity-70 md:inline">Wpisz wynik</span>
                            </>
                          )}
                          <Edit2
                            className={`h-3 w-3 opacity-60 transition-opacity group-hover:opacity-100 md:h-3.5 md:w-3.5 ${
                              wynik || !zakonczony ? 'hidden md:block' : ''
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </div>


                  {isEditing && (
                    /* Edycja siedzi bezpośrednio w karcie meczu — bez osobnego
                       pudełka, cienia i tła, które wcześniej „pływało” nad
                       wierszem. Pola są tekstowe z `inputMode="numeric"` — na
                       telefonie otwiera się klawiatura cyfr, a wartość czyści
                       `normalizujWynik` (tylko cyfry, maks. 2), więc nie da się
                       wpisać „123”. */
                    <div className="mt-3 flex w-full shrink-0 items-center justify-between gap-2 border-t border-line/60 pt-3 md:mt-0 md:w-auto md:justify-end md:border-t-0 md:pt-0">
                      <div className="field-frame flex items-start gap-1.5">
                        <label className="flex flex-col items-center gap-0.5">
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
                            onChange={(e) => zmienGospodarzy(e.target.value)}
                            onFocus={(e) => e.currentTarget.select()}
                            onKeyDown={(e) => obsluzKlawisz(e, mecz.id)}
                            placeholder="0"
                            className={poleWynikuClass}
                            autoFocus
                          />
                          <span className="text-[10px] font-medium leading-none text-fg-muted">
                            Gosp.
                          </span>
                        </label>
                        <span
                          className="flex h-10 items-center text-base font-bold text-fg-muted"
                          aria-hidden="true"
                        >
                          :
                        </span>
                        <label className="flex flex-col items-center gap-0.5">
                          <input
                            ref={goscRef}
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
                            placeholder="0"
                            className={poleWynikuClass}
                          />
                          <span className="text-[10px] font-medium leading-none text-fg-muted">
                            Gość
                          </span>
                        </label>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSave(mecz.id)}
                          disabled={isPending}
                          aria-label="Zapisz wynik"
                          title="Zapisz wynik"
                          className="h-10 px-3.5 rounded-xl bg-ok text-on-ok text-sm font-semibold whitespace-nowrap hover:bg-ok/90 active:scale-[0.98] transition disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Zapisz
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          disabled={isPending}
                          aria-label="Anuluj"
                          title="Anuluj"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-muted hover:text-fg transition disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

