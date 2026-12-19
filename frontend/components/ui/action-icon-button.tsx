import Link from 'next/link';
import type { ReactNode } from 'react';

interface ActionIconButtonProps {
  label: string;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  disabled?: boolean;
  tone?: 'blue' | 'emerald' | 'red' | 'amber' | 'purple' | 'slate';
  tooltipAlign?: 'left' | 'right';
  children: ReactNode;
}

const TONE_CLASSES: Record<NonNullable<ActionIconButtonProps['tone']>, string> = {
  blue: 'text-blue-600 hover:bg-blue-50/80 hover:text-blue-700 dark:text-blue-400 dark:hover:bg-blue-950/50 dark:hover:text-blue-300',
  emerald:
    'text-emerald-600 hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300',
  red: 'text-red-600 hover:bg-red-50/80 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300',
  amber:
    'text-amber-600 hover:bg-amber-50/80 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/50 dark:hover:text-amber-300',
  purple:
    'text-purple-600 hover:bg-purple-50/80 hover:text-purple-700 dark:text-purple-400 dark:hover:bg-purple-950/50 dark:hover:text-purple-300',
  slate:
    'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
};

export function ActionIconButton({
  label,
  onClick,
  href,
  external = false,
  disabled = false,
  tone = 'slate',
  tooltipAlign = 'right',
  children,
}: ActionIconButtonProps) {
  const triggerClass = `inline-flex h-8 w-8 items-center justify-center rounded-md p-1.5 transition active:scale-95 disabled:pointer-events-none disabled:opacity-50 ${TONE_CLASSES[tone]}`;

  return (
    <div className="group/action relative inline-flex">
      {href ? (
        external ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className={triggerClass}
          >
            {children}
          </a>
        ) : (
          <Link href={href} aria-label={label} className={triggerClass}>
            {children}
          </Link>
        )
      ) : (
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
          className={triggerClass}
        >
          {children}
        </button>
      )}

      <div
        role="tooltip"
        className={`pointer-events-none absolute bottom-full z-40 mb-2 hidden w-max max-w-[14rem] group-hover/action:block group-focus-within/action:block ${
          tooltipAlign === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        <div className="relative rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 shadow-xl dark:bg-slate-950">
          {label}
          <span
            aria-hidden="true"
            className={`absolute -bottom-1 h-2 w-2 rotate-45 border-b border-r border-slate-700 bg-slate-900 dark:bg-slate-950 ${
              tooltipAlign === 'right' ? 'right-2.5' : 'left-2.5'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
