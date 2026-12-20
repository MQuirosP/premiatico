'use client';

import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  size?: 'sm' | 'md';
  disabled?: boolean;
  prefix?: string;
  suffix?: string;
  ariaLabel?: string;
}

export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  size = 'md',
  disabled = false,
  prefix,
  suffix,
  ariaLabel = 'Cantidad',
}: NumberStepperProps) {
  const numeric = Number.isFinite(value) ? value : min;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));

  const heightCls = size === 'md' ? 'h-10' : 'h-9';
  const btnWidthCls = size === 'md' ? 'w-10' : 'w-8';

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950 ${heightCls} ${
        size === 'md' ? 'w-full' : ''
      } ${disabled ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        disabled={disabled || numeric <= min}
        onClick={() => onChange(clamp(numeric - step))}
        aria-label={`Disminuir ${ariaLabel}`}
        className={`${heightCls} ${btnWidthCls} shrink-0 inline-flex items-center justify-center border-r border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <div className="relative flex-1 min-w-[3.5rem] flex items-center justify-center px-2">
        {prefix ? (
          <span className="pointer-events-none mr-0.5 text-xs font-bold text-slate-400 select-none whitespace-nowrap">
            {prefix}
          </span>
        ) : null}
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={numeric}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (!Number.isFinite(parsed)) return;
            onChange(clamp(parsed));
          }}
          aria-label={ariaLabel}
          className="no-spinner w-full !bg-transparent text-center text-sm font-semibold text-slate-900 tabular-nums focus:outline-none dark:text-slate-100"
        />
        {suffix ? (
          <span className="pointer-events-none ml-1 text-xs font-medium text-slate-400 select-none whitespace-nowrap">
            {suffix}
          </span>
        ) : null}
      </div>

      <button
        type="button"
        disabled={disabled || numeric >= max}
        onClick={() => onChange(clamp(numeric + step))}
        aria-label={`Aumentar ${ariaLabel}`}
        className={`${heightCls} ${btnWidthCls} shrink-0 inline-flex items-center justify-center border-l border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface TokenDigitsStepperProps {
  totalFichas: number;
  onChangeTotalFichas: (nextTotal: number) => void;
  minDigits?: number;
  maxDigits?: number;
  disabled?: boolean;
}

export function totalFichasToDigits(
  totalFichas: number,
  minDigits = 2,
  maxDigits = 5,
): number {
  if (!Number.isFinite(totalFichas) || totalFichas <= 0) return 4;
  const approx = Math.round(Math.log10(totalFichas));
  return Math.min(maxDigits, Math.max(minDigits, approx));
}

export function TokenDigitsStepper({
  totalFichas,
  onChangeTotalFichas,
  minDigits = 2,
  maxDigits = 5,
  disabled = false,
}: TokenDigitsStepperProps) {
  const digits = totalFichasToDigits(totalFichas, minDigits, maxDigits);
  const computedTotal = Math.pow(10, digits);
  const minFormatted = '0'.repeat(digits);
  const maxFormatted = '9'.repeat(digits);

  const setDigits = (nextDigits: number) => {
    const clamped = Math.min(maxDigits, Math.max(minDigits, nextDigits));
    onChangeTotalFichas(Math.pow(10, clamped));
  };

  return (
    <div className="space-y-1">
      <div
        className={`inline-flex h-10 w-full items-center rounded-xl border border-slate-300 bg-white overflow-hidden transition dark:border-slate-700 dark:bg-slate-950 ${
          disabled ? 'opacity-60' : ''
        }`}
      >
        <button
          type="button"
          disabled={disabled || digits <= minDigits}
          onClick={() => setDigits(digits - 1)}
          aria-label="Reducir cantidad de dígitos"
          className="h-10 w-10 shrink-0 inline-flex items-center justify-center border-r border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="flex-1 px-3 text-center text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100 truncate">
          {digits} dígitos · {computedTotal.toLocaleString('es-CR')} fichas
        </div>

        <button
          type="button"
          disabled={disabled || digits >= maxDigits}
          onClick={() => setDigits(digits + 1)}
          aria-label="Aumentar cantidad de dígitos"
          className="h-10 w-10 shrink-0 inline-flex items-center justify-center border-l border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40 active:scale-95 transition dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Rango de fichas: <span className="font-mono font-semibold">{minFormatted} – {maxFormatted}</span>
        {disabled ? ' (no editable tras crear la campaña)' : ''}
      </p>
    </div>
  );
}
