'use client';

import { ArrowRight, Eye } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ViewChipProps {
  label?: string;
  onClick: () => void;
  className?: string;
  title?: string;
}

export function ViewChip({ label = 'Ver', onClick, className, title }: ViewChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 hover:border-blue-300 hover:shadow-sm active:scale-95 transition whitespace-nowrap dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/70 dark:hover:border-blue-600',
        className,
      )}
    >
      <Eye className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}

const NAV_CHIP_VARIANTS = {
  blue: 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:border-blue-300 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/70 dark:hover:border-blue-600',
  emerald:
    'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-300 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/70 dark:hover:border-emerald-600',
  amber:
    'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-300 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70 dark:hover:border-amber-600',
  slate:
    'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:border-slate-600',
} as const;

interface NavChipProps {
  href: string;
  label: string;
  variant?: keyof typeof NAV_CHIP_VARIANTS;
  icon?: ReactNode;
  showArrow?: boolean;
  className?: string;
}

export function NavChip({
  href,
  label,
  variant = 'blue',
  icon,
  showArrow = true,
  className,
}: NavChipProps) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold hover:shadow-sm active:scale-95 transition whitespace-nowrap',
        NAV_CHIP_VARIANTS[variant],
        className,
      )}
    >
      {icon}
      <span>{label}</span>
      {showArrow ? (
        <ArrowRight className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
      ) : null}
    </Link>
  );
}
