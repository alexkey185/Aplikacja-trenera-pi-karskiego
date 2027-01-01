'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Loader2, Megaphone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { ArkuszDolny } from '@/components/ArkuszDolny';
import { KopiujWiadomosc } from '@/components/KopiujWiadomosc';
import { dodajOgloszenie, usunOgloszenie } from '@/lib/ogloszenia-akcje';
import {
  DNI_WAZNOSCI_OGLOSZENIA,
  aktywneOgloszenia,
  cialoOgloszenia,
  dataOgloszenia,
  etykietaWyswietlen,
  opisWaznosci,
  pasekOgloszenKadry,
  tekstOgloszeniaNaWhatsApp,
  tytulOgloszenia,
  type LicznikWyswietlen,
  type Ogloszenie,
  type ZasiegOgloszenia,
} from '@/lib/ogloszenia';
import { odmien } from '@/lib/odmiana';
import { OGLOSZENIE_TRESC_MAX } from '@/lib/schemas';

/**
 * Ogłoszenia kadry (trener / kierownik) — jedno miejsce do pisania i
 * zarządzania nimi.
 *
 * Na pulpicie (telefon i desktop) to JEDEN zwarty wiersz o stałej wysokości,
 * stojący pod kartą „Dziś” — nigdy stos kart jedna pod drugą:
 *
 *  - 0 aktywnych ogłoszeń → komponent nie renderuje nic (żadnego pustego
 *    pudełka ani odstępu, więc powitanie i karta „Dziś” są zawsze na górze),
 *  - 1 aktywne → megafon + tytuł + strzałka, pod spodem `Drużyna · Ważne do 08.01`,
 *  - 2+ aktywnych → megafon + tytuł najnowszego + pigułka `+N` + strzałka,
 *    pod spodem `Łącznie N aktywne · dotknij, aby zarządzać`.
 *
 * Cały wiersz jest jednym przyciskiem (cel dotyku ≥ 44 px, `aria-label` mówi
 * wprost „3 aktywne ogłoszenia — zarządzaj”) — osobna pigułka „Zarządzaj”
 * obok strzałki powtarzała to samo i zabierała miejsce na tytuł. Kliknięcie
 * otwiera arkusz (`ArkuszDolny`) z pełną listą aktywnych ogłoszeń: licznikami
 * „Wyświetlone: X / Y rodziców”, „Kopiuj na WhatsApp”, „Usuń” i formularzem
 * nowego ogłoszenia.
 *
 * Formularz (treść max 280 znaków, „Ważne do”, przełącznik zasięgu tylko gdy
 * kadra ma kilka drużyn, „Wyślij push”) świadomie BEZ gotowych szablonów
 * 1-klik — treść pisze człowiek, a nie generator (rodzice dostają konkret,
 * nie formułkę). Po publikacji zostaje karta „Opublikowane” z „Kopiuj na
 * WhatsApp” (dla rodziców bez pusha).
 */
