'use client';

import { X } from 'lucide-react';
import { useEffect, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-4xl',
} as const;

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  size?: keyof typeof SIZE_CLASSES;
  isPending?: boolean;
  closeOnBackdrop?: boolean;
  showCloseButton?: boolean;
  zIndexClass?: string;
  className?: string;
  children: ReactNode;
}

export function AdminModal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  isPending = false,
  closeOnBackdrop = true,
  showCloseButton = true,
  zIndexClass = 'z-50',
  className,
  children,
}: AdminModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isPending, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        'animate-backdrop-in fixed inset-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs',
        zIndexClass,
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      onClick={() => {
        if (closeOnBackdrop && !isPending) {
          onClose();
        }
      }}
    >
      <div
        className={cn(
          'animate-modal-in w-full max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900',
          SIZE_CLASSES[size],
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title || showCloseButton ? (
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {title ? (
                <h3
                  id={titleId}
                  className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
                >
                  {title}
                </h3>
              ) : null}
              {subtitle ? (
                <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {showCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                aria-label="Cerrar diálogo"
                className="shrink-0 rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-95 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
