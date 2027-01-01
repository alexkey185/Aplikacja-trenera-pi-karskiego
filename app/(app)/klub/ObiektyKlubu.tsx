'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, Home, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { dodajObiekt, edytujObiekt, usunObiekt } from '@/lib/obiekty-akcje';
import {
  FILTR_OBIEKTOW_WSZYSTKIE,
  filtrujObiektyDruzyny,
  type ObiektWiersz,
} from '@/lib/obiekty';

type DruzynaObiektow = { id: string; nazwa: string; kolor: string };

type Pola = {
  nazwa: string;
  adres: string;
  maps_url: string;
  notatki: string;
  czy_domowy: boolean;
};

const PUSTE: Pola = { nazwa: '', adres: '', maps_url: '', notatki: '', czy_domowy: false };

/** 16 px na telefonie = brak auto-zoomu iOS; na desktopie mniejszy tekst. */
const KLASA_POLA =
  'w-full min-h-[44px] bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 text-base md:text-sm';

const KLASA_ETYKIETY = 'text-[10px] font-bold uppercase tracking-widest text-fg-muted';

/**
 * Link do mapy: ręcznie wpisany `maps_url` (wyłącznie `https://` — schemat
 * pilnuje Zod i `CHECK` w bazie) albo wyszukiwanie po adresie. `javascript:`
 * nigdy nie trafi do `href`, bo przepuszczamy tylko `https://`.
 */
function linkDoMapy(obiekt: ObiektWiersz): string | null {
  const zBazy = obiekt.maps_url?.trim();
  if (zBazy && /^https:\/\//i.test(zBazy)) return zBazy;
  const adres = obiekt.adres?.trim();
  if (!adres) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adres)}`;
}

/**
 * Wybór drużyn do masowego dodania obiektu — ten sam układ co „Wspólne okresy
 * wolne” w zakładce _Klub i Własność_. Przy jednej zarządzanej drużynie lista
 * jest zaznaczona od razu, bez zbędnego klikania.
 */
function WyborDruzynObiektu({
  druzyny,
  wybrane,
  onZmiana,
}: {
  druzyny: DruzynaObiektow[];
  wybrane: Set<string>;
  onZmiana: (nowe: Set<string>) => void;
}) {
  const wszystkie = druzyny.length > 0 && wybrane.size === druzyny.length;

  function przelacz(id: string) {
    const nowe = new Set(wybrane);
    if (nowe.has(id)) nowe.delete(id);
    else nowe.add(id);
    onZmiana(nowe);
  }

  return (
    <fieldset className="mt-1">
      <legend className={KLASA_ETYKIETY}>Drużyny</legend>
      {druzyny.length > 1 && (
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg">
          <input
            type="checkbox"
            checked={wszystkie}
            onChange={() =>
              onZmiana(wszystkie ? new Set<string>() : new Set(druzyny.map((d) => d.id)))
            }
            className="h-4 w-4 accent-ok-solid"
          />
          Wszystkie ({druzyny.length})
        </label>
      )}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {druzyny.map((druzyna) => (
          <label
            key={druzyna.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-sm text-fg-soft"
          >
            <input
              type="checkbox"
              checked={wybrane.has(druzyna.id)}
              onChange={() => przelacz(druzyna.id)}
              className="h-4 w-4 flex-shrink-0 accent-ok-solid"
            />
            <span
              className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)}`}
              aria-hidden
            />
            <span className="truncate">{druzyna.nazwa}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Zakładka „Obiekty” modułu Klub (`/klub?tab=obiekty`) — baza adresów boisk
 * zarządzanych drużyn. Dodawanie działa masowo (jedna nazwa → wiele drużyn),
 * edycja i usuwanie są zawsze w obrębie jednej drużyny obiektu.
 */
