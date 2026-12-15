'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ClipboardList,
  Download,
  Eye,
  Filter,
  MessageCircle,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { FichasModal, type FichasModalEntry } from '@/components/shared/fichas-modal';
import { AppSelect } from '@/components/ui/app-select';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { PremiumDatePicker } from '@/components/ui/premium-date-time-picker';
import { TableSkeleton } from '@/components/ui/skeleton';
import { formatCRC } from '@/lib/utils';
import { listSellerOrdersRequest } from '@/services/sellers';

function buildPendingWhatsappHref(order: {
  publicReference: string;
  totalAmount: number;
  campaign: { title: string };
  customer: { fullName: string; phone: string };
}): string {
  const digits = order.customer.phone.replace(/\D/g, '');
  const phone = digits.length === 8 ? `506${digits}` : digits;
  const text = encodeURIComponent(
    `Hola ${order.customer.fullName}, te comparto los datos de tu pedido ${order.publicReference} (${order.campaign.title}) por ${formatCRC(order.totalAmount)}. Recordá colocar ${order.publicReference} en el detalle del SINPE.`,
  );
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

function formatStatusBadge(status: string) {
  switch (status) {
    case 'CONFIRMED':
      return {
        label: 'Confirmada',
        className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    case 'UNDER_REVIEW':
      return {
        label: 'En revisión',
        className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      };
    case 'PENDING_PAYMENT':
      return {
        label: 'Pendiente SINPE',
        className: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      };
    case 'CANCELLED':
      return {
        label: 'Anulada',
        className: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
      };
    default:
      return {
        label: status,
        className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      };
  }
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

export default function MisVentasPage() {
  const pagination = useCursorPagination();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [fichasPreview, setFichasPreview] = useState<{
    title: string;
    subtitle: string;
    entries: FichasModalEntry[];
  } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    pagination.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, statusFilter, methodFilter, campaignFilter, fromDate, toDate]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: [
      'seller-orders',
      pagination.currentCursor,
      debouncedQ,
      statusFilter,
      methodFilter,
      campaignFilter,
      fromDate,
      toDate,
    ],
    queryFn: () =>
      listSellerOrdersRequest({
        limit: 20,
        cursor: pagination.currentCursor,
        q: debouncedQ || undefined,
        status: statusFilter || undefined,
        paymentMethod: methodFilter || undefined,
        campaignId: campaignFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
  });

  const orders = data?.orders ?? [];
  const summary = data?.summary;
  const campaigns = data?.campaigns ?? [];
  const hasFilters = Boolean(
    debouncedQ || statusFilter || methodFilter || campaignFilter || fromDate || toDate,
  );

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setStatusFilter('');
    setMethodFilter('');
    setCampaignFilter('');
    setFromDate('');
    setToDate('');
  };

  const handleExportCsv = () => {
    if (orders.length === 0) return;
    const headers = [
      'Fecha',
      'Referencia',
      'Campaña',
      'Cliente',
      'Teléfono',
      'Método',
      'Fichas',
      'Monto',
      'Comisión',
      'Estado',
    ];
    const lines = [
      headers.join(','),
      ...orders.map((o) =>
        [
          formatCsvDateTime(o.createdAt),
          o.publicReference,
          o.campaign.title,
          o.customer.fullName,
          o.customer.phone,
          o.payments[0]?.method === 'CASH' ? 'Efectivo' : 'SINPE QR',
          o.participations.map((p) => p.number).join(' '),
          o.totalAmount,
          o.commissionAmount,
          formatStatusBadge(o.status).label,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mis-ventas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={ClipboardList}
        title="Mis Ventas"
        subtitle="Historial de pases emitidos en efectivo y por QR SINPE Móvil."
      />

      {/* Resumen del filtro */}
      {summary ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold uppercase text-slate-400">Total de Pedidos</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {summary.ordersCount}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-bold uppercase text-slate-400">Total vendido</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatCRC(summary.totalAmount)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <p className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
              Comisión acumulada
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatCRC(summary.totalCommission)}
            </p>
          </div>
        </div>
      ) : null}

      {/* Barra de filtros */}
      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Filtros de ventas
          </span>
          <div className="flex items-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar
              </button>
            ) : null}
            <button
              type="button"
              disabled={orders.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 active:scale-95 transition dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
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
              placeholder="Buscar ref, cliente o teléfono..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQ('');
                }}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <AppSelect
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filtrar por estado"
            options={[
              { value: '', label: 'Todos los estados' },
              { value: 'CONFIRMED', label: 'Confirmada' },
              { value: 'UNDER_REVIEW', label: 'En revisión SINPE' },
              { value: 'PENDING_PAYMENT', label: 'Pendiente SINPE' },
              { value: 'CANCELLED', label: 'Anulada' },
            ]}
          />

          <AppSelect
            value={methodFilter}
            onChange={setMethodFilter}
            ariaLabel="Filtrar por método de pago"
            options={[
              { value: '', label: 'Todos los métodos' },
              { value: 'CASH', label: 'Efectivo' },
              { value: 'SINPE_MOVIL', label: 'SINPE QR' },
            ]}
          />

          <AppSelect
            value={campaignFilter}
            onChange={setCampaignFilter}
            ariaLabel="Filtrar por campaña"
            options={[
              { value: '', label: 'Todas las campañas' },
              ...campaigns.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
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
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {hasFilters
            ? 'No hay ventas que coincidan con los filtros aplicados.'
            : 'Aún no tenés ventas registradas.'}
        </div>
      ) : (
        <div className="rounded-2xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y sm:hidden dark:divide-slate-800">
            {orders.map((order) => {
              const badge = formatStatusBadge(order.status);
              const method = order.payments[0]?.method === 'CASH' ? 'Efectivo' : 'SINPE QR';
              return (
                <div key={order.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400">
                      {order.publicReference}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {order.campaign.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {order.customer.fullName} · {order.customer.phone} · {method}
                  </p>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      Total: {formatCRC(order.totalAmount)}
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Comisión: {formatCRC(order.commissionAmount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {order.participations.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFichasPreview({
                            title: `Fichas · ${order.publicReference}`,
                            subtitle: `${order.campaign.title} · ${order.customer.fullName}`,
                            entries: [
                              {
                                label: order.publicReference,
                                sublabel: order.campaign.title,
                                numbers: order.participations.map((p) => ({
                                  number: p.number,
                                  status: p.status,
                                })),
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Ver {order.participations.length} fichas
                      </button>
                    ) : null}
                    {order.status === 'PENDING_PAYMENT' ? (
                      <a
                        href={buildPendingWhatsappHref(order)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 active:scale-95 transition dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Enviar WhatsApp
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Referencia</th>
                  <th className="px-4 py-3">Campaña</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Método</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3 text-right">Comisión</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {orders.map((order) => {
                  const badge = formatStatusBadge(order.status);
                  const method = order.payments[0]?.method === 'CASH' ? 'Efectivo' : 'SINPE QR';
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-blue-700 dark:text-blue-400">
                        {order.publicReference}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {order.campaign.title}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800 dark:text-slate-100">
                          {order.customer.fullName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {order.customer.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {method}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCRC(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCRC(order.commissionAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {new Date(order.createdAt).toLocaleString('es-CR')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {order.participations.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setFichasPreview({
                                  title: `Fichas · ${order.publicReference}`,
                                  subtitle: `${order.campaign.title} · ${order.customer.fullName}`,
                                  entries: [
                                    {
                                      label: order.publicReference,
                                      sublabel: order.campaign.title,
                                      numbers: order.participations.map((p) => ({
                                        number: p.number,
                                        status: p.status,
                                      })),
                                    },
                                  ],
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <Eye className="h-3 w-3" />
                              {order.participations.length} fichas
                            </button>
                          ) : null}
                          {order.status === 'PENDING_PAYMENT' ? (
                            <a
                              href={buildPendingWhatsappHref(order)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Reenviar por WhatsApp"
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 active:scale-95 transition dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WhatsApp
                            </a>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t px-4 py-3 dark:border-slate-800">
            <CursorPagination
              page={pagination.page}
              itemCount={orders.length}
              hasPrev={pagination.hasPrev}
              hasMore={data?.hasMore ?? false}
              isFetching={isFetching}
              onPrev={pagination.goPrev}
              onNext={() => pagination.goNext(data?.nextCursor ?? null)}
              itemLabel="ventas"
            />
          </div>
        </div>
      )}

      {fichasPreview ? (
        <FichasModal
          open
          onClose={() => setFichasPreview(null)}
          title={fichasPreview.title}
          subtitle={fichasPreview.subtitle}
          entries={fichasPreview.entries}
        />
      ) : null}
    </div>
  );
}
