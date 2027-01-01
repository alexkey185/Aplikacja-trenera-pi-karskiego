import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

import { DrukujPlanPrzycisk } from '@/components/DrukujPlanPrzycisk';
import { PlanTygodniaDokument } from '@/components/PlanTygodniaDokument';
import { UdostepnijPlanWhatsApp } from '@/components/UdostepnijPlanWhatsApp';
import { getAuthUserId } from '@/lib/auth';
import { linkPlanuTygodnia, tekstPlanuWhatsApp } from '@/lib/plan-tygodnia';
import { pobierzPlanTygodniaTrenera } from '@/lib/plan-tygodnia-serwer';

export const dynamic = 'force-dynamic';

const BAZA = '/kalendarz/eksport';

/**
 * Eksport planu tygodnia dla trenera — podgląd A4, wydruk / PDF i publikacja
 * na WhatsAppie. Poza layoutem `(app)` (bez sidebara i dolnej nawigacji),
 * tak samo jak `/statystyki/druk` i `/klub/raport-druk`.
 *
 * Arkusz i treść wiadomości powstają z tych samych danych
 * (`pobierzPlanTygodniaTrenera`), a rysuje je wspólny szablon
 * `PlanTygodniaDokument` — ten sam, którego używa rodzic.
 *
 * Dostęp: kadra (`admin` / `trener`) co najmniej jednej drużyny. Filtr
 * `?druzyna=` jest sprawdzany w serwerze danych — obcy identyfikator w URL
 * spada do „Wszystkie”, a nie do cudzej drużyny.
 */
export default async function KalendarzEksportPage({
  searchParams,
}: {
  searchParams: Promise<{ tydzien?: string; druzyna?: string }>;
}) {
  const params = await searchParams;
  const userId = await getAuthUserId();
  if (!userId) redirect('/auth/login');

  const plan = await pobierzPlanTygodniaTrenera({
    tydzien: params.tydzien,
    druzyna: params.druzyna,
  });
  if (!plan) redirect('/dashboard');

  const link = (tydzien: string, druzyna: string | null) =>
    linkPlanuTygodnia({ baza: BAZA, tydzien, druzyna });
  const tekst = tekstPlanuWhatsApp(plan);
  const wieleDruzyn = plan.druzyny.length > 1;

  return (
    <div className="min-h-dvh overflow-x-clip bg-surface-0 px-4 py-5 text-fg print:p-0">
      <div className="druk-ukryj mx-auto mb-3 flex w-full max-w-[210mm] flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kalendarz"
            className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2 sm:px-4"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
            Kalendarz
          </Link>

          <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-overlay-1 p-1">
            <Link
              href={link(plan.poprzedni, plan.wybranaDruzynaId)}
              aria-label="Poprzedni tydzień"
              className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Link>
            <span className="min-w-0 truncate px-1 text-sm font-semibold text-fg">
              {plan.etykieta}
            </span>
            <Link
              href={link(plan.nastepny, plan.wybranaDruzynaId)}
              aria-label="Następny tydzień"
              className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <DrukujPlanPrzycisk />
          <UdostepnijPlanWhatsApp tytul={`Plan tygodnia ${plan.etykieta}`} tekst={tekst} />
        </div>

        {wieleDruzyn && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
              Drużyna
            </span>
            <Link
              href={link(plan.tydzien, null)}
              aria-pressed={plan.wybranaDruzynaId === null}
              className={`inline-flex min-h-11 touch-manipulation items-center rounded-full border px-3 text-xs font-semibold transition-colors transition-transform active:scale-[0.97] ${
                plan.wybranaDruzynaId === null
                  ? 'border-ok/50 bg-ok/10 text-ok'
                  : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
              }`}
            >
              Wszystkie
            </Link>
            {plan.druzyny.map((druzyna) => {
              const aktywna = plan.wybranaDruzynaId === druzyna.id;
              return (
                <Link
                  key={druzyna.id}
                  href={link(plan.tydzien, druzyna.id)}
                  aria-pressed={aktywna}
                  className={`inline-flex min-h-11 touch-manipulation items-center rounded-full border px-3 text-xs font-semibold transition-colors transition-transform active:scale-[0.97] ${
                    aktywna
                      ? 'border-ok/50 bg-ok/10 text-ok'
                      : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2'
                  }`}
                >
                  {druzyna.nazwa}
                </Link>
              );
            })}
          </div>
        )}

        <p className="hidden text-xs text-fg-muted md:block">
          W oknie druku: A4, orientacja pionowa, marginesy domyślne. Przycisk
          „Drukuj / Zapisz PDF” otwiera systemowe okno — tam wybierasz „Zapisz jako PDF”.
        </p>
      </div>

      <PlanTygodniaDokument plan={plan} tryb="trener" />
    </div>
  );
}
