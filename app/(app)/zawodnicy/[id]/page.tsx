import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { ETYKIETA_OBECNOSCI, naStatusObecnosci } from '@/lib/statusy-obecnosci';
import { odmienPoLiczbie, formatTypWydarzenia } from '@/lib/dashboard-prezentacja';
import { inicjalyZawodnika } from '@/lib/inicjaly';
import { formatujNumer, numerRodzica } from '@/lib/whatsapp';
import { DeleteButton } from './edytuj/DeleteButton';
import { OpiekunowieManager } from './OpiekunowieManager';
import {
  ArrowLeft, CheckCircle2, XCircle, FileText, Pencil, Phone, Mail, Calendar, Trophy, Target, TrendingUp, Activity, ChevronDown, UserRoundCheck,
} from 'lucide-react';

type TreningRow = { id: number; data: string; godzina: string; typ: string; przeciwnik: string | null; };
type WpisZTreningiem = { status: string; trening_id: number; trening: TreningRow; };
/** Wiersz joinu `obecnosc -> treningi` — join może zwrócić `null`, gdy trening
 *  wypadł z zakresu (RLS/filtr drużyny), dlatego odsiewamy go typem. */
type WpisStatus = { status: string; trening_id: number; trening: TreningRow | null };

export default async function KartaZawodnika({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) notFound();

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) redirect('/druzyny/nowa');

  const { data: zawodnik, error: errZ } = await supabase
    .from('zawodnicy')
    .select('id, imie, nazwisko, rocznik, pozycja, numer, kontakt_rodzica, notatki')
    .eq('id', idNum)
    .eq('druzyna_id', druzynaId)
    .single();
  if (errZ || !zawodnik) notFound();

  // OPTYMALIZACJA: Złączenie (join) zamiast .in() na setkach ID
  const { data: wpisy } = await supabase
    .from('obecnosc')
    .select(`
      status,
      trening_id,
      trening:treningi!inner (id, data, godzina, typ, przeciwnik)
    `)
    .eq('zawodnik_id', idNum)
    .eq('trening.druzyna_id', druzynaId);

  // Supabase bez wygenerowanych typów wnioskuje join `!inner` jako tablicę —
  // w runtime to pojedynczy obiekt, więc rzutujemy na własny typ wiersza.
  const wpisyLista = (wpisy ?? []) as unknown as WpisStatus[];

  // Tylko dwa stany: trener odhacza obecność albo jej brak. Historyczne
  // 'spozniony' / 'usprawiedliwiony' wchodzą do odpowiedniego z nich.
  const stats = { obecny: 0, nieobecny: 0, total: 0 };
  wpisyLista.forEach((w) => {
    stats.total += 1;
    if (naStatusObecnosci(w.status) === 'obecny') stats.obecny += 1;
    else stats.nieobecny += 1;
  });

  const procent = stats.total > 0 ? Math.round((stats.obecny / stats.total) * 100) : 0;

  // ── Opiekunowie (moduł rodzica) ────────────────────────────────
  const [
    { data: powiazania, error: powiazaniaError },
    { data: zaproszeniaRodzicow, error: zaproszeniaError },
  ] = await Promise.all([
    supabase
      .from('zawodnik_opiekunowie')
      .select('user_id, created_at')
      .eq('zawodnik_id', idNum)
      .order('created_at', { ascending: true }),
    supabase
      .from('druzyna_zaproszenia')
      .select('id, email, telefon, expires_at')
      .eq('zawodnik_id', idNum)
      .eq('rola', 'rodzic')
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }),
  ]);

  if (powiazaniaError) {
    throw new Error(`Nie udało się pobrać opiekunów: ${powiazaniaError.message}`);
  }
  if (zaproszeniaError) {
    throw new Error(`Nie udało się pobrać zaproszeń dla rodziców: ${zaproszeniaError.message}`);
  }

  const admin = createAdminClient();
  const opiekunowie = await Promise.all(
    (powiazania ?? []).map(async (powiazanie) => {
      const { data, error: userError } = await admin.auth.admin.getUserById(powiazanie.user_id);
      if (userError || !data.user) {
        return { id: powiazanie.user_id, email: null, name: null, created_at: powiazanie.created_at };
      }

      const metadata = data.user.user_metadata as Record<string, unknown>;
      const imie = typeof metadata.imie === 'string' ? metadata.imie.trim() : '';
      const nazwisko = typeof metadata.nazwisko === 'string' ? metadata.nazwisko.trim() : '';
      const fullName = typeof metadata.full_name === 'string' ? metadata.full_name.trim() : '';
      const name = [imie, nazwisko].filter(Boolean).join(' ') || fullName || null;

      return {
        id: powiazanie.user_id,
        email: data.user.email ?? null,
        name,
        created_at: powiazanie.created_at,
      };
    }),
  );

  const wpisyZGrupowane: WpisZTreningiem[] = wpisyLista
    .map((w) => ({ status: w.status, trening_id: w.trening_id, trening: w.trening }))
    .filter((w): w is WpisZTreningiem => w.trening !== null)
    .sort((a, b) => (a.trening.data < b.trening.data ? 1 : -1));

  type GrupaMiesiac = { iso: string; label: string; rok: number; miesiac: number; wpisy: WpisZTreningiem[]; obecni: number; total: number; };

  const grupyMap = new Map<string, GrupaMiesiac>();
  wpisyZGrupowane.forEach((w) => {
    const isoMies = w.trening.data.slice(0, 7);
    if (!grupyMap.has(isoMies)) {
      const [rr, mm] = isoMies.split('-').map(Number);
      const d = new Date(rr, mm - 1, 1);
      const nazwa = d.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
      grupyMap.set(isoMies, { iso: isoMies, label: nazwa.charAt(0).toUpperCase() + nazwa.slice(1), rok: rr, miesiac: mm, wpisy: [], obecni: 0, total: 0 });
    }
    const g = grupyMap.get(isoMies)!;
    g.wpisy.push(w);
    g.total += 1;
    if (naStatusObecnosci(w.status) === 'obecny') g.obecni += 1;
  });

  const grupy = Array.from(grupyMap.values());

  const statusInfo = (s: string) => {
    if (naStatusObecnosci(s) === 'obecny') {
      return {
        icon: CheckCircle2,
        color: 'text-ok',
        label: ETYKIETA_OBECNOSCI.obecny,
        bg: 'bg-ok/10 border border-ok/30',
      };
    }
    return {
      icon: XCircle,
      color: 'text-danger',
      label: ETYKIETA_OBECNOSCI.nieobecny,
      bg: 'bg-danger/10 border border-danger/30',
    };
  };

  const kolorMiesiaca = (proc: number) => {
    if (proc >= 80) return { bg: 'bg-ok/10', border: 'border-ok/40', text: 'text-ok' };
    if (proc >= 60) return { bg: 'bg-warn/10', border: 'border-warn/40', text: 'text-warn' };
    return { bg: 'bg-danger/10', border: 'border-danger/40', text: 'text-danger' };
  };

  /**
   * Awatar: numer na koszulce, a gdy go nie ma — inicjały jak na liście kadry
   * (`lib/inicjaly.ts`, ten sam zapas ma panel rodzica). Sam myślnik czytał się
   * jak brakująca ikona („błąd zamiast zawodnika”).
   */
  const inicjaly = inicjalyZawodnika(zawodnik.imie, zawodnik.nazwisko);

  /**
   * Ten sam numer, który trener widzi pod przyciskiem WhatsAppa: raz
   * znormalizowany do E.164, raz rozbity na trójki. Wcześniej nagłówek karty
   * pokazywał surowy wpis z bazy („607393671”), więc jeden numer miał dwie
   * postacie na jednym ekranie.
   */
  const numerRodzicaTel = numerRodzica(zawodnik.kontakt_rodzica);
  const telefonRodzica = formatujNumer(numerRodzicaTel) ?? zawodnik.kontakt_rodzica;

  /** E-mail podpiętego rodzica — obok telefonu, żeby oba kanały były w nagłówku. */
  const emailRodzica = opiekunowie.find((opiekun) => opiekun.email)?.email ?? null;

  return (
    <div className="w-full max-w-screen-2xl">
      {/* Górny pasek: powrót do kadry po lewej, akcje karty po prawej. Wcześniej
          Edytuj/Usuń stały w wierszu wewnątrz karty i przy 360 px zabierały
          miejsce imieniu zawodnika — tutaj mają własne 44×44 px i nie uciskają
          treści. */}
      <header
        className="mb-6 flex items-center gap-3 animate-fadeIn"
        data-testid="pasek-karty-zawodnika"
      >
        <Link
          href="/kadra"
          aria-label="Wróć do listy kadry"
          title="Wróć do listy kadry"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg backdrop-blur-md transition-colors hover:bg-surface-1"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-fg-soft drop-shadow sm:text-xl">
          Karta zawodnika
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/zawodnicy/${idNum}/edytuj`}
            aria-label="Edytuj zawodnika"
            title="Edytuj zawodnika"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-line-strong bg-overlay-2 text-fg backdrop-blur-md transition-colors hover:bg-overlay-3"
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </Link>
          <DeleteButton id={idNum} compact />
        </div>
      </header>

      <div
        data-testid="karta-zawodnika"
        className="relative mb-4 overflow-hidden rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl backdrop-blur-md animate-fadeIn sm:p-6"
      >
        <div
          aria-hidden
          className="absolute right-0 top-0 h-40 w-40 -translate-y-1/2 translate-x-1/2 rounded-full bg-ok/10 blur-3xl"
        />
        <div className="relative flex items-start gap-3 sm:gap-4">
          <div className="relative shrink-0">
            <div
              aria-hidden
              className="absolute inset-0 rounded-2xl bg-ok/25 opacity-60 blur-lg"
            />
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-ok-solid to-ok-strong font-bold text-on-ok shadow-lg sm:h-20 sm:w-20">
              {zawodnik.numer != null ? (
                <span className="text-2xl tabular-nums sm:text-3xl">{zawodnik.numer}</span>
              ) : (
                <span className="text-lg tracking-wide sm:text-2xl">{inicjaly}</span>
              )}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            {/* Naturalne łamanie między wyrazami: polskie nazwiska mają
                dzielić się na spacji („Igor / Kamiński”), a nie w środku. */}
            <h2 className="text-xl font-bold leading-snug tracking-tight text-fg sm:text-2xl">
              {zawodnik.imie} {zawodnik.nazwisko}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {zawodnik.pozycja && (
                <span className="inline-flex items-center gap-1 rounded-full border border-ok/40 bg-ok/10 px-2.5 py-1 text-xs font-medium text-ok-strong">
                  <Target className="h-3 w-3" aria-hidden /> {zawodnik.pozycja}
                </span>
              )}
              {zawodnik.rocznik && (
                <span className="inline-flex items-center rounded-full border border-warn/40 bg-warn/10 px-2.5 py-1 text-xs font-medium text-warn-strong">
                  {zawodnik.rocznik}
                </span>
              )}
              {/* Znacznik, że rodzic ma już podpięte konto — bez wchodzenia
                  w sekcję Opiekunowie trener widzi, kto jest „obdzielony”. */}
              {opiekunowie.length > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-info/40 bg-info/10 px-2.5 py-1 text-xs font-medium text-info-strong"
                  title="Rodzic ma podpięte konto"
                >
                  <UserRoundCheck className="h-3 w-3" aria-hidden /> Rodzic podpięty
                </span>
              )}
            </div>
          </div>
        </div>

        {zawodnik.kontakt_rodzica && (
          <div className="relative mt-4 flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg-soft">
            <Phone className="h-4 w-4 shrink-0 text-ok" aria-hidden />
            {numerRodzicaTel ? (
              <a href={`tel:+${numerRodzicaTel}`} className="truncate font-medium hover:underline">
                {telefonRodzica}
              </a>
            ) : (
              <span className="truncate font-medium">{telefonRodzica}</span>
            )}
            <span className="ml-auto shrink-0 text-xs text-fg-muted">Rodzic</span>
          </div>
        )}

        {/* E-mail podpiętego rodzica tuż pod telefonem: trener ma oba kanały
            w jednym miejscu i nie musi przewijać do sekcji Opiekunowie, żeby
            sprawdzić, na jaki adres poszło zaproszenie. */}
        {emailRodzica && (
          <div className="relative mt-2 flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg-soft">
            <Mail className="h-4 w-4 shrink-0 text-ok" aria-hidden />
            <a href={`mailto:${emailRodzica}`} className="truncate font-medium hover:underline">
              {emailRodzica}
            </a>
            <span className="ml-auto shrink-0 text-xs text-fg-muted">Rodzic</span>
          </div>
        )}
      </div>

      <div className={`mb-4 grid grid-cols-1 gap-4 ${grupy.length > 0 ? 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]' : ''}`}>
        <div
          className="rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl backdrop-blur-md animate-fadeIn sm:p-6"
          data-testid="karta-frekwencji"
        >
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-ok" aria-hidden />
            <h3 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Frekwencja</h3>
          </div>
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0" style={{ width: 96, height: 96 }}>
              <svg width={96} height={96} className="-rotate-90" aria-hidden>
                <circle cx={48} cy={48} r={40} stroke="var(--color-line)" strokeWidth={8} fill="none" />
                <circle
                  cx={48}
                  cy={48}
                  r={40}
                  stroke={
                    procent >= 80
                      ? 'var(--color-ok)'
                      : procent >= 60
                        ? 'var(--color-warn)'
                        : 'var(--color-danger)'
                  }
                  strokeWidth={8}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={2 * Math.PI * 40 - (procent / 100) * (2 * Math.PI * 40)}
                  style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-overlay-1">
                  <Trophy className="h-5 w-5 text-fg-muted" strokeWidth={2} aria-hidden />
                </div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-3xl font-bold text-fg sm:text-4xl">{procent}%</div>
              <div className="mt-1 text-sm text-fg-soft">
                {stats.obecny} z {stats.total} {stats.total === 1 ? 'treningu' : 'treningów'}
              </div>
              <div className="mt-1 text-xs text-fg-muted">
                {procent >= 80 ? 'Świetna frekwencja' : procent >= 60 ? 'Dobra frekwencja' : 'Warto poprawić'}
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="flex items-center gap-3 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" strokeWidth={2.5} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs text-fg-muted">{ETYKIETA_OBECNOSCI.obecny}</div>
                <div className="text-lg font-bold leading-tight text-fg">{stats.obecny}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5">
              <XCircle className="h-4 w-4 shrink-0 text-danger" strokeWidth={2.5} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs text-fg-muted">{ETYKIETA_OBECNOSCI.nieobecny}</div>
                <div className="text-lg font-bold leading-tight text-fg">{stats.nieobecny}</div>
              </div>
            </div>
          </div>
        </div>
        {grupy.length > 0 && (
          <div className="rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl backdrop-blur-md animate-fadeIn sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-3.5 w-3.5 text-ok" aria-hidden />
                <h3 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Historia treningów</h3>
              </div>
              <span className="text-[10px] font-semibold text-fg-faint">
                {stats.total} {odmienPoLiczbie(stats.total, ['wpis', 'wpisy', 'wpisów'])} · {grupy.length}{' '}
                {odmienPoLiczbie(grupy.length, ['miesiąc', 'miesiące', 'miesięcy'])}
              </span>
            </div>
            <div className="space-y-2">
              {grupy.map((g, idx) => {
                const proc = g.total > 0 ? Math.round((g.obecni / g.total) * 100) : 0;
                const kol = kolorMiesiaca(proc);
                return (
                  <details key={g.iso} open={idx === 0} className="group overflow-hidden rounded-2xl border border-line bg-overlay-1">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 transition-colors hover:bg-overlay-1 [&::-webkit-details-marker]:hidden">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${kol.bg} ${kol.border}`}>
                          <span className={`text-sm font-black ${kol.text}`}>{String(g.miesiac).padStart(2, '0')}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold capitalize text-fg">{g.label}</div>
                          <div className="text-[10px] text-fg-muted">
                            {g.total} {odmienPoLiczbie(g.total, ['trening', 'treningi', 'treningów'])} ·{' '}
                            <span className={`font-semibold ${kol.text}`}>{proc}%</span> frekwencji
                          </div>
                        </div>
                      </div>
                      <ChevronDown className="h-4 w-4 shrink-0 text-fg-faint transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="space-y-1 border-t border-line-soft px-3 pb-2 pt-1">
                      {g.wpisy.map((w, i) => {
                        const info = statusInfo(w.status);
                        const Icon = info.icon;
                        return (
                          <div key={`${w.trening_id}-${w.status}-${i}`} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-overlay-1">
                            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${info.bg}`}>
                              <Icon className={`h-3.5 w-3.5 ${info.color}`} strokeWidth={2.5} aria-hidden />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-fg">
                                {formatTypWydarzenia(w.trening.typ)}
                                {w.trening.przeciwnik && (
                                  <span className="font-normal text-fg-muted"> vs {w.trening.przeciwnik}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-fg-muted">
                                <Calendar className="h-2.5 w-2.5" aria-hidden />
                                {new Date(w.trening.data).toLocaleDateString('pl-PL', {
                                  weekday: 'short',
                                  day: '2-digit',
                                  month: '2-digit',
                                })}
                                {w.trening.godzina && ` · ${w.trening.godzina}`}
                              </div>
                            </div>
                            <span className={`text-[10px] font-semibold ${info.color}`}>{info.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {zawodnik.notatki && (
        <div className="rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl backdrop-blur-md animate-fadeIn sm:p-6">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-3.5 w-3.5 text-ok" aria-hidden />
            <h3 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Notatki trenera</h3>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-fg-soft">{zawodnik.notatki}</div>
        </div>
      )}

      <div className="mt-4">
        <OpiekunowieManager
          zawodnikId={idNum}
          zawodnikImie={`${zawodnik.imie} ${zawodnik.nazwisko}`.trim()}
          telefonRodzica={zawodnik.kontakt_rodzica}
          opiekunowie={opiekunowie}
          zaproszenia={zaproszeniaRodzicow ?? []}
        />
      </div>
    </div>
  );
}