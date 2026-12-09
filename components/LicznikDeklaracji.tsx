import { UserCheck, UserX } from 'lucide-react';
import { etykietaLicznika, type PodsumowanieDeklaracji } from '@/lib/deklaracje';

/**
 * Podgląd deklaracji rodziców przy wydarzeniu: „3 obecnych · 1 nieobecny”.
 *
 * Brak deklaracji też jest informacją („nikt jeszcze nie odpowiedział”),
 * dlatego komponent nie znika przy zerze.
 *
 * `zEtykieta` dodaje przed liczbami słowo „Deklaracje:”. Bez niego wiersz
 * „Nadchodzące” pokazywał dwa liczniki obok siebie — słowny od rodziców
 * („1 nieobecny”) i pigułkę z listy obecności („✕ 2”) — i wyglądało to jak
 * błąd zliczania. Etykieta mówi, który licznik jest który.
 */
export function LicznikDeklaracji({
  podsumowanie,
  rozmiar = 'sm',
  zEtykieta = false,
}: {
  podsumowanie?: PodsumowanieDeklaracji;
  rozmiar?: 'sm' | 'xs';
  /** Dopisuje „Deklaracje:” przed liczbami (rozróżnienie od listy obecności). */
  zEtykieta?: boolean;
}) {
  const { obecni, nieobecni } = podsumowanie ?? { obecni: 0, nieobecni: 0 };

  if (obecni === 0 && nieobecni === 0) {
    return (
      <span className={rozmiar === 'xs' ? 'text-[10px] text-fg-faint' : 'text-[11px] text-fg-faint'}>
        Brak deklaracji rodziców
      </span>
    );
  }

  const ikona = rozmiar === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const tekst = rozmiar === 'xs' ? 'text-[10px]' : 'text-[11px]';

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {zEtykieta && (
        <span className={`font-bold uppercase tracking-wide text-fg-faint ${tekst}`}>
          Deklaracje:
        </span>
      )}
      {obecni > 0 && (
        <span className={`inline-flex items-center gap-1 font-semibold text-ok-soft ${tekst}`}>
          <UserCheck className={`${ikona} flex-shrink-0`} aria-hidden />
          {etykietaLicznika('obecny', obecni)}
        </span>
      )}
      {nieobecni > 0 && (
        <span className={`inline-flex items-center gap-1 font-semibold text-danger-soft ${tekst}`}>
          <UserX className={`${ikona} flex-shrink-0`} aria-hidden />
          {etykietaLicznika('nieobecny', nieobecni)}
        </span>
      )}
    </span>
  );
}
