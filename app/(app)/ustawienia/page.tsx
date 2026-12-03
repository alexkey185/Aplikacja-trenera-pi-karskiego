import { TopBar } from '@/components/TopBar';
import { PageHeaderLogo } from '@/components/PageHeaderLogo';
import { User, ShieldAlert, Settings } from 'lucide-react';
import { getDruzyny, getActiveDruzynaIdFast } from '@/lib/druzyny';
import { createClient } from '@/lib/supabase/server';
import { DeleteAccountButton } from '@/components/DeleteAccountButton';
import { ProfilForm } from './ProfilForm';

export default async function UstawieniaPage() {
  const druzynaId = await getActiveDruzynaIdFast();
  const druzyny = await getDruzyny();
  
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Pobieramy imię i nazwisko z metadanych użytkownika
  const imie = user?.user_metadata?.imie || '';
  const nazwisko = user?.user_metadata?.nazwisko || '';

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-6 flex items-center gap-3 animate-fadeIn">
        <PageHeaderLogo icon={Settings} logoUrl={null} />
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold leading-tight text-white drop-shadow-lg">Ustawienia</h1>
          <p className="text-xs text-white/70 font-medium mt-0.5 drop-shadow">
            Zarządzaj kontem i preferencjami
          </p>
        </div>
        <TopBar druzyny={druzyny} activeId={druzynaId} />
      </header>

      <div className="space-y-6">
        {/* Karta Profilu z formularzem */}
        <div className="bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-400/20">
              <User className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Twój profil</h2>
              <p className="text-xs text-slate-400">Podstawowe informacje o koncie</p>
            </div>
          </div>
          
          {/* Tutaj wyświetlamy formularz */}
          <ProfilForm 
            initialImie={imie} 
            initialNazwisko={nazwisko} 
            email={user?.email || 'Brak danych'} 
          />
        </div>

        {/* Strefa niebezpieczna */}
        <div className="bg-red-500/[0.03] border border-red-400/20 rounded-3xl p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-400/20">
              <ShieldAlert className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-red-400">Strefa niebezpieczna</h2>
              <p className="text-xs text-slate-400">Operacje nieodwracalne</p>
            </div>
          </div>
          
          <p className="text-sm text-slate-400 mb-6 max-w-xl">
            Usunięcie konta jest nieodwracalne. Wszystkie Twoje drużyny, zawodnicy, 
            treningi i historia obecności zostaną trwale usunięte z bazy danych.
          </p>
          
          <div className="flex justify-start">
             <DeleteAccountButton />
          </div>
        </div>
      </div>
    </div>
  );
}