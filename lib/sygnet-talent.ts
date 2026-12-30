/**
 * Sygnet marki Talent — `t.` (wariant C: sama litera `t` i kropka).
 *
 * To TEN SAM wektor co ikony PWA (`public/icons/icon.svg`, `icon-192.png`,
 * `icon-maskable-*`, `apple-icon.png`, `favicon.ico`): generator
 * `scripts/generate-icons.mjs` wycina pierwszy glif z krzywych wordmarka
 * `talent.` (`components/WordmarkTalent.tsx`) i zapisuje go tutaj w kwadracie
 * projektowym 200×200. Dzięki temu splash `/start` (komponent `SygnetTalent`)
 * i ikona na ekranie głównym telefonu nie mogą się rozjechać.
 *
 * Nie edytuj bloku SCIEZKA-SYGNETU ręcznie — nadpisz go generatorem:
 *   node scripts/generate-icons.mjs
 */
/* >>> SYGNET-TALENT — generowane przez scripts/generate-icons.mjs */
export const SCIEZKA_SYGNETU = 'M106.28 61.61L106.28 87.44L41.16 87.44L41.16 61.61ZM53.72 38L89.27 38L89.27 128.68Q89.27 131.8 90.87 133.41Q92.47 134.92 96.04 134.92Q97.64 134.92 100.67 134.47Q103.7 134.12 104.68 133.76L108.95 159.15Q102.81 160.84 97.46 161.38Q92.03 162 87.22 162Q70.65 162 62.19 154.34Q53.72 146.77 53.72 131.98Z';
/** Kropka sygnetu `t.` — ten sam wektor co w ikonach PWA. */
export const KROPKA_SYGNETU = { cx: 138.35, cy: 140, r: 20.49 };
/** Kwadrat projektowy ikony (200 jednostek) — ten sam co w `public/icons/icon.svg`. */
export const VIEWBOX_SYGNETU = '0 0 200 200';
/* <<< SYGNET-TALENT */
