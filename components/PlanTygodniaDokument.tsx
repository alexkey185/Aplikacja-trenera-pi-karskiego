import { LogoDruzyny } from '@/components/LogoDruzyny';
import { formatDzienMiesiacPL } from '@/lib/dates';
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';
import {
  KOD_QR_PLANU,
  LINK_PLANU_RODZICA,
  legendaPlanu,
  stylTypuPlanu,
  tytulWydarzeniaPlanu,
  type PlanTygodnia,
  type PlanWydarzenie,
} from '@/lib/plan-tygodnia';

/**
 * Arkusz A4 planu tygodnia — JEDEN szablon dla trenera (`/kalendarz/eksport`)
 * i rodzica (`/rodzic/kalendarz/eksport`).
 *
 * Rola zmienia dokładnie jedną rzecz: kolumnę `Notatki trenera` (puste linie
 * do wpisania długopisem) — jest tylko w trybie trenera, rodzic jej nie widzi.
 * Wszystko inne (nagłówek z herbem, legenda kolorów, karty dni, stopka z kodem
 * QR) jest wspólne, więc arkusze obu ról nie mogą się rozjechać.
 *
 * Kolory wyłącznie z tokenów motywu. W druku `print:` zdejmuje kolorowe plamy
 * (plakietki i kropki schodzą do czerni/szarości), a `.druk-arkusz`
 * w `app/globals.css` podmienia tokeny na jasną paletę — arkusz jest czytelny
 * niezależnie od wybranego motywu aplikacji.
 *
 * Brak danych NIE zostawia placeholderów w rodzaju `[GODZINA]`, `[RYWAL]`,
 * `[ADRES]` — brakujące pole po prostu znika z wiersza.
 */
