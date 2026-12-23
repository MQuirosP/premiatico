'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, Search, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCRC } from '@/lib/utils';
import { getAdminPrizeEligibleSummary } from '@/services/campaigns';

interface EligibleParticipantsModalProps {
  open: boolean;
  prizeId: string;
  prizeName: string;
  initialAllowDuplicate?: boolean;
  onClose: () => void;
}

const PAGE_LIMIT = 25;

export function EligibleParticipantsModal({
  open,
  prizeId,
  prizeName,
  initialAllowDuplicate = false,
  onClose,
}: EligibleParticipantsModalProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [allowDuplicateOrder, setAllowDuplicateOrder] = useState(initialAllowDuplicate);

  useEffect(() => {
    if (open) {
      setSearchInput('');
      setDebouncedSearch('');
      setPage(1);
      setAllowDuplicateOrder(initialAllowDuplicate);
    }
  }, [open, prizeId, initialAllowDuplicate]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ['admin-prize-eligible', prizeId, debouncedSearch, page, allowDuplicateOrder],
    queryFn: () =>
      getAdminPrizeEligibleSummary(prizeId, {
        allowDuplicateOrder,
        search: debouncedSearch,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: open && Boolean(prizeId),
    placeholderData: (prev) => prev,
  });

  if (!open) return null;

  const pagination = data?.pagination ?? {
    page,
    limit: PAGE_LIMIT,
    total: data?.eligibleCustomers.length ?? 0,
    totalPages: 1,
  };
  const startIdx = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIdx = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Participantes elegibles - ${prizeName}`}
    >
      <div
        className="animate-modal-in w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Elegibles: {prizeName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buscá participantes por nombre o teléfono y navegá por páginas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* KPIs + Buscador */}
        <div className="p-4 sm:px-5 space-y-3 border-b border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Fichas elegibles
              </span>
              <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                {data?.eligibleTicketsCount ?? '—'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Clientes únicos
              </span>
              <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                {data?.eligibleCustomersCount ?? '—'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">Excluidas</span>
              <span className="text-base font-extrabold text-slate-700 dark:text-slate-200">
                {data?.excludedCount ?? '—'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar por nombre o teléfono..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300 shrink-0">
              <input
                type="checkbox"
                checked={allowDuplicateOrder}
                onChange={(e) => {
                  setAllowDuplicateOrder(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>Incluir ganadores previos</span>
            </label>
          </div>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-4 sm:px-5">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Calculando participantes elegibles...
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
              No se pudo cargar la lista de participantes elegibles.
            </div>
          ) : !data || data.eligibleCustomers.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              {debouncedSearch
                ? `No se encontraron participantes que coincidan con "${debouncedSearch}".`
                : 'Ningún participante cumple los criterios configurados todavía.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
              {data.eligibleCustomers.map((c) => (
                <div
                  key={c.customerId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {c.customerName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.phone}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {c.ticketCount} {c.ticketCount === 1 ? 'ficha' : 'fichas'}
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                      {formatCRC(c.totalAmount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Paginación */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-slate-500 dark:text-slate-400">
            {pagination.total === 0
              ? '0 participantes'
              : `Mostrando ${startIdx}–${endIdx} de ${pagination.total}`}
            {isFetching && !isLoading ? ' · Actualizando...' : ''}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Anterior
            </button>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || isFetching}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Siguiente
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
