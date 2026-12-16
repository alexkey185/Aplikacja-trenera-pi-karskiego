import type { LucideIcon } from 'lucide-react';
import { LogoDruzyny } from '@/components/LogoDruzyny';

type PageHeaderLogoProps = {
  icon: LucideIcon;
  logoUrl: string | null;
  color?: 'green' | 'blue' | 'purple' | 'orange' | 'red';
  size?: 'default' | 'large';
};

/**
 * Logo w nagłówku podstrony: herb drużyny albo tarcza `T.` — zawsze
 * full-bleed w czystym, zaokrąglonym kontenerze. Wcześniej herb leżał na
 * białej ramce z `ring-*` i `p-1.5` oraz `object-contain`, co w jasnym motywie
 * rysowało wyraźny kontur wokół kafelka. `icon` i `color` zostają w API dla
 * zgodności wywołań `PageHeader`, ale znakiem zastępczym jest marka `T.`.
 */
export function PageHeaderLogo({ logoUrl, size = 'default' }: PageHeaderLogoProps) {
  const isLarge = size === 'large';

  return (
    <LogoDruzyny
      logoUrl={logoUrl}
      alt="Logo klubu"
      szerokosc={isLarge ? 64 : 48}
      className={
        isLarge
          ? 'h-[56px] w-[56px] rounded-2xl lg:h-16 lg:w-16'
          : 'h-[40px] w-[40px] rounded-xl lg:h-12 lg:w-12'
      }
    />
  );
}