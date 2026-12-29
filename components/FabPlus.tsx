import { Plus } from 'lucide-react';

/**
 * Wspólny wygląd pływającego przycisku dodawania (FAB) — jedno wypukłe szkło
 * 3D („liquid glass”) dla wszystkich ekranów, żeby każdy „+” wyglądał
 * identycznie. Cała materia szkła — tło, obwódka, refleksy, kopuła, połysk,
 * głębia, cień i stan wciśnięcia — żyje w `app/globals.css` w klasach
 * `.fab-liquid-glass` i `.fab-liquid-glass-wrap`, więc w komponentach nie ma
 * ani jednego literalnego koloru.
 *
 * Tutaj zostaje tylko rozmiar, pozycja i dostępność. Ikona jest w pełni
 * kryjąca (`text-ok`, bez przygaszania) i leży nad refleksami (`z-10`).
 */
export const KLASA_FAB_SZKLO =
  'group fixed z-40 h-14 w-14 rounded-full fab-liquid-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ok';

/**
 * Pozycja na telefonie: 10 px nad kapsułą nawigacji (`4.5rem` = 72 px od
 * dolnej krawędzi przy Androidzie). Kapsuła stoi na `--nav-bottom`
 * (`max(0px, var(--safe-bottom) - 0.75rem)`), więc FAB unosi się razem z nią
 * (`+ var(--safe-bottom)`) i na iPhonie nie nachodzi na pasek.
 */
export const POZYCJA_FAB_MOBILNA = 'bottom-[calc(4.5rem_+_var(--safe-bottom))] right-5';

/** Pozycja na desktopie — ten sam róg co dotychczas. */
export const POZYCJA_FAB_DESKTOP = 'md:bottom-8 md:right-8';

/**
 * Zielony „+” w środku szklanego kółka — zawsze ta sama grubość i rozmiar.
 * `<span>` z `.fab-liquid-glass-wrap` trzyma kopułę i połysk pod spodem,
 * a ikona z `relative z-10 text-ok` pozostaje w 100% kryjąca.
 */
export function IkonaPlusFab() {
  return (
    <span className="fab-liquid-glass-wrap">
      <Plus
        className="relative z-10 h-6 w-6 text-ok"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    </span>
  );
}
