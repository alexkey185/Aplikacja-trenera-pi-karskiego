import Image from 'next/image';

/**
 * Herb drużyny (`druzyny.logo_url`) albo domyślny znak zastępczy `T.`.
 *
 * Komponent celowo nie dodaje ramki, tła, obwódki ani paddingu: grafika ma
 * wypełniać 100% zaokrąglonego kontenera od krawędzi do krawędzi (`object-cover`
 * + `overflow-hidden`). Dzięki temu na jasnym i ciemnym motywie wokół logo nie
 * powstaje żadna biała ani szara obwódka.
 */
export function LogoDruzyny({
  logoUrl,
  nazwa = null,
  alt,
  szerokosc = 64,
  className = 'h-10 w-10 rounded-2xl',
}: {
  logoUrl?: string | null;
  nazwa?: string | null;
  /** Pusty napis dla logo dekoracyjnego (obok już widocznej nazwy drużyny). */
  alt?: string;
  szerokosc?: number;
  /** Same wymiary i zaokrąglenie kontenera, np. `h-11 w-11 rounded-2xl`. */
  className?: string;
}) {
  const opis = alt ?? (nazwa ? `Herb klubu ${nazwa}` : '');
  const czyZdalny = Boolean(logoUrl && /^https?:\/\//.test(logoUrl));

  return (
    <div className={`shrink-0 overflow-hidden ${className}`}>
      {logoUrl ? (
        czyZdalny ? (
          <Image
            src={logoUrl}
            alt={opis}
            width={szerokosc}
            height={szerokosc}
            className="block h-full w-full object-cover"
          />
        ) : (
          // Podgląd z uploadu (`blob:`) albo lokalny plik — zwykły <img>.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={opis}
            width={szerokosc}
            height={szerokosc}
            className="block h-full w-full object-cover"
          />
        )
      ) : (
        // Ikona PWA (sygnet `t.` marki Talent) to pełny ciemny kafel marki od
        // krawędzi do krawędzi — jako zwykły <img> nie przechodzi przez
        // optymalizator SVG Nexta i nie wymaga `dangerouslyAllowSVG`.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/icons/icon.svg"
          alt={opis}
          width={szerokosc}
          height={szerokosc}
          className="block h-full w-full object-cover"
        />
      )}
    </div>
  );
}