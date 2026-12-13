import type { LucideIcon } from 'lucide-react';
import Image from 'next/image';

export function PageHeaderLogo({
  icon: Icon,
  logoUrl,
  color = 'green',
  size = 'default',
}: {
  icon: LucideIcon;
  logoUrl: string | null;
  color?: 'green' | 'blue' | 'purple' | 'orange' | 'red';
  size?: 'default' | 'large';
}) {
  const gradientMap = { green: 'from-green-400 via-green-500 to-green-700', blue: 'from-blue-400 via-blue-500 to-blue-700', purple: 'from-purple-400 via-purple-500 to-purple-700', orange: 'from-orange-400 via-orange-500 to-orange-700', red: 'from-red-400 via-red-500 to-red-700' };
  const gradient = gradientMap[color];
  const isLarge = size === 'large';

  return (
    <div className="relative group cursor-pointer flex-shrink-0">
      <div className={`absolute inset-0 ${isLarge ? 'rounded-2xl' : 'rounded-xl'} blur-md opacity-40 group-hover:opacity-80 transition-all duration-500 ${logoUrl ? 'bg-white/40 group-hover:bg-white/60' : `bg-gradient-to-br ${gradient}`}`} />
      <div className={`relative ${isLarge ? 'h-[56px] w-[56px] rounded-2xl lg:h-16 lg:w-16' : 'h-[40px] w-[40px] rounded-xl lg:h-12 lg:w-12'} flex items-center justify-center overflow-hidden transition-all duration-300 shadow-lg group-hover:shadow-xl group-hover:-translate-y-0.5 ${logoUrl ? 'bg-white ring-1 ring-black/10 p-1.5' : `bg-gradient-to-br ${gradient}`}`}>
        {logoUrl ? (
          <Image src={logoUrl} alt="Logo klubu" width={isLarge ? 64 : 48} height={isLarge ? 64 : 48} className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-110" />
        ) : (
          <Icon className={isLarge ? 'h-7 w-7 text-fg drop-shadow-md lg:h-8 lg:w-8' : 'h-5 w-5 text-fg drop-shadow-md lg:h-6 lg:w-6'} strokeWidth={2.5} />
        )}
      </div>
    </div>
  );
}