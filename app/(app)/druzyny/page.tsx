import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getDruzyny, getActiveDruzynaId } from '@/lib/druzyny';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { ActivateTeamButton } from '@/components/ActivateTeamButton';
import { ArrowLeft, Users, Plus, Pencil, Check } from 'lucide-react';
import { NewTeamFAB } from '@/components/NewTeamFAB';

const KOLORY: Record<string, string> = {
  green: 'from-green-400 to-green-700',
  blue: 'from-blue-400 to-blue-700',
  purple: 'from-purple-400 to-purple-700',
  orange: 'from-orange-400 to-orange-700',
  red: 'from-red-400 to-red-700',
  yellow: 'from-yellow-400 to-yellow-700',
  pink: 'from-pink-400 to-pink-700',
  slate: 'from-fg-muted to-surface-3',
};

export default async function DruzynyPage() {
  const [druzyny, activeId] = await Promise.all([
    getDruzyny(),
    getActiveDruzynaId(),
  ]);
  const activeDruzyna = druzyny.find((druzyna) => druzyna.id === activeId);

  const countMap: Record<string, number> = {};
  if (druzyny.length > 0) {
    const supabase = await createClient();
    const { data: zawodnicy, error } = await supabase
      .from('zawodnicy')
      .select('druzyna_id')
      .in('druzyna_id', druzyny.map((druzyna) => druzyna.id));

    if (error) {
      throw new Error(`Nie udało się pobrać zawodników drużyn: ${error.message}`);
    }

    (zawodnicy ?? []).forEach((z) => {
      if (z.druzyna_id) countMap[z.druzyna_id] = (countMap[z.druzyna_id] ?? 0) + 1;
    });
  }

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-4 sm:mb-6">
        <PageHeader
          title="Drużyny"
          icon={Users}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={
            <>
              <Link
                href="/dashboard"
                aria-label="Wróć do pulpitu"
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg transition-colors hover:bg-surface-1 md:flex"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <TopBar druzyny={druzyny} activeId={activeId} />
            </>
          }
        />
      </header>

      {druzyny.length === 0 ? (
        <div className="max-w-2xl bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-12 text-center animate-fadeIn shadow-2xl shadow-black/60 relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-40 bg-green-500/20 rounded-full blur-3xl" />
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-surface-2/70 border border-line flex items-center justify-center mx-auto mb-5">
              <Users className="w-10 h-10 text-ok" strokeWidth={1.5} />
            </div>
            <h3 className="font-bold text-xl mb-2 text-fg drop-shadow">Zacznijmy od drużyny</h3>
            <p className="text-sm text-fg-muted mb-6 max-w-xs mx-auto">
              Utwórz pierwszą drużynę, żeby zarządzać zawodnikami i planować treningi.
            </p>
            <Link href="/druzyny/nowa" className="group inline-flex items-center gap-2 bg-ok-solid hover:bg-ok-solid-hover text-on-ok font-semibold px-5 py-3 rounded-2xl text-sm transition-all hover:shadow-lg hover:shadow-green-500/40 hover:-translate-y-0.5">
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
              Utwórz pierwszą drużynę
            </Link>
          </div>
        </div>
      ) : (
        /* `pb-32` na telefonie: zielony FAB (`NewTeamFAB`) stoi na
           `bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+68px)]`
           i ma 48 px wysokości, więc bez safe area sięga 124 px od dołu
           ekranu. Bez tego odstępu zasłaniał „Ustaw jako aktywną” oraz
           ołówek na ostatniej drużynie z listy. Karty „+ Dodaj kolejną
           drużynę” już nie ma — dublowała FAB i na desktopie wyglądała
           jak brakujący kafelek siatki. */
        <div
          data-testid="lista-druzyn"
          className="grid grid-cols-1 gap-3 pb-32 md:grid-cols-2 md:pb-6"
        >
            {druzyny.map((d) => {
              const isActive = d.id === activeId;
              const gradient = KOLORY[d.kolor] ?? KOLORY.green;
              const count = countMap[d.id] ?? 0;
              const inicjal = d.nazwa.charAt(0).toUpperCase();
              const isAdmin = d.rola === 'admin';
              
              return (
                <div key={d.id} className={`group relative flex items-center gap-4 backdrop-blur-md border rounded-2xl p-4 transition-all ${isActive ? 'bg-overlay-1 border-green-400/40 shadow-lg shadow-green-500/10' : 'bg-overlay-1 border-line hover:bg-overlay-2 hover:border-line-strong'}`}>
                  {isActive && <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r bg-green-500" />}

                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center flex-shrink-0 font-black text-lg text-fg shadow-lg overflow-hidden`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- logo leży w Supabase Storage pod dowolnym hostem, next/image wymagałby remotePatterns z wildcardem */}
                    {d.logo_url ? <img src={d.logo_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-contain p-1" /> : inicjal}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-fg truncate">{d.nazwa}</span>
                      {isActive && <span className="text-[10px] uppercase tracking-wider font-bold text-ok bg-green-500/15 border border-green-400/30 px-1.5 py-0.5 rounded flex items-center gap-1"><Check className="w-2.5 h-2.5" strokeWidth={3} /> Aktywna</span>}
                      <span className="text-[10px] uppercase tracking-wider font-bold text-info bg-blue-500/15 border border-blue-400/30 px-1.5 py-0.5 rounded">
                        {d.rola === 'admin' ? 'Kierownik' : 'Trener'}
                      </span>
                    </div>
                    <div className="text-xs text-fg-muted mt-0.5">
                      {d.rocznik ? `Rocznik ${d.rocznik} · ` : ''}
                      {count === 0 ? 'brak zawodników' : `${count} ${count === 1 ? 'zawodnik' : 'zawodników'}`}
                    </div>
                    {!isActive && <ActivateTeamButton teamId={d.id} />}
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0 relative z-10">
                    {isAdmin ? (
                      <Link href={`/druzyny/${d.id}/edytuj`} className="w-9 h-9 rounded-xl bg-overlay-1 hover:bg-overlay-3 border border-line hover:border-line-strong flex items-center justify-center text-fg-muted hover:text-fg transition-all" title="Edytuj drużynę">
                        <Pencil className="w-4 h-4" />
                      </Link>
                    ) : (
                      <div className="w-9 h-9 rounded-xl border border-line-soft flex items-center justify-center text-fg-faint cursor-not-allowed" title="Brak uprawnień do edycji">
                        <Pencil className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}
      <NewTeamFAB />
    </div>
  );
}