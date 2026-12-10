import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { ETYKIETA_OBECNOSCI, naStatusObecnosci } from '@/lib/statusy-obecnosci';
import { odmienPoLiczbie } from '@/lib/dashboard-prezentacja';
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
      return { icon: CheckCircle2, color: 'text-ok', label: ETYKIETA_OBECNOSCI.obecny, bg: 'from-green-400 to-green-600' };
    }
    return { icon: XCircle, color: 'text-danger', label: ETYKIETA_OBECNOSCI.nieobecny, bg: 'from-red-400 to-red-600' };
  };

  const kolorMiesiaca = (proc: number) => {
    if (proc >= 80) return { bg: 'bg-green-500/15', border: 'border-green-400/40', text: 'text-ok' };
    if (proc >= 60) return { bg: 'bg-amber-500/15', border: 'border-amber-400/40', text: 'text-warn' };
    return { bg: 'bg-red-500/15', border: 'border-red-400/40', text: 'text-danger' };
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
      <header className="mb-6 flex items-center gap-3 animate-fadeIn">
        <Link href="/kadra" className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-xl font-semibold text-fg-soft drop-shadow">Karta zawodnika</h1>
      </header>

      <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 md:p-6 mb-4 animate-fadeIn relative overflow-hidden shadow-2xl shadow-black/60">
        <div className="absolute top-0 right-0 w-40 h-40 bg-green-500/30 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="relative flex items-start gap-4">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-green-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-20 h-20 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 flex items-center justify-center font-bold shadow-2xl text-fg">
              {zawodnik.numer != null ? (
                <span className="text-3xl tabular-nums">{zawodnik.numer}</span>
              ) : (
                <span className="text-2xl tracking-wide">{inicjaly}</span>
              )}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl md:text-2xl font-bold text-fg drop-shadow-lg leading-tight break-words">{zawodnik.imie} {zawodnik.nazwisko}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {zawodnik.pozycja && (
                <span className="inline-flex items-center gap-1 bg-green-500/20 border border-green-400/40 rounded-full px-2.5 py-1 text-xs font-medium text-ok-soft"><Target className="w-3 h-3" /> {zawodnik.pozycja}</span>
              )}
              {zawodnik.rocznik && (
                <span className="inline-flex items-center bg-yellow-500/20 border border-yellow-400/40 rounded-full px-2.5 py-1 text-xs font-medium text-warn-soft">{zawodnik.rocznik}</span>
              )}
              {/* Znacznik, że rodzic ma już podpięte konto — bez wchodzenia
                  w sekcję Opiekunowie trener widzi, kto jest „obdzielony”. */}
              {opiekunowie.length > 0 && (
                <span className="inline-flex items-center gap-1 bg-blue-500/20 border border-blue-400/40 rounded-full px-2.5 py-1 text-xs font-medium text-info-strong" title="Rodzic ma podpięte konto">
                  <UserRoundCheck className="w-3 h-3" /> Rodzic podpięty
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link href={`/zawodnicy/${idNum}/edytuj`} className="w-10 h-10 rounded-xl bg-overlay-2 hover:bg-overlay-3 backdrop-blur-md border border-line-strong flex items-center justify-center text-fg transition-colors" title="Edytuj zawodnika">
              <Pencil className="w-4 h-4" />
            </Link>
            <DeleteButton id={idNum} compact />
          </div>
        </div>

        {zawodnik.kontakt_rodzica && (
          <div className="relative mt-4 flex items-center gap-2 text-sm text-fg/90 bg-overlay-1 border border-line rounded-xl px-3 py-2.5">
            <Phone className="w-4 h-4 text-ok flex-shrink-0" />
            {numerRodzicaTel ? (
              <a href={`tel:+${numerRodzicaTel}`} className="font-medium truncate hover:underline">
                {telefonRodzica}
              </a>
            ) : (
              <span className="font-medium truncate">{telefonRodzica}</span>
            )}
            <span className="text-xs text-fg-muted ml-auto flex-shrink-0">Rodzic</span>
          </div>
        )}

        {/* E-mail podpiętego rodzica tuż pod telefonem: trener ma oba kanały
            w jednym miejscu i nie musi przewijać do sekcji Opiekunowie, żeby
            sprawdzić, na jaki adres poszło zaproszenie. */}
        {emailRodzica && (
          <div className="relative mt-2 flex items-center gap-2 text-sm text-fg/90 bg-overlay-1 border border-line rounded-xl px-3 py-2.5">
            <Mail className="w-4 h-4 text-ok flex-shrink-0" />
            <a href={`mailto:${emailRodzica}`} className="font-medium truncate hover:underline">
              {emailRodzica}
            </a>
            <span className="text-xs text-fg-muted ml-auto flex-shrink-0">Rodzic</span>
          </div>
        )}
      </div>

      <div className={`grid grid-cols-1 gap-4 mb-4 ${grupy.length > 0 ? 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]' : ''}`}>
        <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 animate-fadeIn shadow-2xl shadow-black/60">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-3.5 h-3.5 text-ok" />
            <h3 className="text-xs font-bold text-fg-soft uppercase tracking-widest">Frekwencja</h3>
          </div>
          <div className="flex items-center gap-5">
            <div className="relative flex-shrink-0" style={{ width: 96, height: 96 }}>
              <svg width={96} height={96} className="-rotate-90">
                <circle cx={48} cy={48} r={40} stroke="var(--color-line)" strokeWidth={8} fill="none" />
                <circle cx={48} cy={48} r={40} stroke={procent >= 80 ? '#22c55e' : procent >= 60 ? '#eab308' : '#ef4444'} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={2 * Math.PI * 40} strokeDashoffset={(2 * Math.PI * 40) - (procent / 100) * (2 * Math.PI * 40)} style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-overlay-1 border border-line flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-fg-muted" strokeWidth={2} />
                </div>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-4xl font-bold text-fg drop-shadow">{procent}%</div>
              <div className="text-sm text-fg-soft mt-1">{stats.obecny} z {stats.total} {stats.total === 1 ? 'treningu' : 'treningów'}</div>
              <div className="text-xs text-fg-muted mt-1">{procent >= 80 ? 'Świetna frekwencja' : procent >= 60 ? 'Dobra frekwencja' : 'Warto poprawić'}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-5">
            <div className="flex items-center gap-3 bg-green-500/15 border border-green-400/30 rounded-xl px-3 py-2.5"><CheckCircle2 className="w-4 h-4 text-ok flex-shrink-0" strokeWidth={2.5} /><div className="flex-1 min-w-0"><div className="text-xs text-fg-muted truncate">{ETYKIETA_OBECNOSCI.obecny}</div><div className="font-bold text-fg text-lg leading-tight">{stats.obecny}</div></div></div>
            <div className="flex items-center gap-3 bg-red-500/15 border border-red-400/30 rounded-xl px-3 py-2.5"><XCircle className="w-4 h-4 text-danger flex-shrink-0" strokeWidth={2.5} /><div className="flex-1 min-w-0"><div className="text-xs text-fg-muted truncate">{ETYKIETA_OBECNOSCI.nieobecny}</div><div className="font-bold text-fg text-lg leading-tight">{stats.nieobecny}</div></div></div>
          </div>

        </div>
        {grupy.length > 0 && (
          <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 animate-fadeIn shadow-2xl shadow-black/60">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2"><TrendingUp className="w-3.5 h-3.5 text-ok" /><h3 className="text-xs font-bold text-fg-soft uppercase tracking-widest">Historia treningów</h3></div>
              <span className="text-[10px] font-semibold text-fg-faint">{stats.total} {odmienPoLiczbie(stats.total, ['wpis', 'wpisy', 'wpisów'])} · {grupy.length} {odmienPoLiczbie(grupy.length, ['miesiąc', 'miesiące', 'miesięcy'])}</span>
            </div>
            <div className="space-y-2">
              {grupy.map((g, idx) => {
                const proc = g.total > 0 ? Math.round((g.obecni / g.total) * 100) : 0;
                const kol = kolorMiesiaca(proc);
                return (
                  <details key={g.iso} open={idx === 0} className="group rounded-2xl overflow-hidden border border-line bg-overlay-1">
                    <summary className="flex items-center justify-between gap-3 p-3 cursor-pointer hover:bg-overlay-1 transition-colors list-none [&::-webkit-details-marker]:hidden">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl ${kol.bg} border ${kol.border} flex items-center justify-center flex-shrink-0`}><span className={`text-sm font-black ${kol.text}`}>{String(g.miesiac).padStart(2, '0')}</span></div>
                        <div className="min-w-0"><div className="text-sm font-bold text-fg capitalize truncate">{g.label}</div><div className="text-[10px] text-fg-muted">{g.total} {odmienPoLiczbie(g.total, ['trening', 'treningi', 'treningów'])} · <span className={`font-semibold ${kol.text}`}>{proc}%</span> frekwencji</div></div>
                      </div>
                      <ChevronDown className="w-4 h-4 text-fg-faint flex-shrink-0 group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3 pb-2 pt-1 space-y-1 border-t border-line-soft">
                      {g.wpisy.map((w, i) => {
                        const info = statusInfo(w.status);
                        const Icon = info.icon;
                        return (
                          <div key={`${w.trening_id}-${w.status}-${i}`} className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-overlay-1 transition-colors">
                            <div className={`relative w-8 h-8 rounded-lg bg-gradient-to-br ${info.bg} flex items-center justify-center flex-shrink-0 shadow-sm`}><Icon className="w-3.5 h-3.5 text-fg" strokeWidth={2.5} /></div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-fg truncate capitalize">{w.trening.typ}{w.trening.przeciwnik && <span className="text-fg-muted font-normal"> vs {w.trening.przeciwnik}</span>}</div>
                              <div className="text-[10px] text-fg-muted flex items-center gap-1"><Calendar className="w-2.5 h-2.5" />{new Date(w.trening.data).toLocaleDateString('pl-PL', { weekday: 'short', day: '2-digit', month: '2-digit' })}{w.trening.godzina && ` · ${w.trening.godzina}`}</div>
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
        <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 animate-fadeIn shadow-2xl shadow-black/60">
          <div className="flex items-center gap-2 mb-3"><FileText className="w-3.5 h-3.5 text-ok" /><h3 className="text-xs font-bold text-fg-soft uppercase tracking-widest">Notatki trenera</h3></div>
          <div className="text-sm whitespace-pre-wrap text-fg/90 leading-relaxed">{zawodnik.notatki}</div>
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