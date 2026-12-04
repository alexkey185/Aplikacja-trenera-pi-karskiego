import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { addDays, toISO, getMonday } from '@/lib/dates';
import { redirect } from 'next/navigation';
import { KalendarzClient } from './KalendarzClient';
import { KalendarzMobile } from './KalendarzMobile';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { Calendar as CalendarIcon } from 'lucide-react';
import { getDevice } from '@/lib/device';

export const dynamic = 'force-dynamic';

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
  const druzyny = await getDruzyny();
  const teamIds = druzyny.map((d) => d.id);

  const od = '2025-01-01';
  const do_ = '2027-12-31';

  const { data } = await supabase.rpc('get_treningi_z_frekwencja', {
    p_druzyna_ids: teamIds,
    p_od: od,
    p_do: do_,
  });

  const treningi = data ?? [];
  const device = await getDevice();
  const currentMonday = toISO(poniedzialek);

  return (
    <div className="w-full max-w-screen-2xl overflow-hidden">
      <header className="mb-6">
        <PageHeader
          title="Kalendarz"
          icon={CalendarIcon}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={<TopBar druzyny={druzyny} activeId={druzynaId} />}
        />
      </header>

      {device === 'mobile' ? (
        <KalendarzMobile initialTreningi={treningi} currentMonday={currentMonday} />
      ) : (
        <KalendarzClient initialTreningi={treningi} />
      )}
    </div>
  );
}