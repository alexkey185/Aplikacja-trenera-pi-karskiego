import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import { PageHeaderLogo } from '@/components/PageHeaderLogo';

type PageHeaderProps = {
  title: string;
  icon: LucideIcon;
  logoUrl: string | null;
  color?: 'green' | 'blue' | 'purple' | 'orange' | 'red';
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  icon,
  logoUrl,
  color,
  actions,
  className = '',
}: PageHeaderProps) {
  return (
    <div className={`flex w-full min-w-0 items-center gap-[12px] animate-fadeIn ${className}`}>
      <PageHeaderLogo icon={icon} logoUrl={logoUrl} color={color} size="large" />
      <h1 className="hidden min-w-0 flex-1 truncate text-xl font-bold leading-tight text-fg drop-shadow-lg md:block md:text-2xl">
        {title}
      </h1>
      {actions && (
        <div className="ml-auto flex min-w-0 max-w-full flex-shrink-0 items-center gap-[12px] md:ml-0">
          {actions}
        </div>
      )}
    </div>
  );
}
