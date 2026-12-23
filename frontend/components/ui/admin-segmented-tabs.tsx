'use client';

import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AdminSegmentedTabOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: LucideIcon;
}

interface AdminSegmentedTabsProps<T extends string = string> {
  options: Array<AdminSegmentedTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  variant?: 'pill' | 'bar';
  className?: string;
}

export function AdminSegmentedTabs<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'pill',
  className,
}: AdminSegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900',
        variant === 'pill' ? 'rounded-full' : 'rounded-2xl bg-white dark:bg-slate-900',
        className,
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98]',
              variant === 'pill' ? 'rounded-full' : 'rounded-xl',
              isActive
                ? variant === 'pill'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white'
                  : 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums',
                  isActive
                    ? variant === 'pill'
                      ? 'bg-slate-100 text-slate-700 dark:bg-blue-700 dark:text-blue-50'
                      : 'bg-blue-500 text-white'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                )}
              >
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
