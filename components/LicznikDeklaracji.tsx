import { UserCheck, UserX } from 'lucide-react';
import { etykietaLicznika, type PodsumowanieDeklaracji } from '@/lib/deklaracje';

/**
 * Podgląd deklaracji rodziców przy wydarzeniu: „3 obecnych · 1 nieobecny”.
 *
 * Brak deklaracji też jest informacją („nikt jeszcze nie odpowiedział”),
 * dlatego komponent nie znika przy zerze.
 *
 * W „Nadchodzące” liczniki rodziców rysuje `dashboard/PigulkaDeklaracji`
 * (trzy kolorowe stany: obecny / nieobecny / bez odpowiedzi) — tam obok stoi
 * jeszcze pigułka z listy obecności i dwa różne liczniki nieobecnych trzeba
 * było rozróżnić kolorem i podpisem. Ten wariant tekstowy zostaje dla kart
 * „Dzisiaj”, gdzie miejsca jest mniej i nie ma drugiego licznika.
 */
export function LicznikDeklaracji({
  podsumowanie,
  rozmiar = 'sm',
}: {
  podsumowanie?: PodsumowanieDeklaracji;
  rozmiar?: 'sm' | 'xs';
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
