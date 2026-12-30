import {
  KROPKA_SYGNETU,
  SCIEZKA_SYGNETU,
  VIEWBOX_SYGNETU,
} from '@/lib/sygnet-talent';

/**
 * Sygnet marki `t.` — sama litera `t` z kropką, bez białego kwadratu.
 *
 * Ten sam wektor co ikona aplikacji (`public/icons/icon.svg`), ale rysowany
 * wprost w HTML — splash `/start` nie czeka więc na plik z sieci i maluje
 * znak z pierwszą klatką (tak jak `WordmarkTalent`). Kafel wokół znaku robi
 * wywołujący (tło i ramka z tokenów motywu), a kolory idą z tokenów, więc
 * sygnet na splashu zostaje jasny w jasnym motywie i biały w ciemnym —
 * inaczej niż ikona systemowa, która jest zawsze ciemnym kaflem marki.
 *
 * Dekoracja (`aria-hidden`): obok stoi wordmark z własną etykietą „Talent”,
 * więc czytnik ekranu nie może przeczytać marki dwa razy.
 *
 * Krzywe są generowane — nie edytuj `lib/sygnet-talent.ts` ręcznie, nadpisz go
 * przez `node scripts/generate-icons.mjs` (patrz komentarz w tym pliku).
 */
export function SygnetTalent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox={VIEWBOX_SYGNETU}
      aria-hidden="true"
      className={`h-auto ${className}`}
    >
      <path d={SCIEZKA_SYGNETU} fill="var(--color-fg)" />
      <circle
        cx={KROPKA_SYGNETU.cx}
        cy={KROPKA_SYGNETU.cy}
        r={KROPKA_SYGNETU.r}
        fill="var(--color-ok)"
      />
    </svg>
  );
}
