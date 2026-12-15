import { Plus } from 'lucide-react';

/**
 * Wspólny wygląd pływającego przycisku dodawania (FAB) — jedna szklana tafla
 * dla wszystkich ekranów, żeby każdy „+” wyglądał identycznie.
 *
 * Tło pochodzi wyłącznie z tokenu `surface-1` z kryciem 45% i lekkim rozmyciem
 * 8 px, więc karty, nazwiska i pigułki przewijające się pod kółkiem pozostają
 * delikatnie widoczne w zarysie. Zielona obwódka i cień oddzielają kółko od
 * jasnych i ciemnych powierzchni, a ikona bierze kolor z `text-ok` bez
 * przygaszania całego przycisku.
 */
export const KLASA_FAB_SZKLO =
  'group fixed z-40 h-14 w-14 items-center justify-center rounded-full border border-ok/35 bg-surface-1/45 text-ok shadow-lg backdrop-blur-[8px] backdrop-saturate-150 transition-all duration-150 hover:border-ok/60 hover:bg-surface-1/65 active:scale-95';

/** Pozycja na telefonie: nad pływającą kapsułą nawigacji (z zapasem na safe area). */
export const POZYCJA_FAB_MOBILNA =
  'bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)] right-5';

/** Pozycja na desktopie — ten sam róg co dotychczas. */
export const POZYCJA_FAB_DESKTOP = 'md:bottom-8 md:right-8';

/** Zielony „+” w środku szklanego kółka — zawsze ta sama grubość i rozmiar. */
export function IkonaPlusFab() {
  return <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />;
}