export function OgloszeniaKadry({
  druzyny,
  ogloszenia,
  wyswietlenia = {},
}: {
  /** Drużyny, w których użytkownik jest kadrą (admin / trener). */
  druzyny: { id: string; nazwa: string }[];
  ogloszenia: readonly Ogloszenie[];
  /** Liczniki pod aktywnymi ogłoszeniami — `id` ogłoszenia → licznik. */
  wyswietlenia?: Record<string, LicznikWyswietlen>;
}) {
  const router = useRouter();
  const [otwarte, setOtwarte] = useState(false);
  const [druzynaId, setDruzynaId] = useState(druzyny[0]?.id ?? '');
  const [zasieg, setZasieg] = useState<ZasiegOgloszenia>('druzyna');
  const [tresc, setTresc] = useState('');
  const [dniWaznosci, setDniWaznosci] = useState<number | null>(7);
  const [wyslijPush, setWyslijPush] = useState(true);
  const [trwa, setTrwa] = useState(false);
  const [opublikowane, setOpublikowane] = useState<string | null>(null);

  const aktywne = aktywneOgloszenia(ogloszenia, 20);
  if (druzyny.length === 0) return null;

  const wieleDruzyn = druzyny.length > 1;
  const nazwaDruzyny = druzyny.find((druzyna) => druzyna.id === druzynaId)?.nazwa ?? 'Drużyna';
  // Model paska liczy `lib/ogloszenia.ts` (sortowanie: najnowsze `created_at`
  // pierwsze) — komponent tylko go rysuje.
  const pasek = pasekOgloszenKadry({ ogloszenia, pokazDruzyna: wieleDruzyn });

  const opublikuj = async () => {
    if (!tresc.trim()) {
      toast.error('Napisz treść ogłoszenia.');
      return;
    }
    const skutecznyZasieg: ZasiegOgloszenia = wieleDruzyn ? zasieg : 'druzyna';
    setTrwa(true);
    try {
      const wynik = await dodajOgloszenie({
        druzynaId,
        tresc,
        dniWaznosci,
        wyslijPush,
        zasieg: skutecznyZasieg,
      });
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      setOpublikowane(
        tekstOgloszeniaNaWhatsApp({
          tresc,
          druzynaNazwa: skutecznyZasieg === 'wszystkie' ? null : nazwaDruzyny,
        }),
      );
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

  // Zamknięcie arkusza czyści kartę „Opublikowane” — po ponownym otwarciu
  // formularz ma być czysty, a nie wyglądać jakby właśnie coś wysłano.
  const zamknijArkusz = () => {
    setOtwarte(false);
    setOpublikowane(null);
  };

  return (
    <>
      {pasek && (
        <button
          type="button"
          onClick={() => setOtwarte(true)}
          data-testid="ogloszenia-kadry"
          aria-label={pasek.ariaLabel}
          className="mb-3 flex min-h-[44px] w-full touch-manipulation items-center gap-2.5 rounded-2xl border border-line bg-surface-1/80 px-3 py-2 text-left transition-colors hover:bg-overlay-1 focus-visible:ring-2 focus-visible:ring-focus active:bg-overlay-1 md:mb-4"
        >
          <Megaphone className="h-4 w-4 shrink-0 text-info" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-fg">{pasek.tytul}</span>
              {pasek.reszta !== null && (
                <span className="shrink-0 rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-info">
                  +{pasek.reszta}
                </span>
              )}
            </span>
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-fg-muted">
              {pasek.podpis ? (
                <span className="min-w-0 truncate">{pasek.podpis}</span>
              ) : (
                <>
                  {/* Nazwa drużyny ustępuje miejsca dacie ważności: to ona musi
                      zostać czytelna na 360 px („Ważne do 08.01”, nie „Waż…”). */}
                  {pasek.druzyna && (
                    <>
                      <span className="min-w-0 truncate">{pasek.druzyna}</span>
                      {pasek.waznosc && <span aria-hidden>·</span>}
                    </>
                  )}
                  {pasek.waznosc && (
                    <span className="shrink-0 whitespace-nowrap">{pasek.waznosc}</span>
                  )}
                </>
              )}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
        </button>
      )}
      {otwarte && (
        <ArkuszDolny
          tytul="Ogłoszenia dla rodziców"
          opis={odmien(
            aktywne.length,
            'aktywne ogłoszenie',
            'aktywne ogłoszenia',
            'aktywnych ogłoszeń',
          )}
          onZamknij={zamknijArkusz}
          etykietaZamkniecia="Zamknij ogłoszenia"
        >
          {opublikowane && (
            <div className="mb-4 rounded-2xl border border-ok/40 bg-ok/10 p-3">
              <p className="text-xs font-bold text-ok">Opublikowane ✓</p>
              <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-fg-soft">
                {opublikowane}
              </p>
              <div className="mt-2">
                <KopiujWiadomosc tekst={opublikowane} />
              </div>
            </div>
          )}

          {wieleDruzyn && (
            <div className="mb-3">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Komu
              </span>
              <div className="flex gap-2">
                {(
                  [
                    { wartosc: 'druzyna', etykieta: 'Jedna drużyna' },
                    { wartosc: 'wszystkie', etykieta: 'Wszystkie moje drużyny' },
                  ] as const
                ).map((opcja) => (
                  <button
                    key={opcja.wartosc}
                    type="button"
                    onClick={() => setZasieg(opcja.wartosc)}
                    aria-pressed={zasieg === opcja.wartosc}
                    className={`inline-flex min-h-[44px] flex-1 touch-manipulation items-center justify-center rounded-xl border px-2 text-center text-xs font-semibold transition-colors ${
                      zasieg === opcja.wartosc
                        ? 'border-info/50 bg-info/15 text-info'
                        : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
                    }`}
                  >
                    {opcja.etykieta}
                  </button>
                ))}
              </div>
            </div>
          )}

          {wieleDruzyn && zasieg === 'druzyna' && (
            <label className="mb-3 block">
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
              rows={4}
              maxLength={OGLOSZENIE_TRESC_MAX}
              placeholder={'Pierwsza linia to tytuł na panelu rodzica.\nnp. Zajęcia w piątek na hali — proszę o buty halowe.'}
              className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-base text-fg placeholder:text-fg-faint md:text-sm"
            />
            <span className="mt-1 block text-right text-[11px] tabular-nums text-fg-muted">
              {tresc.length}/{OGLOSZENIE_TRESC_MAX}
            </span>
          </label>

          <label className="mt-2 block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
              Ważne do
            </span>
            <select
              value={dniWaznosci === null ? 'bez' : String(dniWaznosci)}
              onChange={(e) =>
                setDniWaznosci(e.target.value === 'bez' ? null : Number(e.target.value))
              }
              className="min-h-[44px] w-full rounded-xl border border-line bg-surface-1 px-3 text-base text-fg md:text-sm"
            >
              {DNI_WAZNOSCI_OGLOSZENIA.map((dni) => (
                <option key={dni} value={String(dni)}>
                  Za {dni} dni
                </option>
              ))}
              <option value="bez">Bez terminu</option>
            </select>
          </label>

          <label className="mt-1 flex min-h-[44px] items-center gap-2 text-xs font-semibold text-fg-soft">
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
            className="mt-1 inline-flex min-h-[44px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-60"
          >
            {trwa && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Opublikuj
          </button>

          {aktywne.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Aktywne ogłoszenia
              </h3>
              <ul className="space-y-2">
                {aktywne.map((ogloszenie) => (
                  <WpisOgloszenia
                    key={ogloszenie.id}
                    ogloszenie={ogloszenie}
                    licznik={wyswietlenia[ogloszenie.id]}
                    pokazDruzyna={wieleDruzyn}
                    trwa={trwa}
                    onUsun={usun}
                  />
                ))}
              </ul>
            </>
          )}
        </ArkuszDolny>
      )}
    </>
  );
}

/**
 * Jeden aktywny wpis u kadry: tytuł (pierwsza linia treści), reszta treści,
 * data / drużyna / ważność, licznik „Wyświetlone: X / Y rodziców” i akcje
 * („Kopiuj na WhatsApp” + „Usuń”). Wspólny dla bloku desktopowego i arkusza —
 * w arkuszu widać więcej niż `OGLOSZENIA_NA_KARCIE` pozycji.
 */
function WpisOgloszenia({
  ogloszenie,
  licznik,
  pokazDruzyna,
  trwa,
  onUsun,
}: {
  ogloszenie: Ogloszenie;
  licznik?: LicznikWyswietlen;
  pokazDruzyna: boolean;
  trwa: boolean;
  onUsun: (id: string) => void | Promise<void>;
}) {
  const waznosc = opisWaznosci(ogloszenie.wygasaAt);
  const cialo = cialoOgloszenia(ogloszenie.tresc);
  return (
    <li className="rounded-xl border border-line bg-overlay-1 px-3 py-2">
      <p className="break-words text-xs font-bold text-fg">{tytulOgloszenia(ogloszenie.tresc)}</p>
      {cialo && (
        <p className="mt-0.5 whitespace-pre-line break-words text-xs leading-relaxed text-fg-soft">
          {cialo}
        </p>
      )}
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-fg-muted">
        <span>{dataOgloszenia(ogloszenie.createdAt)}</span>
        {pokazDruzyna && ogloszenie.druzynaNazwa ? <span>· {ogloszenie.druzynaNazwa}</span> : null}
        {waznosc ? <span>· {waznosc}</span> : null}
      </p>
      {licznik && licznik.rodzice > 0 && (
        <p className="mt-1 text-[11px] font-semibold tabular-nums text-info">
          {etykietaWyswietlen(licznik)}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <KopiujWiadomosc
          tekst={tekstOgloszeniaNaWhatsApp({
            tresc: ogloszenie.tresc,
            druzynaNazwa: pokazDruzyna ? ogloszenie.druzynaNazwa : null,
          })}
        />
        <button
          type="button"
          onClick={() => void onUsun(ogloszenie.id)}
          disabled={trwa}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 whitespace-nowrap rounded-xl border border-danger-pill-line bg-danger-pill-bg px-3 text-xs font-semibold text-danger-strong transition-colors hover:bg-danger-solid hover:text-on-danger disabled:opacity-60"
        >
          <Trash2 className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          Usuń
        </button>
      </div>
    </li>
  );
}
