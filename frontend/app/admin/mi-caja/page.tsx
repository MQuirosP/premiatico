'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Download,
  FileDown,
  FileText,
  Filter,
  Loader2,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AppSelect } from '@/components/ui/app-select';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { PremiumDatePicker } from '@/components/ui/premium-date-time-picker';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  downloadSellerLedgerPdf,
  downloadSettlementCertificatePdf,
} from '@/lib/seller-ledger-pdf';
import { formatCRC } from '@/lib/utils';
import {
  getSellerAccountRequest,
  listSellerOwnSettlementsRequest,
  type SellerMovementType,
} from '@/services/sellers';

const MOVEMENT_LABELS: Record<SellerMovementType, string> = {
  OPENING_FUND: 'Fondo de caja asignado',
  FUND_RETURN: 'Devolución de fondo',
  CASH_SALE: 'Venta en efectivo',
  SINPE_COMMISSION: 'Comisión SINPE QR acreditada',
  COLLECTION: 'Cobro / entrega a Premiático',
  PAYOUT: 'Pago / giro recibido',
  ORDER_REVERSAL: 'Reverso por anulación',
  ADJUSTMENT: 'Ajuste administrativo',
};

const MOVEMENT_BADGES: Record<SellerMovementType, string> = {
  OPENING_FUND: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300',
  FUND_RETURN: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  CASH_SALE: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  SINPE_COMMISSION: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  COLLECTION: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
  PAYOUT: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  ORDER_REVERSAL: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  ADJUSTMENT: 'bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300',
};

function formatSignedCRC(amount: number): string {
  if (amount < 0) return `-${formatCRC(Math.abs(amount))}`;
  if (amount > 0) return `+${formatCRC(amount)}`;
  return formatCRC(0);
}

