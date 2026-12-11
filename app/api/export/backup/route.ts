import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return new NextResponse('Brak autoryzacji', { status: 401 });
  }

  // Endpoint zwraca CAŁĄ bazę użytkownika (drużyny → zawodnicy → treningi →
  // obecności) w jednym żądaniu, więc pętla po tym adresie to najprostszy
  // sposób na obciążenie bazy i egress. Limit 5/h nie przeszkadza w normalnym
  // użyciu — archiwizację robi się raz na jakiś czas, nie serią kliknięć.
  try {
    await enforceRateLimit(`user:${user.id}`, 'exportBackup', 5, 3600);
  } catch (blad) {
    return new NextResponse(
      blad instanceof Error ? blad.message : 'Za dużo eksportów. Spróbuj ponownie później.',
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // Pobieramy wszystko, co należy do użytkownika (dzięki RLS i relacjom)
  const { data: druzyny } = await supabase
    .from('druzyny')
    .select(`
      *,
      zawodnicy (*),
      treningi (
        *,
        obecnosc (*)
      )
    `)
    .eq('user_id', user.id);

  const backupData = {
    meta: {
      exportDate: new Date().toISOString(),
      userEmail: user.email,
      appVersion: '1.0'
    },
    druzyny: druzyny || []
  };

  const jsonString = JSON.stringify(backupData, null, 2);

  return new NextResponse(jsonString, {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="talent-backup-${new Date().toISOString().split('T')[0]}.json"`,
      // Kopia zawiera dane osobowe całej drużyny — nie ma prawa osiąść
      // w cache przeglądarki, pośrednika ani CDN Vercela.
      'Cache-Control': 'no-store',
    }
  });
}