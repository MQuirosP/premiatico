'use client';

import { Eye } from 'lucide-react';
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
