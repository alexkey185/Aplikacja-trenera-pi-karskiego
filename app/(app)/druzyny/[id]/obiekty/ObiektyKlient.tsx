'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ExternalLink, Home, Pencil, Plus, Save, Trash2, X } from 'lucide-react';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { aktualizujObiekt, dodajObiekt, usunObiekt } from '@/lib/obiekty-akcje';
import type { ObiektWiersz } from '@/lib/obiekty';

type Pola = {
  nazwa: string;
  adres: string;
  maps_url: string;
  notatki: string;
  czy_domowy: boolean;
};

const PUSTE: Pola = { nazwa: '', adres: '', maps_url: '', notatki: '', czy_domowy: false };

const KLASA_POLA =
  'w-full min-h-[44px] bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 text-base md:text-sm';

/**
 * Lista obiektów + formularz dodawania/edycji (tylko kierownik drużyny).
 */
export function ObiektyKlient({
  druzynaId,
  obiekty,
}: {
  druzynaId: string;
  obiekty: ObiektWiersz[];
}) {
  const router = useRouter();
  const [formularz, setFormularz] = useState<'nowy' | string | null>(null);
  const [pola, setPola] = useState<Pola>(PUSTE);
  const [zapisywanie, setZapisywanie] = useState(false);
  const [doUsuniecia, setDoUsuniecia] = useState<ObiektWiersz | null>(null);
  const [usuwanie, setUsuwanie] = useState(false);

  const otworzNowy = () => {
    setPola(PUSTE);
    setFormularz('nowy');
  };

  const otworzEdycje = (obiekt: ObiektWiersz) => {
    setPola({
      nazwa: obiekt.nazwa,
      adres: obiekt.adres ?? '',
      maps_url: obiekt.maps_url ?? '',
      notatki: obiekt.notatki ?? '',
      czy_domowy: obiekt.czy_domowy,
    });
    setFormularz(obiekt.id);
  };

  const zamknij = () => {
    setFormularz(null);
    setPola(PUSTE);
  };

  const zapisz = async () => {
    setZapisywanie(true);
    try {
      const wynik =
        formularz === 'nowy'
          ? await dodajObiekt({ druzynaId, ...pola })
          : await aktualizujObiekt({ id: String(formularz), ...pola });

      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }

      toast.success(wynik.message);
      zamknij();
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się zapisać obiektu');
    } finally {
      setZapisywanie(false);
    }
  };

  const potwierdzUsuniecie = async () => {
    if (!doUsuniecia) return;
    setUsuwanie(true);
    try {
      const wynik = await usunObiekt(doUsuniecia.id);
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      setDoUsuniecia(null);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się usunąć obiektu');
    } finally {
      setUsuwanie(false);
    }
  };

  return (
    <div className="space-y-4">
      {formularz === null && (
        <button
          type="button"
          onClick={otworzNowy}
          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-ok-pill-line bg-ok-pill-bg px-3 py-2.5 text-sm font-bold text-ok-strong transition-colors hover:bg-ok-pill-line"
        >
          <Plus className="w-4 h-4" /> Dodaj obiekt
        </button>
      )}
      {formularz !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void zapisz();
          }}
          className="space-y-3 rounded-2xl border border-line bg-surface-1 p-3 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-fg">
              {formularz === 'nowy' ? 'Nowy obiekt' : 'Edytuj obiekt'}
            </h2>
            <button
              type="button"
              onClick={zamknij}
              aria-label="Zamknij formularz"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg sm:h-9 sm:w-9"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-fg-soft">
              Nazwa <span className="text-ok">*</span>
            </span>
            <div className="field-frame rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
              <input
                value={pola.nazwa}
                onChange={(e) => setPola({ ...pola, nazwa: e.target.value })}
                maxLength={80}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="np. Boisko Orlik"
                className={KLASA_POLA}
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-fg-soft">
              Adres
            </span>
            <div className="field-frame rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
              <input
                value={pola.adres}
                onChange={(e) => setPola({ ...pola, adres: e.target.value })}
                maxLength={200}
                autoComplete="off"
                spellCheck={false}
                placeholder="np. ul. Sportowa 1, Warszawa"
                className={KLASA_POLA}
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-fg-soft">
              Link do pinezki Google Maps
            </span>
            <div className="field-frame rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
              <input
                value={pola.maps_url}
                onChange={(e) => setPola({ ...pola, maps_url: e.target.value })}
                maxLength={500}
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://maps.app.goo.gl/…"
                className={KLASA_POLA}
              />
            </div>
            <span className="mt-1 block text-[11px] text-fg-muted">
              Tylko adres zaczynający się od https:// — inaczej pole zostanie odrzucone.
            </span>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-fg-soft">
              Notatki (parking, obuwie)
            </span>
            <div className="field-frame rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
              <textarea
                value={pola.notatki}
                onChange={(e) => setPola({ ...pola, notatki: e.target.value })}
                maxLength={500}
                rows={2}
                spellCheck={false}
                placeholder="np. Parking od ulicy Sportowej, obuwie na zmianę"
                className="w-full resize-none bg-transparent border-0 outline-none py-2 text-fg placeholder:text-fg-faint text-base md:text-sm"
              />
            </div>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-line bg-overlay-1 px-3 py-2.5 min-h-[44px]">
            <input
              type="checkbox"
              checked={pola.czy_domowy}
              onChange={(e) => setPola({ ...pola, czy_domowy: e.target.checked })}
              className="h-4 w-4 flex-shrink-0"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <Home className="w-3.5 h-3.5" /> Obiekt domowy
              </span>
              <span className="block text-[11px] leading-snug text-fg-muted">
                Pokaże się na górze podpowiedzi w formularzu wydarzenia.
              </span>
            </span>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={zamknij}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-3 text-sm font-bold text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={zapisywanie}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl border border-ok-pill-line bg-ok-solid py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-70"
            >
              <Save className="w-4 h-4" /> {zapisywanie ? 'Zapisywanie…' : 'Zapisz obiekt'}
            </button>
          </div>
        </form>
      )}
      {obiekty.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface-1 px-3 py-3 text-xs text-fg-muted">
          Nie masz jeszcze żadnego obiektu. Dodaj pierwszy — od razu podpowiedzą się trenerom
          przy planowaniu treningów.
        </p>
      ) : (
        <ul className="space-y-2">
          {obiekty.map((obiekt) => (
            <li
              key={obiekt.id}
              className="rounded-2xl border border-line bg-surface-1 px-3 py-2.5"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-fg">{obiekt.nazwa}</span>
                    {obiekt.czy_domowy && (
                      <span className="flex-shrink-0 rounded-full border border-ok-pill-line bg-ok-pill-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ok-strong">
                        Domowy
                      </span>
                    )}
                  </p>
                  {obiekt.adres && <p className="mt-0.5 text-[11px] text-fg-muted">{obiekt.adres}</p>}
                  {obiekt.notatki && (
                    <p className="mt-1 whitespace-pre-line text-[11px] text-fg-soft">
                      {obiekt.notatki}
                    </p>
                  )}
                  {obiekt.maps_url && (
                    <a
                      href={obiekt.maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-ok hover:text-ok-strong"
                    >
                      <ExternalLink className="w-3 h-3" /> Otwórz w Maps
                    </a>
                  )}
                </div>
                <div className="flex flex-shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => otworzEdycje(obiekt)}
                    aria-label={`Edytuj obiekt ${obiekt.nazwa}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg sm:h-9 sm:w-9"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoUsuniecia(obiekt)}
                    aria-label={`Usuń obiekt ${obiekt.nazwa}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-danger transition-colors hover:bg-danger-pill-bg sm:h-9 sm:w-9"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={doUsuniecia !== null}
        title="Usunąć obiekt?"
        variant="danger"
        confirmLabel={usuwanie ? 'Usuwanie…' : 'Usuń obiekt'}
        cancelLabel="Anuluj"
        loading={usuwanie}
        message={
          <div className="space-y-2 text-sm">
            <p>
              Obiekt <span className="font-semibold">{doUsuniecia?.nazwa}</span> zniknie z listy
              podpowiedzi.
            </p>
            <p className="text-fg-muted">
              Historyczne treningi zachowają zapisaną nazwę miejsca — nie stracisz adresu
              w kalendarzu.
            </p>
          </div>
        }
        onCancel={() => setDoUsuniecia(null)}
        onConfirm={() => void potwierdzUsuniecie()}
      />
    </div>
  );
}
