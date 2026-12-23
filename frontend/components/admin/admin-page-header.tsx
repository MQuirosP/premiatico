import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface AdminPageHeaderProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  iconClassName?: string;
  actions?: ReactNode;
}

export function AdminPageHeader({
  icon: Icon,
  title,
  subtitle,
  iconClassName = 'text-blue-600 dark:text-blue-400',
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
          <Icon className={`h-6 w-6 shrink-0 ${iconClassName}`} />
          <span>{title}</span>
        </h1>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
