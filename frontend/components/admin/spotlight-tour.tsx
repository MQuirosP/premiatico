'use client';

import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

export interface SpotlightStep {
  selector?: string;
  title: string;
  description: string;
}

interface SpotlightTourProps {
  open: boolean;
  steps: SpotlightStep[];
  onFinish: () => void;
  onSkip: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function SpotlightTour({ open, steps, onFinish, onSkip }: SpotlightTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);

  const activeSteps = steps.filter((step) => {
    if (!step.selector) return true;
    if (typeof document === 'undefined') return true;
    const el = document.querySelector(step.selector);
    if (!el) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  });

  const safeSteps = activeSteps.length > 0 ? activeSteps : steps;
  const current = safeSteps[Math.min(stepIndex, safeSteps.length - 1)];

  const measure = useCallback(() => {
    if (!open || !current) return;
    if (!current.selector) {
      setRect(null);
      return;
    }
    const el = document.querySelector(current.selector);
    if (!el) {
      setRect(null);
      return;
    }
    const box = el.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) {
      setRect(null);
      return;
    }
    const padding = 8;
    setRect({
      top: Math.max(8, box.top - padding),
      left: Math.max(8, box.left - padding),
      width: box.width + padding * 2,
      height: box.height + padding * 2,
    });
  }, [open, current]);

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      setRect(null);
      return;
    }
    if (current?.selector) {
      const el = document.querySelector(current.selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }
    const timer = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, current, measure]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex >= safeSteps.length - 1) onFinish();
        else setStepIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stepIndex, safeSteps.length, onFinish, onSkip]);

  if (!open || !current) return null;

  const isLast = stepIndex >= safeSteps.length - 1;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;

  const placeAbove = rect ? rect.top + rect.height + 230 > viewportHeight && rect.top > 240 : false;
  const popoverTop = rect
    ? placeAbove
      ? Math.max(16, rect.top - 220)
      : Math.min(viewportHeight - 230, rect.top + rect.height + 14)
    : undefined;
  const popoverLeft = rect
    ? Math.min(Math.max(16, rect.left), Math.max(16, viewportWidth - 360))
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
    >
      {rect ? (
        <div
          aria-hidden="true"
          onClick={onSkip}
          className="fixed rounded-2xl ring-2 ring-blue-500 transition-all duration-200 pointer-events-auto"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.72)',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          onClick={onSkip}
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-[1px]"
        />
      )}

      <div
        className={`fixed z-[75] w-[min(340px,calc(100vw-32px))] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 ${
          rect ? '' : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'
        }`}
        style={rect ? { top: popoverTop, left: popoverLeft } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <Sparkles className="h-3 w-3" />
            Paso {stepIndex + 1} de {safeSteps.length}
          </span>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Cerrar guía"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2.5 font-display text-base font-bold text-slate-900 dark:text-slate-100">
          {current.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {current.description}
        </p>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSkip}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Saltar guía
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => i - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (isLast) onFinish();
                else setStepIndex((i) => i + 1);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
            >
              {isLast ? (
                '¡Entendido!'
              ) : (
                <>
                  Siguiente
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