export function ObiektyKlubu({
  druzyny,
  obiekty,
  poczatkowyFiltr,
}: {
  druzyny: DruzynaObiektow[];
  obiekty: ObiektWiersz[];
  /** `?druzyna=<uuid>` z adresu (już znormalizowany po stronie serwera). */
  poczatkowyFiltr: string;
}) {
  const router = useRouter();
  const [filtr, setFiltr] = useState(poczatkowyFiltr);
  const [formularz, setFormularz] = useState<'nowy' | string | null>(null);
  const [pola, setPola] = useState<Pola>(PUSTE);
  const [wybraneDruzyny, setWybraneDruzyny] = useState<Set<string>>(
    new Set(druzyny.map((d) => d.id)),
  );
  const [zapisywanie, setZapisywanie] = useState(false);
  const [doUsuniecia, setDoUsuniecia] = useState<ObiektWiersz | null>(null);
  const [usuwanie, setUsuwanie] = useState(false);

  const nazwyDruzyn = new Map(druzyny.map((d) => [d.id, d]));
  const widoczne = filtrujObiektyDruzyny(obiekty, filtr);
  const wszystkieZarzadzane = filtr === FILTR_OBIEKTOW_WSZYSTKIE;

  const otworzNowy = () => {
    setPola(PUSTE);
    setWybraneDruzyny(new Set(druzyny.map((d) => d.id)));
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
          ? await dodajObiekt({ druzyna_ids: [...wybraneDruzyny], ...pola })
          : await edytujObiekt({ id: String(formularz), ...pola });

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
      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <label className="block">
          <span className={KLASA_ETYKIETY}>Pokaż obiekty</span>
          <select
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            aria-label="Filtr obiektów po drużynie"
            className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-1 px-3 text-base text-fg md:text-sm"
          >
            <option value={FILTR_OBIEKTOW_WSZYSTKIE}>Wszystkie zarządzane</option>
            {druzyny.map((druzyna) => (
              <option key={druzyna.id} value={druzyna.id}>
                {druzyna.nazwa}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-[11px] leading-snug text-fg-muted">
          Te obiekty podpowiadają się trenerom w polu „Miejsce” formularza wydarzenia. Trener
          zawsze może też wpisać własny adres.
        </p>
      </section>

      {formularz === null ? (
        <button
          type="button"
          onClick={otworzNowy}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-ok-pill-line bg-ok-pill-bg px-3 py-2.5 text-sm font-bold text-ok-strong transition-colors hover:bg-ok-pill-line"
        >
          <Plus className="h-4 w-4" aria-hidden /> Dodaj obiekt
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void zapisz();
          }}
          className="space-y-3 rounded-2xl border border-line bg-surface-1/80 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-fg">
                {formularz === 'nowy' ? 'Nowy obiekt' : 'Edytuj obiekt'}
              </h2>
              {formularz !== 'nowy' && (
                <p className="mt-0.5 truncate text-[11px] text-fg-muted">
                  Drużyna:{' '}
                  {nazwyDruzyn.get(obiekty.find((o) => o.id === formularz)?.druzyna_id ?? '')
                    ?.nazwa ?? '—'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={zamknij}
              aria-label="Zamknij formularz"
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <label className="block">
            <span className={KLASA_ETYKIETY}>
              Nazwa <span className="text-ok">*</span>
            </span>
            <div className="field-frame mt-1 rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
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
            <span className={KLASA_ETYKIETY}>Adres</span>
            <div className="field-frame mt-1 rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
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
            <span className={KLASA_ETYKIETY}>Link do pinezki Google Maps</span>
            <div className="field-frame mt-1 rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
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
            <span className={KLASA_ETYKIETY}>Notatki (parking, obuwie)</span>
            <div className="field-frame mt-1 rounded-xl border border-line bg-overlay-1 px-3 focus-within:border-ok">
              <textarea
                value={pola.notatki}
                onChange={(e) => setPola({ ...pola, notatki: e.target.value })}
                maxLength={500}
                rows={2}
                spellCheck={false}
                placeholder="np. Parking od ulicy Sportowej, obuwie na zmianę"
                className="w-full resize-none border-0 bg-transparent py-2 text-base text-fg outline-none placeholder:text-fg-faint md:text-sm"
              />
            </div>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-overlay-1 px-3 py-2.5">
            <input
              type="checkbox"
              checked={pola.czy_domowy}
              onChange={(e) => setPola({ ...pola, czy_domowy: e.target.checked })}
              className="h-4 w-4 flex-shrink-0 accent-ok-solid"
            />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <Home className="h-3.5 w-3.5" aria-hidden /> Obiekt domowy
              </span>
              <span className="block text-[11px] leading-snug text-fg-muted">
                Pokaże się na górze podpowiedzi w formularzu wydarzenia.
              </span>
            </span>
          </label>

          {formularz === 'nowy' && (
            <WyborDruzynObiektu
              druzyny={druzyny}
              wybrane={wybraneDruzyny}
              onZmiana={setWybraneDruzyny}
            />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={zamknij}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface-2 py-3 text-sm font-bold text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={zapisywanie || (formularz === 'nowy' && wybraneDruzyny.size === 0)}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-ok-pill-line bg-ok-solid py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-70"
            >
              <Save className="h-4 w-4" aria-hidden />
              {zapisywanie ? 'Zapisywanie…' : 'Zapisz obiekt'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-fg">
            {wszystkieZarzadzane
              ? 'Obiekty zarządzanych drużyn'
              : `Obiekty: ${nazwyDruzyn.get(filtr)?.nazwa ?? '—'}`}
          </h2>
          <span className="flex-shrink-0 rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-xs font-semibold tabular-nums text-fg-muted">
            {widoczne.length}
          </span>
        </div>

        {widoczne.length === 0 ? (
          <p className="text-xs text-fg-muted">
            {obiekty.length === 0
              ? 'Nie masz jeszcze żadnego obiektu. Dodaj pierwszy — od razu podpowiedzą się trenerom przy planowaniu treningów.'
              : 'Wybrana drużyna nie ma jeszcze żadnego obiektu.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {widoczne.map((obiekt) => {
              const druzyna = nazwyDruzyn.get(obiekt.druzyna_id);
              const mapa = linkDoMapy(obiekt);
              return (
                <li key={obiekt.id} className="rounded-xl border border-line bg-overlay-1 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-fg">
                          {obiekt.nazwa}
                        </span>
                        {obiekt.czy_domowy && (
                          <span className="flex-shrink-0 rounded-full border border-ok-pill-line bg-ok-pill-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ok-strong">
                            Domowy
                          </span>
                        )}
                      </p>
                      {wszystkieZarzadzane && druzyna && (
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-fg-muted">
                          <span
                            className={`h-2 w-2 flex-shrink-0 rounded-full ${getKolorDruzyny(druzyna.kolor)}`}
                            aria-hidden
                          />
                          <span className="truncate">{druzyna.nazwa}</span>
                        </p>
                      )}
                      {obiekt.adres && (
                        <p className="mt-0.5 break-words text-[11px] text-fg-muted">
                          {obiekt.adres}
                        </p>
                      )}
                      {obiekt.notatki && (
                        <p className="mt-1 whitespace-pre-line break-words text-[11px] text-fg-soft">
                          {obiekt.notatki}
                        </p>
                      )}
                      {mapa && (
                        <a
                          href={mapa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex min-h-11 items-center gap-1 text-[11px] font-semibold text-ok transition-colors hover:text-ok-strong"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden /> Otwórz w Maps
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
                        <Pencil className="h-4 w-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDoUsuniecia(obiekt)}
                        aria-label={`Usuń obiekt ${obiekt.nazwa}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-danger transition-colors hover:bg-danger-pill-bg sm:h-9 sm:w-9"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
              podpowiedzi
              {doUsuniecia && nazwyDruzyn.has(doUsuniecia.druzyna_id)
                ? ` (${nazwyDruzyn.get(doUsuniecia.druzyna_id)?.nazwa})`
                : ''}
              .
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