export function PlanTygodniaDokument({
  plan,
  tryb,
}: {
  plan: PlanTygodnia;
  /** `trener` dodaje kolumnę `Notatki trenera`; `rodzic` jej nie widzi. */
  tryb: 'trener' | 'rodzic';
}) {
  const legenda = legendaPlanu(plan.wydarzenia);
  // Nazwę drużyny podpisujemy tylko wtedy, gdy tydzień obejmuje więcej niż
  // jedną drużynę — przy jednej byłaby to informacja nic nie wnosząca.
  const pokazDruzyna = new Set(plan.wydarzenia.map((wydarzenie) => wydarzenie.druzynaId)).size > 1;
  const poDniach = new Map<string, PlanWydarzenie[]>();
  for (const wydarzenie of plan.wydarzenia) {
    const lista = poDniach.get(wydarzenie.data);
    if (lista) lista.push(wydarzenie);
    else poDniach.set(wydarzenie.data, [wydarzenie]);
  }

  return (
    <article
      data-testid="plan-tygodnia-arkusz"
      data-tryb={tryb}
      className="druk-arkusz mx-auto w-full max-w-[210mm] rounded-2xl border border-line bg-surface-1 p-4 text-fg print:rounded-none print:border-0 print:p-0"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line pb-2.5">
        <div className="flex min-w-0 items-center gap-3">
          {/* Herb klubu tylko wtedy, gdy klub go ma — brak herbu nie jest
              zastępowany tarczą `T.` ani kwadratową ikoną `t.` (to znak
              aplikacji, nie klubowy). */}
          {plan.herbUrl && (
            <LogoDruzyny
              logoUrl={plan.herbUrl}
              nazwa={plan.opisZakresu}
              alt=""
              szerokosc={54}
              className="h-[54px] w-[54px] rounded-xl"
            />
          )}
          <div className="min-w-0">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-fg-muted">
              Plan tygodnia
            </p>
            <h1 className="text-[19px] font-black leading-tight tracking-tight text-fg">
              {plan.etykieta}
            </h1>
            {plan.opisZakresu && (
              <p className="mt-0.5 truncate text-[10px] font-semibold text-fg-muted">
                {plan.opisZakresu}
              </p>
            )}
          </div>
        </div>

        {/* Sam napis `talent.` — bez czarnego kwadratu `T.` i bez herbu. */}
        <p className="shrink-0 text-right text-[19px] font-extrabold leading-none tracking-tight text-fg">
          talent<span className="text-ok print:text-fg">.</span>
        </p>
      </header>

      {legenda.length > 0 && (
        <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-semibold text-fg-muted">
          {legenda.map((pozycja) => (
            <li key={pozycja.typ} className="inline-flex items-center gap-1">
              <span
                aria-hidden
                className={`inline-block h-2 w-2 rounded-full ${pozycja.kropka} print:bg-fg-muted`}
              />
              {pozycja.etykieta}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 space-y-2">
        {plan.dni.map((dzien) => {
          const wydarzenia = poDniach.get(dzien) ?? [];
          return (
            <section
              key={dzien}
              className="break-inside-avoid rounded-lg border border-line bg-surface-2/40 px-2.5 py-2 print:bg-transparent"
            >
              <h2 className="mb-1 text-[10px] font-bold uppercase tracking-wide text-fg">
                {formatDzienMiesiacPL(dzien)}
              </h2>

              {wydarzenia.length === 0 ? (
                <p className="text-[10px] text-fg-faint">Wolne — brak zaplanowanych zajęć.</p>
              ) : (
                <ul>
                  {wydarzenia.map((wydarzenie) => (
                    <WydarzeniePlanu
                      key={wydarzenie.id}
                      wydarzenie={wydarzenie}
                      tryb={tryb}
                      pokazDruzyna={pokazDruzyna}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <footer className="mt-3 flex break-inside-avoid items-center gap-3 border-t border-line pt-2">
        {/* Prawdziwy kod QR (statyczny SVG w `public/`, bez CDN) — zawsze ten
            sam pełny adres panelu rodzica. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={KOD_QR_PLANU}
          alt={`Kod QR do planu tygodnia: ${LINK_PLANU_RODZICA}`}
          width={64}
          height={64}
          className="h-16 w-16 shrink-0"
        />
        <div className="min-w-0 text-[9.5px] leading-snug text-fg-muted">
          <p className="font-bold text-fg">Zeskanuj kod — plan zawsze pod ręką</p>
          <p className="break-all">{LINK_PLANU_RODZICA}</p>
          <p className="mt-0.5 text-fg-faint">talentapp.pl · wydruk z aplikacji Talent</p>
        </div>
      </footer>
    </article>
  );
}

/**
 * Jeden wiersz wydarzenia w karcie dnia: godzina, typ z kropką koloru, nazwa
 * („Mecz vs. Orliki 2014”) i — pod spodem — dwie kolumny do notowania:
 *
 *  - lewa: `Notatki` (bez słowa „dodatkowe”) z informacją trenera dla rodziców;
 *    w druku treść znika, gdy notatka jest pusta (`print:invisible` — miejsce
 *    zostaje, żeby prawa kolumna nie przeskakiwała na lewą stronę),
 *  - prawa: `Notatki trenera` — puste linie do wpisania ręcznie. Tylko
 *    w trybie trenera; rodzic tej kolumny nie widzi wcale.
 */
function WydarzeniePlanu({
  wydarzenie,
  tryb,
  pokazDruzyna,
}: {
  wydarzenie: PlanWydarzenie;
  tryb: 'trener' | 'rodzic';
  pokazDruzyna: boolean;
}) {
  const styl = stylTypuPlanu(wydarzenie.typ);
  const notatka = wydarzenie.notatki?.trim() ?? '';
  const miejsce = wydarzenie.miejsce?.trim() ?? '';
  const godzina = formatujPrzedzialGodzin(wydarzenie.godzina, wydarzenie.czasTrwaniaMin);
  const meta = [miejsce, pokazDruzyna ? wydarzenie.druzynaNazwa : ''].filter(Boolean).join(' · ');

  return (
    <li className="break-inside-avoid border-t border-line-soft py-1.5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="shrink-0 whitespace-nowrap text-[11px] font-bold tabular-nums text-fg">
          {godzina}
        </span>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${styl.badge} print:border-line-strong print:bg-transparent print:text-fg`}
        >
          <span
            aria-hidden
            className={`inline-block h-1.5 w-1.5 rounded-full ${styl.kropka} print:bg-fg-muted`}
          />
          {styl.etykieta}
        </span>
        <span
          className={`min-w-0 flex-1 text-[11px] font-semibold ${
            wydarzenie.odwolany ? 'text-fg-muted line-through' : 'text-fg'
          }`}
        >
          {tytulWydarzeniaPlanu(wydarzenie)}
        </span>
        {wydarzenie.odwolany && (
          <span className="shrink-0 rounded-full border border-danger-pill-line bg-danger-pill-bg px-1.5 py-0.5 text-[8.5px] font-bold text-danger-strong print:border-line-strong print:bg-transparent print:text-fg">
            ODWOŁANE
          </span>
        )}
      </div>

      {(meta || (wydarzenie.odwolany && wydarzenie.powodOdwolania?.trim())) && (
        <p className="mt-0.5 text-[9.5px] text-fg-muted">
          {[meta, wydarzenie.odwolany ? wydarzenie.powodOdwolania?.trim() : '']
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}

      <div
        className={`mt-1 grid gap-x-3 gap-y-1 ${
          tryb === 'trener' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <div className={notatka ? '' : 'print:invisible'}>
          <p className="text-[8.5px] font-bold uppercase tracking-wider text-fg-muted">Notatki</p>
          {notatka ? (
            <p className="whitespace-pre-line break-words text-[9.5px] leading-snug text-fg-soft">
              {notatka}
            </p>
          ) : (
            <p className="text-[9.5px] text-fg-faint">Brak notatek</p>
          )}
        </div>

        {tryb === 'trener' && (
          <div>
            <p className="text-[8.5px] font-bold uppercase tracking-wider text-fg-muted">
              Notatki trenera
            </p>
            <div aria-hidden className="mt-1 space-y-2.5">
              <div className="h-px bg-line" />
              <div className="h-px bg-line" />
              <div className="h-px bg-line" />
            </div>
          </div>
        )}
      </div>
    </li>
  );
}
