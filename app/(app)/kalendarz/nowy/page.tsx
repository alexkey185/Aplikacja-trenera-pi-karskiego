import Link from 'next/link';
import { NowyTreningForm } from './NowyTreningForm';
import { ArrowLeft, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId, getDruzyny } from '@/lib/druzyny';
import { pobierzObiektyDruzyny } from '@/lib/obiekty-dane';

export default async function NowyTrening({
  searchParams,
}: {
  searchParams: Promise<{ data?: string }>;
}) {
  const params = await searchParams;
  const defaultData =
    params.data && /^\d{4}-\d{2}-\d{2}$/.test(params.data) ? params.data : undefined;

  // Podpowiedzi w polu „Miejsce” pochodzą z bazy obiektów aktywnej drużyny.
  // Link „Zarządzaj obiektami →” widzi tylko kierownik (właściciel / `admin`) —
  // prowadzi do zakładki „Obiekty” modułu Klub z ustawionym filtrem drużyny.
  const druzynaId = await getActiveDruzynaId();
  const supabase = await createClient();
  const [obiekty, druzyny] = await Promise.all([
    druzynaId ? pobierzObiektyDruzyny(supabase, druzynaId) : Promise.resolve([]),
    getDruzyny(),
  ]);
  const rola = druzyny.find((d) => d.id === druzynaId)?.rola;
  const linkObiektow =
    druzynaId && rola === 'admin' ? `/klub?tab=obiekty&druzyna=${druzynaId}` : null;

  return (
    <div className="max-w-2xl">
      <header className="mb-4 sm:mb-8 flex items-center gap-3 animate-fadeIn">
        <Link
          href="/kalendarz"
          className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-green-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 flex items-center justify-center shadow-lg">
              <Plus className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">
              Nowe wydarzenie
            </h1>
          </div>
        </div>
      </header>

      <NowyTreningForm
        defaultData={defaultData}
        obiekty={obiekty}
        linkObiektow={linkObiektow}
      />
    </div>
  );
}