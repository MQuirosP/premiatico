'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { AppSelect } from '@/components/ui/app-select';
import { PremiumDatePicker } from '@/components/ui/premium-date-time-picker';
import { TableSkeleton } from '@/components/ui/skeleton';
import { listAdminAuditLogsRequest, type AuditRow } from '@/services/admin';

const ENTITY_LABELS: Record<string, string> = {
  ORDER: 'Pedido',
  PAYMENT: 'Pago / SINPE',
  CAMPAIGN: 'Campaña',
  PRIZE: 'Premio / Sorteo',
  DRAW_WINNER: 'Ganador / Entrega',
  SELLER_MOVEMENT: 'Caja Vendedor',
  ADMIN_USER: 'Usuario / Rol',
  DIGITAL_PASS: 'Pase / Ficha',
  COMBO: 'Combo / Paquete',
  CAMPAIGN_EXPENSE: 'Gasto',
  CATEGORY: 'Categoría',
  PAYMENT_SETTINGS: 'Configuración SINPE',
};

const ACTION_CATEGORY_OPTIONS = [
  { value: '', label: 'Todas las acciones' },
  { value: 'PAYMENT_', label: 'Categoría: Pagos y SINPE' },
  { value: 'ADMIN_ORDER_', label: 'Categoría: Pedidos (Admin)' },
  { value: 'CAMPAIGN_', label: 'Categoría: Campañas' },
  { value: 'PRIZE_', label: 'Categoría: Premios y Sorteos' },
  { value: 'SELLER_', label: 'Categoría: Vendedores y Caja' },
  { value: 'ADMIN_USER_', label: 'Categoría: Usuarios Admin' },
  { value: 'ADMIN_AUTH_', label: 'Categoría: Sesiones / Auth' },
  { value: 'PASS_', label: 'Categoría: Pases y Fichas' },
  { value: 'COMBO_', label: 'Categoría: Combos' },
];

function getActionBadgeClass(action: string): string {
  const upper = action.toUpperCase();
  if (
    upper.includes('CANCEL') ||
    upper.includes('REJECT') ||
    upper.includes('DELETE') ||
    upper.includes('FAIL')
  ) {
    return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900';
  }
  if (
    upper.includes('APPROVE') ||
    upper.includes('CREATE') ||
    upper.includes('CONFIRM') ||
    upper.includes('EVALUATE') ||
    upper.includes('LOGIN_SUCCESS')
  ) {
    return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900';
  }
  if (
    upper.includes('UPDATE') ||
    upper.includes('RESET') ||
    upper.includes('ADJUST') ||
    upper.includes('REVERS')
  ) {
    return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900';
  }
  return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
}

function formatCsvDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AuditLogPanel() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [actorId, setActorId] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [pageSize, setPageSize] = useState<'20' | '50' | '100'>('20');
  const [cursorHistory, setCursorHistory] = useState<Array<string | null>>([]);
  const [currentCursor, setCurrentCursor] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setCursorHistory([]);
    setCurrentCursor(null);
  }, [debouncedQ, actorId, entityType, action, fromDate, toDate, pageSize]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: [
      'admin-audit',
      currentCursor,
      debouncedQ,
      actorId,
      entityType,
      action,
      fromDate,
      toDate,
      pageSize,
    ],
    queryFn: () =>
      listAdminAuditLogsRequest({
        limit: Number(pageSize),
        cursor: currentCursor,
        q: debouncedQ || undefined,
        actorId: actorId || undefined,
        entityType: entityType || undefined,
        action: action || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        includeFacets: true,
      }),
  });

  const hasActiveFilters = Boolean(
    debouncedQ || actorId || entityType || action || fromDate || toDate || pageSize !== '20',
  );

  const actorOptions = useMemo(
    () => [
      { value: '', label: 'Todos los actores' },
      { value: 'SYSTEM', label: 'Sistema (automático)' },
      ...(data?.facets?.actors ?? []).map((a) => ({
        value: a.id,
        label: a.name,
        hint: a.email,
      })),
    ],
    [data?.facets?.actors],
  );

  const entityOptions = useMemo(
    () => [
      { value: '', label: 'Todas las entidades' },
      ...(data?.facets?.entityTypes ?? []).map((et) => ({
        value: et,
        label: ENTITY_LABELS[et] ?? et,
        hint: ENTITY_LABELS[et] ? et : undefined,
      })),
    ],
    [data?.facets?.entityTypes],
  );

  const actionOptions = useMemo(() => {
    const exact = (data?.facets?.actions ?? []).map((act) => ({
      value: act,
      label: act,
    }));
    return [...ACTION_CATEGORY_OPTIONS, ...exact];
  }, [data?.facets?.actions]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setActorId('');
    setEntityType('');
    setAction('');
    setFromDate('');
    setToDate('');
    setPageSize('20');
  };

  const handleExportCsv = () => {
    const rows = data?.logs ?? [];
    if (rows.length === 0) return;

    const headers = ['Fecha', 'Accion', 'Entidad', 'ID Entidad', 'Actor', 'Correo', 'Metadata'];
    const lines = [
      headers.join(','),
      ...rows.map((log: AuditRow) =>
        [
          formatCsvDateTime(log.createdAt),
          log.action,
          log.entityType,
          log.entityId,
          log.actor?.name ?? 'Sistema',
          log.actor?.email ?? '',
          log.metadata ? JSON.stringify(log.metadata) : '',
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auditoria-premiatico-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Barra de filtros */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Filtros de auditoría
          </span>
          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 active:scale-95 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar
              </button>
            ) : null}
            <button
              type="button"
              disabled={!data?.logs.length}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 active:scale-95 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar acción, ID, actor..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQ('');
                }}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <AppSelect
            value={actorId}
            onChange={setActorId}
            ariaLabel="Filtrar por actor"
            options={actorOptions}
          />

          <AppSelect
            value={entityType}
            onChange={setEntityType}
            ariaLabel="Filtrar por entidad"
            options={entityOptions}
          />

          <AppSelect
            value={action}
            onChange={setAction}
            ariaLabel="Filtrar por acción"
            options={actionOptions}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Desde
            </label>
            <PremiumDatePicker label="Fecha inicial" value={fromDate} onChange={setFromDate} />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Hasta
            </label>
            <PremiumDatePicker label="Fecha final" value={toDate} onChange={setToDate} />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Registros por página
            </label>
            <AppSelect
              value={pageSize}
              onChange={(val) => setPageSize(val as '20' | '50' | '100')}
              ariaLabel="Registros por página"
              options={[
                { value: '20', label: '20 por página' },
                { value: '50', label: '50 por página' },
                { value: '100', label: '100 por página' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Tabla / Cards */}
      <div className="rounded-xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        {isLoading ? (
          <TableSkeleton rows={6} columns={5} />
        ) : !data || data.logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {hasActiveFilters
              ? 'No hay registros de auditoría que coincidan con los filtros aplicados.'
              : 'Sin registros de auditoría aún.'}
          </div>
        ) : (
          <>
            <div className="divide-y sm:hidden dark:divide-slate-800">
              {data.logs.map((log) => {
                const isExpanded = Boolean(expandedIds[log.id]);
                const hasMeta = Boolean(log.metadata && Object.keys(log.metadata).length > 0);
                return (
                  <div key={log.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold break-all ${getActionBadgeClass(log.action)}`}
                      >
                        {log.action}
                      </span>
                      <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                        {new Date(log.createdAt).toLocaleString('es-CR')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 break-all dark:text-slate-300">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Entidad:
                      </span>{' '}
                      {ENTITY_LABELS[log.entityType] ?? log.entityType}{' '}
                      <span className="font-mono text-[11px] text-slate-400">({log.entityId})</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-slate-600 break-words dark:text-slate-300">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Actor:
                        </span>{' '}
                        {log.actor ? `${log.actor.name} (${log.actor.email})` : 'Sistema'}
                      </div>
                      {hasMeta ? (
                        <button
                          type="button"
                          onClick={() => toggleExpand(log.id)}
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 shrink-0"
                        >
                          {isExpanded ? 'Ocultar' : 'Detalle'}
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      ) : null}
                    </div>
                    {hasMeta ? (
                      <div
                        aria-hidden={!isExpanded}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                          isExpanded
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <pre className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700 overflow-x-auto dark:bg-slate-800 dark:text-slate-200">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Acción</th>
                    <th className="px-4 py-3">Entidad</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {data.logs.map((log) => {
                    const isExpanded = Boolean(expandedIds[log.id]);
                    const hasMeta = Boolean(log.metadata && Object.keys(log.metadata).length > 0);
                    return (
                      <Fragment key={log.id}>
                        <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString('es-CR')}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${getActionBadgeClass(log.action)}`}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-semibold">
                              {ENTITY_LABELS[log.entityType] ?? log.entityType}
                            </span>{' '}
                            <span className="font-mono text-[11px] text-slate-400">
                              ({log.entityId})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {log.actor ? (
                              <div>
                                <p className="font-medium text-slate-800 dark:text-slate-100">
                                  {log.actor.name}
                                </p>
                                <p className="text-[11px] text-slate-400">{log.actor.email}</p>
                              </div>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                Sistema
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {hasMeta ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(log.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 active:scale-95 transition dark:border-slate-700"
                              >
                                {isExpanded ? 'Ocultar' : 'Ver detalle'}
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                        {hasMeta ? (
                          <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                            <td colSpan={5} className="p-0">
                              <div
                                aria-hidden={!isExpanded}
                                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                                  isExpanded
                                    ? 'grid-rows-[1fr] opacity-100'
                                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                                }`}
                              >
                                <div className="overflow-hidden">
                                  <div className="px-4 py-3">
                                    <pre className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 overflow-x-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                      {JSON.stringify(log.metadata, null, 2)}
                                    </pre>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {data && (cursorHistory.length > 0 || data.hasMore) ? (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Página {cursorHistory.length + 1} · {data.logs.length} registros
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={cursorHistory.length === 0 || isFetching}
              onClick={() => {
                const prev = cursorHistory[cursorHistory.length - 1] ?? null;
                setCursorHistory((hist) => hist.slice(0, -1));
                setCurrentCursor(prev);
              }}
              className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Anterior
            </button>
            <button
              type="button"
              disabled={!data.hasMore || !data.nextCursor || isFetching}
              onClick={() => {
                if (!data.nextCursor) return;
                setCursorHistory((hist) => [...hist, currentCursor]);
                setCurrentCursor(data.nextCursor);
              }}
              className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Siguiente <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
