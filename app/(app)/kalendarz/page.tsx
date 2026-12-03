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

  // Pobieramy szeroki zakres, żeby nic nie umknęło
  const od = '2025-01-01'; 
  const do_ = '2027-12-31';

  const { data, error } = await supabase.rpc('get_treningi_z_frekwencja', {
    p_druzyna_id: druzynaId,
    p_od: od,
    p_do: do_,
  });

  if (error) {
    console.error("Błąd pobierania treningów:", error);
  }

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

      {/* DEBUG: Pokazujemy liczbę wydarzeń tuż nad kalendarzem - jeśli to działa, usuniemy to */}
      <div className="mb-2 text-xs text-green-500 font-mono">
        [DEBUG] Pobrano z bazy: {treningi.length} wydarzeń.
      </div>

      <KalendarzClient initialTreningi={treningi} />
    </div>
  );
}