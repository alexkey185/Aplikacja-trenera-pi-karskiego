import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId, getDruzyny } from '@/lib/druzyny';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { PlakietkaDruzyny } from '@/components/PlakietkaDruzyny';
import { Trophy } from 'lucide-react';
import { SezonClient, type MeczSezon } from './SezonClient';

export default async function SezonPage() {
  const supabase = await createClient();
  const [druzynaId, druzyny] = await Promise.all([
    getActiveDruzynaId(),
    getDruzyny(),
  ]);
  
  if (!druzynaId) redirect('/druzyny/nowa');
  const activeDruzyna = druzyny.find((druzyna) => druzyna.id === druzynaId);

  // Pobieramy TYLKO mecze i sparingi, posortowane od najnowszych
  const { data: mecze } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, przeciwnik, is_home, wynik_gospodarzy, wynik_gosci')
    .eq('druzyna_id', druzynaId)
    .in('typ', ['mecz', 'sparing'])
    .order('data', { ascending: false })
    .order('godzina', { ascending: false });

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-6">
        <PageHeader
          title="Sezon"
          icon={Trophy}
          logoUrl={activeDruzyna?.logo_url ?? null}
          color="purple"
          actions={<TopBar druzyny={druzyny} activeId={druzynaId} />}
        />
        <div className="mt-2">
          <PlakietkaDruzyny nazwa={activeDruzyna?.nazwa ?? null} />
        </div>
      </header>

      <div className="max-w-4xl">
        <SezonClient
          mecze={(mecze ?? []) as MeczSezon[]}
          nazwaDruzyny={activeDruzyna?.nazwa ?? null}
          kolorDruzyny={activeDruzyna?.kolor ?? null}
        />
      </div>
    </div>
  );
}