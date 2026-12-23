'use client';

import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface AppSelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface AppSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
  title?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}

interface PopoverPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export function AppSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  disabled = false,
  size = 'md',
  className,
  ariaLabel,
  title,
  searchable = false,
  searchPlaceholder = 'Buscar...',
}: AppSelectProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const filteredOptions = useMemo(() => {
    if (!searchable) return options;
    const normalized = searchQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    if (!normalized) return options;
    return options.filter((opt) => {
      const labelMatch = opt.label
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(normalized);
      const hintMatch = opt.hint
        ? opt.hint
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .includes(normalized)
        : false;
      return labelMatch || hintMatch;
    });
  }, [options, searchable, searchQuery]);

  const selectedOption = options.find((opt) => opt.value === value) ?? null;

  const computePosition = () => {
    if (typeof window === 'undefined') return;
    const mobile = window.innerWidth < 640;
    setIsMobile(mobile);
    if (mobile || !triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxWidth = Math.min(Math.max(rect.width, 200), window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - maxWidth - 12));

    if (openUpward) {
      setPopoverPos({
        left,
        width: maxWidth,
        bottom: window.innerHeight - rect.top + 6,
        maxHeight: Math.min(280, Math.max(140, spaceAbove)),
      });
    } else {
      setPopoverPos({
        left,
        width: maxWidth,
        top: rect.bottom + 6,
        maxHeight: Math.min(280, Math.max(140, spaceBelow)),
      });
    }
  };

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }
    computePosition();
    const idx = filteredOptions.findIndex((o) => o.value === value && !o.disabled);
    setHighlightedIndex(idx >= 0 ? idx : filteredOptions.findIndex((o) => !o.disabled));

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' && filteredOptions.length > 0) {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= filteredOptions.length; offset++) {
            const next = (prev + offset) % filteredOptions.length;
            if (!filteredOptions[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === 'ArrowUp' && filteredOptions.length > 0) {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let offset = 1; offset <= filteredOptions.length; offset++) {
            const next = (prev - offset + filteredOptions.length) % filteredOptions.length;
            if (!filteredOptions[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === 'Enter' && highlightedIndex >= 0) {
        const chosen = filteredOptions[highlightedIndex];
        if (chosen && !chosen.disabled) {
          e.preventDefault();
          onChange(chosen.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      if (window.innerWidth >= 640) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, filteredOptions, value, highlightedIndex, onChange]);

  const sizeClasses =
    size === 'sm'
      ? 'min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs gap-1.5'
      : 'min-h-[40px] rounded-xl px-3 py-2 text-sm gap-2';

  const handleSelect = (opt: AppSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
  };

  const renderSearchBar = (mobileSheet: boolean) =>
    searchable ? (
      <div className="sticky top-0 z-10 border-b border-slate-100 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setHighlightedIndex(0);
            }}
            placeholder={searchPlaceholder}
            autoFocus={!mobileSheet}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
          />
          {searchQuery ? (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    ) : null;

  const renderOptionsList = (mobileSheet: boolean) => (
    <div className="p-1.5 space-y-0.5">
      {filteredOptions.length === 0 ? (
        <div className="px-3 py-4 text-center text-xs text-slate-400">
          {options.length === 0 ? 'Sin opciones disponibles' : 'Sin coincidencias'}
        </div>
      ) : (
        filteredOptions.map((opt, index) => {
          const isSelected = opt.value === value;
          const isHighlighted = index === highlightedIndex;
          return (
            <button
              key={`${opt.value}-${index}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={opt.disabled}
              onClick={() => handleSelect(opt)}
              className={cn(
                'w-full flex items-center justify-between gap-2 rounded-lg text-left transition',
                mobileSheet ? 'min-h-[44px] px-3.5 py-2.5 text-sm' : 'px-3 py-2 text-xs sm:text-sm',
                opt.disabled
                  ? 'opacity-45 cursor-not-allowed'
                  : isSelected
                    ? 'bg-blue-50 text-blue-700 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                    : isHighlighted
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70',
              )}
            >
              <div className="min-w-0 flex-1">
                <span className="block truncate">{opt.label}</span>
                {opt.hint ? (
                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {opt.hint}
                  </span>
                ) : null}
              </div>
              {isSelected ? (
                <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              ) : null}
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        title={title ?? selectedOption?.label}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={cn(
          'w-full inline-flex items-center justify-between border border-slate-300 bg-white font-medium text-slate-900 shadow-2xs transition hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600',
          sizeClasses,
          open && 'border-blue-500 ring-2 ring-blue-500/20',
          className,
        )}
      >
        <span className={cn('min-w-0 flex-1 truncate text-left', !selectedOption && 'text-slate-400')}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition-transform duration-150', open && 'rotate-180')}
          />
        </span>
      </button>

      {mounted && open
        ? createPortal(
            isMobile ? (
              <div className="animate-backdrop-in fixed inset-0 z-[100] flex flex-col justify-end bg-slate-950/50 backdrop-blur-[1px]">
                <button
                  type="button"
                  aria-label="Cerrar selector"
                  className="flex-1 w-full cursor-default"
                  onClick={() => setOpen(false)}
                />
                <div
                  ref={menuRef}
                  role="listbox"
                  className="animate-sheet-up w-full rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {ariaLabel || title || placeholder}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-[60dvh] overflow-y-auto overscroll-contain">
                    {renderSearchBar(true)}
                    {renderOptionsList(true)}
                  </div>
                </div>
              </div>
            ) : popoverPos ? (
              <div
                ref={menuRef}
                role="listbox"
                style={{
                  position: 'fixed',
                  left: popoverPos.left,
                  width: popoverPos.width,
                  top: popoverPos.top,
                  bottom: popoverPos.bottom,
                  maxHeight: popoverPos.maxHeight,
                }}
                className={cn(
                  'animate-popover-in z-[100] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10',
                  popoverPos.bottom != null ? 'origin-bottom' : 'origin-top',
                )}
              >
                {renderSearchBar(false)}
                {renderOptionsList(false)}
              </div>
            ) : null,
            document.body,
          )
        : null}
    </>
  );
}
