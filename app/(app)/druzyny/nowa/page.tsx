import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Mail, Users } from 'lucide-react';

import { getPendingTeamInvitePath } from '@/lib/auth/safe-redirect';
import { getAuthUser } from '@/lib/auth';
import { NowaDruzynaForm } from './NowaDruzynaForm';

export const dynamic = 'force-dynamic';

export default async function NowaDruzyna() {
  const user = await getAuthUser();
  const pendingInvitePath = getPendingTeamInvitePath(user?.user_metadata);

  if (pendingInvitePath) {
    redirect(pendingInvitePath);
  }

  return (
    <div className="max-w-2xl">
      <header className="mb-8 flex items-center gap-3 animate-fadeIn">
        <Link
          href="/druzyny"
          className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-green-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 flex items-center justify-center shadow-lg">
              <Users className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">
              Nowa drużyna
            </h1>
          </div>
        </div>
      </header>

      {/* Pusty pulpit trenera to też miejsce, w którym ląduje rodzic po
          zgubionym `next` z maila potwierdzającego. Zamiast tworzyć drugą
          drużynę, powinien wrócić do linku zaproszenia w tej samej
          przeglądarce — ten boks mówi to wprost. */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-line bg-overlay-1 p-4 text-sm leading-relaxed text-fg-muted">
        <Mail className="mt-0.5 h-4 w-4 flex-shrink-0 text-info" />
        <p>
          Dostałeś link z zaproszeniem od trenera (jako rodzic lub kierownik)?
          Nie twórz nowej drużyny — kliknij ponownie link zaproszenia w tej
          samej przeglądarce.
        </p>
      </div>

      <NowaDruzynaForm />
    </div>
  );
}
