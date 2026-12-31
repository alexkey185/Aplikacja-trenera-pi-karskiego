import { LogoDruzyny } from '@/components/LogoDruzyny';

/** Monogram herbu zastępczego: pierwsze litery do dwóch słów nazwy („KS Wielopole” → „KW”). */
export function monogramHerbu(nazwa: string): string {
  const slowa = nazwa
    .split(/\s+/)
    .map((slowo) => slowo.trim())
    .filter(Boolean);
  if (slowa.length === 0) return 'T';
  return slowa
    .slice(0, 2)
    .map((slowo) => slowo.charAt(0).toUpperCase())
    .join('');
}

/**
 * Herb w nagłówku raportu PDF: wgrane `druzyny.logo_url` albo czysta zastępcza
 * tarcza z monogramem (bez ciemnej kwadratowej ikony `t.` — ta jest tylko
 * fallbackiem aplikacji, nie herbem klubu).
 */
export function TarczaHerbu({
  logoUrl,
  nazwa,
}: {
  logoUrl: string | null;
  nazwa: string;
}) {
  if (logoUrl) {
    return (
      <LogoDruzyny
        logoUrl={logoUrl}
        alt={`Herb ${nazwa}`}
        szerokosc={64}
        className="h-16 w-16 rounded-2xl"
      />
    );
  }

  return (
    <svg
      viewBox="0 0 64 72"
      role="img"
      aria-label={`Herb ${nazwa}`}
      className="h-16 w-14 flex-shrink-0"
    >
      <path
        d="M32 4 L58 12 V38 C58 52 46 63 32 68 C18 63 6 52 6 38 V12 Z"
        fill="var(--color-surface-2)"
        stroke="var(--color-line-strong)"
        strokeWidth="2"
      />
      <text
        x="32"
        y="43"
        textAnchor="middle"
        fontSize="20"
        fontWeight="800"
        fill="var(--color-fg)"
      >
        {monogramHerbu(nazwa)}
      </text>
    </svg>
  );
}
