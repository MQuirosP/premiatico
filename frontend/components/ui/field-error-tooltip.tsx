import { AlertCircle } from 'lucide-react';

interface FieldErrorTooltipProps {
  message?: string | null;
}

export function FieldErrorTooltip({ message }: FieldErrorTooltipProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="pointer-events-none absolute left-0 top-full z-30 mt-2 w-max max-w-[min(19rem,calc(100vw-3rem))]"
    >
      <div className="relative rounded-xl border border-red-500/40 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 shadow-xl dark:border-red-500/50 dark:bg-slate-950">
        <span
          aria-hidden="true"
          className="absolute -top-1.5 left-4 h-2.5 w-2.5 rotate-45 border-l border-t border-red-500/40 bg-slate-900 dark:border-red-500/50 dark:bg-slate-950"
        />
        <div className="flex items-start gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-400" />
          <span className="leading-snug">{message}</span>
        </div>
      </div>
    </div>
  );
}
