import { ValidationError } from './errors.js';

export interface CursorPaginationParams {
  limit: number;
  cursor?: string;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function parseCursorPagination(
  query: Record<string, unknown>,
  defaultLimit = 20,
  maxLimit = 100,
): CursorPaginationParams {
  const rawLimit = Number(query.limit ?? defaultLimit);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(maxLimit, Math.max(1, Math.trunc(rawLimit)))
    : defaultLimit;

  const rawCursor =
    typeof query.cursor === 'string' && query.cursor.trim() ? query.cursor.trim() : undefined;

  if (rawCursor && !/^[a-zA-Z0-9_-]{8,64}$/.test(rawCursor)) {
    throw new ValidationError('Cursor inválido');
  }

  return { limit, cursor: rawCursor };
}

export function sliceCursorPage<T extends { id: string }>(
  rows: T[],
  limit: number,
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;
  return { items, nextCursor, hasMore };
}