function getBalanceTextClass(amount: number): string {
  if (amount < 0) return 'text-red-600 dark:text-red-400';
  if (amount > 0) return 'text-blue-700 dark:text-blue-400';
  return 'text-slate-600 dark:text-slate-400';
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

export default function MiCajaPage() {
  const pagination = useCursorPagination();
  const [typeFilter, setTypeFilter] = useState<SellerMovementType | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    pagination.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, fromDate, toDate]);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['seller-account', pagination.currentCursor, typeFilter, fromDate, toDate],
    queryFn: () =>
      getSellerAccountRequest({
        limit: 20,
        cursor: pagination.currentCursor,
        type: typeFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
  });

  const { data: ownSettlementsData } = useQuery({
    queryKey: ['seller-own-settlements'],
    queryFn: () => listSellerOwnSettlementsRequest(),
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          icon={Wallet}
          title="Mi Caja y Comisiones"
          subtitle="Consultá tu saldo, movimientos y liquidaciones."
        />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-5">
        <AdminPageHeader
          icon={Wallet}
          title="Mi Caja y Comisiones"
          subtitle="Consultá tu saldo, movimientos y liquidaciones."
        />
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3 dark:border-red-800/60 dark:bg-red-950/30">
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">
            No se pudo cargar tu estado de caja en este momento.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const hasFilters = Boolean(typeFilter || fromDate || toDate);

  const balanceLabel =
    data.currentBalance > 0
      ? 'Efectivo por entregar a Premiático'
      : data.currentBalance < 0
        ? 'Comisión a tu favor'
        : 'Cuenta al día';

  const handleExportCsv = () => {
    if (data.movements.length === 0) return;
    const headers = ['Fecha', 'Tipo', 'Pedido', 'Detalle', 'Impacto', 'Saldo Acumulado'];
    const lines = [
      headers.join(','),
      ...data.movements.map((m) =>
        [
          formatCsvDateTime(m.createdAt),
          MOVEMENT_LABELS[m.type] ?? m.type,
          m.order?.publicReference ?? '',
          m.notes ?? '',
          m.amount,
          m.balanceAfter,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mi-caja-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      await downloadSellerLedgerPdf({
        ledger: {
          seller: {
            id: data.seller.id,
            name: data.seller.name,
            email: data.seller.email,
            isActive: data.seller.isActive,
            defaultCommissionBps: data.seller.defaultCommissionBps,
            cashFundAmount: data.seller.cashFundAmount,
            globalCurrentBalance: data.currentBalance,
          },
          isCampaignFiltered: false,
          openingBalance: 0,
          closingBalance: data.currentBalance,
          summary: {
            totalCashSales: data.confirmedCashTotal ?? 0,
            totalSinpeSales: data.confirmedSinpeTotal ?? 0,
            totalCommission: data.confirmedCommissionTotal,
            totalCollections: data.totalCollections ?? 0,
            totalPayouts: data.totalPayouts ?? 0,
            netPeriodImpact: data.currentBalance,
            entriesCount: data.movements.length,
          },
          entries: data.movements.map((m) => ({
            id: m.id,
            createdAt: m.createdAt,
            type: m.type,
            amount: m.amount,
            balanceAfter: m.balanceAfter,
            notes: m.notes,
            orderReference: m.order?.publicReference ?? null,
            campaignTitle: m.order?.campaign?.title ?? null,
            paymentMethod: m.order?.payments?.[0]?.method ?? null,
            orderTotalAmount: m.order?.totalAmount ?? null,
            commissionAmount: m.order?.commissionAmount ?? null,
            createdByName: m.createdBy?.name ?? null,
          })),
        },
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={Wallet}
        title="Mi Caja y Comisiones"
        subtitle={`Comisión base: ${(data.seller.defaultCommissionBps / 100).toFixed(2)}%`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isGeneratingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {isGeneratingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {isGeneratingPdf ? 'Generando PDF...' : 'Descargar PDF'}
            </button>
            <button
              type="button"
              disabled={data.movements.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 active:scale-95 transition dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-3">
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            data.currentBalance < 0
              ? 'border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/30'
              : 'border-blue-200 bg-blue-50/50 dark:border-blue-800/60 dark:bg-blue-950/40'
          }`}
        >
          <p
            className={`text-xs font-bold uppercase ${
              data.currentBalance < 0
                ? 'text-red-700 dark:text-red-300'
                : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {balanceLabel}
          </p>
          <p
            className={`mt-1 text-2xl font-extrabold tabular-nums ${getBalanceTextClass(
              data.currentBalance,
            )}`}
          >
            {formatSignedCRC(data.currentBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Cobros: {formatCRC(data.totalCollections ?? 0)} · Pagos recibidos:{' '}
            {formatCRC(data.totalPayouts ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Ventas confirmadas</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
            {formatCRC(data.confirmedSalesTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {data.confirmedSalesCount} {data.confirmedSalesCount === 1 ? 'pedido' : 'pedidos'} ·
            Efec: {formatCRC(data.confirmedCashTotal ?? 0)} · SINPE:{' '}
            {formatCRC(data.confirmedSinpeTotal ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/40 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
            Comisiones ganadas
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
            {formatCRC(data.confirmedCommissionTotal)}
          </p>
          <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-300/80">
            Acumulado sobre ventas confirmadas
          </p>
        </div>
      </div>

      {/* Filtros de movimientos */}
      <div className="rounded-2xl border bg-white p-4 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Filtrar movimientos
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setTypeFilter('');
                setFromDate('');
                setToDate('');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Tipo de movimiento
            </label>
            <AppSelect
              value={typeFilter}
              onChange={(val) => setTypeFilter(val as SellerMovementType | '')}
              ariaLabel="Tipo de movimiento"
              options={[
                { value: '', label: 'Todos los movimientos' },
                ...Object.entries(MOVEMENT_LABELS).map(([key, label]) => ({
                  value: key,
                  label,
                })),
              ]}
            />
          </div>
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

      <div className="rounded-2xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Movimientos de cuenta corriente
          </h2>
        </div>

        {data.movements.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            {hasFilters
              ? 'No hay movimientos que coincidan con los filtros aplicados.'
              : 'Aún no hay movimientos registrados.'}
          </div>
        ) : (
          <>
            <div className="divide-y sm:hidden dark:divide-slate-800">
              {data.movements.map((m) => (
                <div
                  key={m.id}
                  className={`p-4 space-y-1.5 text-sm ${m.isReversed ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          MOVEMENT_BADGES[m.type] ??
                          'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {MOVEMENT_LABELS[m.type] ?? m.type}
                      </span>
                      {m.isReversed ? (
                        <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Reversado
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap font-bold tabular-nums ${m.isReversed ? 'line-through text-slate-400' : getBalanceTextClass(m.amount)}`}
                    >
                      {formatSignedCRC(m.amount)}
                    </span>
                  </div>
                  {m.order?.publicReference ? (
                    <p className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                      {m.order.publicReference}
                      {m.order.campaign?.title ? ` · ${m.order.campaign.title}` : ''}
                    </p>
                  ) : null}
                  {m.notes ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{m.notes}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{new Date(m.createdAt).toLocaleString('es-CR')}</span>
                    <span
                      className={`tabular-nums whitespace-nowrap font-bold ${getBalanceTextClass(m.balanceAfter)}`}
                    >
                      Saldo: {formatSignedCRC(m.balanceAfter)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Pedido / Detalle</th>
                    <th className="px-4 py-3 text-right">Impacto</th>
                    <th className="px-4 py-3 text-right">Saldo acumulado</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {data.movements.map((m) => (
                    <tr
                      key={m.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${m.isReversed ? 'opacity-65' : ''}`}
                    >
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {new Date(m.createdAt).toLocaleString('es-CR')}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              MOVEMENT_BADGES[m.type] ??
                              'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {MOVEMENT_LABELS[m.type] ?? m.type}
                          </span>
                          {m.isReversed ? (
                            <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              Reversado
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {m.order?.publicReference ? (
                          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 mr-1.5">
                            {m.order.publicReference}
                          </span>
                        ) : null}
                        {m.notes ?? (m.order?.campaign?.title || '—')}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          m.isReversed
                            ? 'line-through text-slate-400'
                            : getBalanceTextClass(m.amount)
                        }`}
                      >
                        {formatSignedCRC(m.amount)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${getBalanceTextClass(
                          m.balanceAfter,
                        )}`}
                      >
                        {formatSignedCRC(m.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <CursorPagination
        page={pagination.page}
        itemCount={data.movements.length}
        hasPrev={pagination.hasPrev}
        hasMore={data.hasMore}
        isFetching={isFetching}
        onPrev={pagination.goPrev}
        onNext={() => pagination.goNext(data.nextCursor)}
        itemLabel="movimientos"
      />

      {ownSettlementsData && ownSettlementsData.settlements.length > 0 && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Liquidaciones cerradas por campaña
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Historial oficial de cierres de caja realizados con la administración.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {ownSettlementsData.settlements.length} registros
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {ownSettlementsData.settlements.map((s) => {
              const statusMeta =
                s.status === 'SETTLED'
                  ? {
                      label: 'Liquidada',
                      cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
                    }
                  : s.status === 'DEFAULTED'
                    ? {
                        label: 'Bloqueada / Incumplimiento',
                        cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
                      }
                    : {
                        label: 'Revertida',
                        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
                      };
              const netDisplay =
                s.status === 'DEFAULTED'
                  ? `Faltante ${formatCRC(s.unpaidAmount)}`
                  : s.settledAmount > 0
                    ? `Entregaste ${formatCRC(s.settledAmount)}`
                    : s.settledAmount < 0
                      ? `Te pagaron ${formatCRC(Math.abs(s.settledAmount))}`
                      : 'Saldo en cero';
              return (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {s.campaign?.title ?? 'Campaña'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(s.settledAt).toLocaleString('es-CR', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        Comisiones ganadas
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCRC(s.commissionEarned)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Cierre neto</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {netDisplay}
                      </span>
                    </div>
                  </div>
                  {s.notes && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-200 pt-2 dark:border-slate-800">
                      {s.notes}
                    </p>
                  )}
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        void downloadSettlementCertificatePdf({
                          campaignTitle: s.campaign?.title ?? 'Campaña',
                          sellerName: data.seller.name,
                          sellerEmail: data.seller.email,
                          status: s.status,
                          settledAt: s.settledAt,
                          settledByName: s.settledBy?.name ?? null,
                          grossSales: s.grossSales,
                          cashSales: s.cashSales,
                          sinpeSales: s.sinpeSales,
                          commissionEarned: s.commissionEarned,
                          netCashToCollect: s.netCashToCollect,
                          priorCollections: s.priorCollections,
                          priorPayouts: s.priorPayouts,
                          settledAmount: s.settledAmount,
                          unpaidAmount: s.unpaidAmount,
                          heldFundAmount: s.heldFundAmount,
                          fundReturnedAmount: s.fundReturnedAmount,
                          notes: s.notes,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      Acta PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
