import Link from 'next/link';
import { ArrowRight, UserPlus } from 'lucide-react';
import type { NiedokonczoneZaproszenie } from './niedokonczone-zaproszenie';

/**
 * Banner dla rodzica, który założył konto, ale nie dokończył łączenia z kartą
 * zawodnika (zamknięta karta, brak zasięgu, przerwany mail). Bez tego jedyne,
 * co widział, to „poproś trenera o nowy link” — mimo że stary link działa.
 */
export function DokonczZaproszenie({
  zaproszenie,
}: {
  zaproszenie: NiedokonczoneZaproszenie;
}) {
  return (
    <section className="relative mb-4 overflow-hidden rounded-3xl border border-green-400/40 bg-green-500/10 p-5 shadow-2xl shadow-black/40 animate-fadeIn">
      <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-green-500/20 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-green-400/40 bg-green-500/20">
          <UserPlus className="h-5 w-5 text-ok" strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-fg">Masz niedokończone zaproszenie</h2>
          <p className="mt-1 text-xs leading-relaxed text-fg-soft">
            Zaproszenie do drużyny{' '}
            <strong className="text-fg">{zaproszenie.druzynaNazwa}</strong>
            {zaproszenie.zawodnikImie && (
              <>
                {' '}dla zawodnika{' '}
                <strong className="text-fg">{zaproszenie.zawodnikImie}</strong>
              </>
            )}{' '}
            jest nadal aktywne. Dokończ je, aby zobaczyć kartę dziecka, treningi
            i frekwencję.
          </p>
          <Link
            href={`/zaproszenia/${zaproszenie.token}`}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-fg transition-colors hover:bg-green-400"
          >
            Dokończ łączenie
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}