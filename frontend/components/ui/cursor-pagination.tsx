'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useState } from 'react';

export function useCursorPagination() {
  const [cursorHistory, setCursorHistory] = useState<Array<string | null>>([]);
  const [currentCursor, setCurrentCursor] = useState<string | null>(null);

  const reset = useCallback(() => {
    setCursorHistory([]);
    setCurrentCursor(null);
  }, []);

  const goNext = useCallback(
    (nextCursor: string | null) => {
      if (!nextCursor) return;
      setCursorHistory((prev) => [...prev, currentCursor]);
      setCurrentCursor(nextCursor);
    },
    [currentCursor],
  );

  const goPrev = useCallback(() => {
    setCursorHistory((prev) => {
      if (prev.length === 0) return prev;
      const previousCursor = prev[prev.length - 1] ?? null;
      setCurrentCursor(previousCursor);
      return prev.slice(0, -1);
    });
  }, []);

  return {
    page: cursorHistory.length + 1,
    hasPrev: cursorHistory.length > 0,
    currentCursor,
    reset,
    goNext,
    goPrev,
  };
}

interface CursorPaginationProps {
  page: number;
  itemCount: number;
  hasPrev: boolean;
  hasMore: boolean;
  isFetching?: boolean;
  onPrev: () => void;
  onNext: () => void;
  itemLabel?: string;
}

export function CursorPagination({
  page,
  itemCount,
  hasPrev,
  hasMore,
  isFetching = false,
  onPrev,
  onNext,
  itemLabel = 'registros',
}: CursorPaginationProps) {
  if (!hasPrev && !hasMore) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 pt-1">
      <span>
        Página <strong>{page}</strong> · {itemCount} {itemLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrev || isFetching}
          onClick={onPrev}
          className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Anterior
        </button>
        <button
          type="button"
          disabled={!hasMore || isFetching}
          onClick={onNext}
          className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Siguiente
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
