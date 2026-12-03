import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna } from '@/lib/druzyny';
import { addDays, toISO, getMonday } from '@/lib/dates';
import { redirect } from 'next/navigation';
import { KalendarzClient } from './KalendarzClient';
import { TopBar } from '@/components/TopBar';
import { PageHeaderLogo } from '@/components/PageHeaderLogo';
import { Calendar as CalendarIcon } from 'lucide-react';

export default async function KalendarzPage({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  const params = await searchParams;
  const dzis = new Date();
  let poniedzialek = getMonday(dzis);
  if (params.w) {
    const parsed = new Date(params.w + 'T00:00:00');
    if (!isNaN(parsed.getTime())) poniedzialek = getMonday(parsed);
  }

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const activeDruzyna = await getActiveDruzyna();

  const od = '2025-01-01'; 
  const do_ = '2027-12-31';

  const { data, error } = await supabase.rpc('get_treningi_z_frekwencja', {
    p_druzyna_id: druzynaId,
    p_od: od,
    p_do: do_,
  });

  const treningi = data ?? [];

  return (
    <div className="w-full max-w-[1400px] mx-auto overflow-hidden">
      <header className="mb-6 flex items-center gap-3 animate-fadeIn">
        <PageHeaderLogo icon={CalendarIcon} logoUrl={activeDruzyna?.logo_url ?? null} />
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold leading-tight text-white drop-shadow-lg">Kalendarz</h1>
          <p className="text-xs text-white/70 font-medium mt-0.5 drop-shadow">Twój harmonogram treningów i meczów</p>
        </div>
        <TopBar />
      </header>

      {/* NOWY DEBUG: Pokazuje ID drużyny, błąd i liczbę wydarzeń */}
      <div className="mb-4 text-xs font-mono bg-slate-800/80 p-3 rounded-xl border border-slate-700">
        <p className="text-green-400">[DEBUG] ID Drużyny (Cookie): <span className="text-white font-bold">{druzynaId || 'BRAK'}</span></p>
        <p className="text-yellow-400 mt-1">[DEBUG] Błąd z Supabase: <span className="text-white font-bold">{error ? JSON.stringify(error) : 'Brak błędów'}</span></p>
        <p className="text-green-400 mt-1">[DEBUG] Liczba wydarzeń: <span className="text-white font-bold">{treningi.length}</span></p>
      </div>

      <KalendarzClient initialTreningi={treningi} />
    </div>
  );
}