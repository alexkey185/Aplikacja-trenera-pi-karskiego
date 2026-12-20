'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import { FILTRY_AUDYTU, type FiltrAudytu, type ZdarzenieDziennika } from '@/lib/klub';

const KROPKA: Record<string, string> = {
  kadra: 'bg-info',
  kalendarz: 'bg-ok-solid',
  sztab: 'bg-fun',
  inne: 'bg-fg-faint',
};

/**
 * Zakładka „Dziennik zmian” — lista zdarzeń z `audit_log` (czytana przez RPC
 * `get_club_audit_log`, tylko dla zarządzanych drużyn). Filtry działają po
 * stronie klienta na już pobranej liście, więc przełączanie jest natychmiastowe
 * i nie dobija bazy kolejnymi zapytaniami.
 */
export function DziennikZmian({
  zdarzenia,
  poczatkowyFiltr = 'wszystkie',
}: {
  zdarzenia: ZdarzenieDziennika[];
  poczatkowyFiltr?: FiltrAudytu;
}) {
  const [filtr, setFiltr] = useState<FiltrAudytu>(poczatkowyFiltr);
  const widoczne =
    filtr === 'wszystkie' ? zdarzenia : zdarzenia.filter((z) => z.kategoria === filtr);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTRY_AUDYTU.map((opcja) => {
          const aktywny = opcja.id === filtr;
          return (
            <button
              key={opcja.id}
              type="button"
              onClick={() => setFiltr(opcja.id)}
              aria-pressed={aktywny}
              className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors ${
                aktywny
                  ? 'border-ok/40 bg-ok/15 text-ok'
                  : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
              }`}
            >
              {opcja.label}
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-fg-muted" aria-hidden />
          <h2 className="text-sm font-bold text-fg">Ostatnie zdarzenia</h2>
          <span className="ml-auto rounded-full border border-line bg-overlay-1 px-2 py-0.5 text-xs font-semibold tabular-nums text-fg-muted">
            {widoczne.length}
          </span>
        </div>

        {zdarzenia.length === 0 ? (
          <p className="text-sm text-fg-muted">
            Brak zdarzeń w dzienniku zmian. Gdy w klubie zostaną wykonane operacje
            (usunięcie zawodnika, przeniesienie treningu, zmiana sztabu, przekazanie
            własności), pojawią się tutaj.
          </p>
        ) : widoczne.length === 0 ? (
          <p className="text-sm text-fg-muted">Brak zdarzeń w tej kategorii.</p>
        ) : (
          <ul className="divide-y divide-line">
            {widoczne.map((zdarzenie) => (
              <li key={zdarzenie.id} className="flex items-start gap-3 py-2.5">
                <span
                  aria-hidden
                  className={`mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full ${KROPKA[zdarzenie.kategoria] ?? KROPKA.inne}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-fg">{zdarzenie.etykieta}</p>
                  {zdarzenie.opis && (
                    <p className="mt-0.5 break-words text-xs text-fg-muted">{zdarzenie.opis}</p>
                  )}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-fg-faint">
                    <span className="tabular-nums">{zdarzenie.data}</span>
                    {zdarzenie.druzynaNazwa && <span>· {zdarzenie.druzynaNazwa}</span>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
