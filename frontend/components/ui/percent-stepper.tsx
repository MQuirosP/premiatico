'use client';

import { Minus, Plus } from 'lucide-react';

interface PercentStepperProps {
  value: string;
  onChange: (next: string) => void;
  min?: number;
  max?: number;
  step?: number;
  size?: 'sm' | 'md';
  disabled?: boolean;
  ariaLabel?: string;
}

function roundTwoDecimals(n: number): number {
  return Math.round(n * 100) / 100;
}

export function PercentStepper({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 0.5,
  size = 'sm',
  disabled = false,
  ariaLabel = 'Porcentaje de comisión',
}: PercentStepperProps) {
  const parsed = Number(value);
  const numeric = Number.isFinite(parsed) ? parsed : 0;

  const updateBy = (delta: number) => {
    const next = Math.min(max, Math.max(min, roundTwoDecimals(numeric + delta)));
    onChange(next.toFixed(2));
  };

  const heightCls = size === 'md' ? 'h-10' : 'h-9';
  const btnWidthCls = size === 'md' ? 'w-9' : 'w-8';

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 ${heightCls} ${
        size === 'md' ? 'w-full' : ''
      } ${disabled ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        disabled={disabled || numeric <= min}
        onClick={() => updateBy(-step)}
        aria-label={`Disminuir ${ariaLabel}`}
        className={`${heightCls} ${btnWidthCls} shrink-0 inline-flex items-center justify-center border-r border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <div className="relative flex-1 min-w-[4.25rem] flex items-center justify-center px-2">
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel}
          className="no-spinner w-full !bg-transparent text-center text-sm font-semibold text-slate-900 tabular-nums focus:outline-none dark:text-slate-100"
        />
        <span className="pointer-events-none ml-0.5 text-xs font-bold text-slate-400 select-none">
          %
        </span>
      </div>

      <button
        type="button"
        disabled={disabled || numeric >= max}
        onClick={() => updateBy(step)}
        aria-label={`Aumentar ${ariaLabel}`}
        className={`${heightCls} ${btnWidthCls} shrink-0 inline-flex items-center justify-center border-l border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
