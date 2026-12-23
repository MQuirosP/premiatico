'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  MoreHorizontal,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DependentPeriodFilter } from '@/components/admin/dependent-period-filter';
import { TableSkeleton } from '@/components/ui/skeleton';
import { downloadSellerLedgerPdf } from '@/lib/seller-ledger-pdf';
import { formatCRC } from '@/lib/utils';
import {
  getAccountingSummaryReportRequest,
  getSellerLedgerReportRequest,
  type SellerLedgerEntry,
} from '@/services/admin';
import { listAdminCampaigns } from '@/services/campaigns';
import { listCommissionMatrixRequest } from '@/services/sellers';

type ReportKind = 'LEDGER' | 'ACCOUNTING' | 'RECONCILIATION';

const MOVEMENT_LABELS: Record<SellerLedgerEntry['type'], string> = {
  OPENING_FUND: 'Fondo de caja asignado',
  FUND_RETURN: 'Devolución de fondo',
  CASH_SALE: 'Venta POS (Efectivo)',
  SINPE_COMMISSION: 'Comisión venta SINPE QR',
  COLLECTION: 'Cobro al vendedor',
  PAYOUT: 'Pago / giro de comisión',
  ORDER_REVERSAL: 'Reversión de pedido',
  ADJUSTMENT: 'Ajuste manual',
};

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  PRIZE: 'Premios',
  MARKETING: 'Publicidad / Marketing',
  OPERATIONAL: 'Operativo / Plataforma',
  OTHER: 'Otros gastos',
};

function formatSignedCRC(amount: number): string {
  if (amount < 0) return `-${formatCRC(Math.abs(amount))}`;
  if (amount > 0) return `+${formatCRC(amount)}`;
  return formatCRC(0);
}

function getSignedBalanceClass(amount: number): string {
  if (amount < 0) return 'text-red-600 dark:text-red-400';
  if (amount > 0) return 'text-blue-700 dark:text-blue-400';
  return 'text-slate-800 dark:text-slate-200';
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

function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const lines = [
    headers.join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsPanel() {
  const [reportKind, setReportKind] = useState<ReportKind>('ACCOUNTING');
  const [sellerId, setSellerId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [expandedLedgerId, setExpandedLedgerId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const { data: commissionMatrix } = useQuery({
    queryKey: ['seller-commission-matrix'],
    queryFn: listCommissionMatrixRequest,
  });

  const { data: campaigns = [] } = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: listAdminCampaigns,
  });

  const sellers = commissionMatrix?.sellers ?? [];

  const { data: ledgerData, isLoading: loadingLedger } = useQuery({
    queryKey: ['admin-report-seller-ledger', sellerId, campaignId, fromDate, toDate],
    queryFn: () =>
      getSellerLedgerReportRequest({
        sellerId,
        campaignId: campaignId || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: reportKind === 'LEDGER' && Boolean(sellerId),
  });

  const { data: accountingData, isLoading: loadingAccounting } = useQuery({
    queryKey: ['admin-report-accounting', campaignId, fromDate, toDate],
    queryFn: () =>
      getAccountingSummaryReportRequest({
        campaignId: campaignId || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      }),
    enabled: reportKind !== 'LEDGER' && Boolean(campaignId),
  });

  const handleExportLedgerCsv = () => {
    if (!ledgerData) return;
    downloadCsv(
      `estado-cuenta-${ledgerData.seller.name.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Fecha',
        'Tipo',
        'Pedido',
        'Campaña',
        'Método Pago',
        'Total Venta',
        'Comisión',
        'Impacto Saldo',
        'Saldo Acumulado',
        'Notas',
        'Registrado por',
      ],
      ledgerData.entries.map((e) => [
        formatCsvDateTime(e.createdAt),
        MOVEMENT_LABELS[e.type] ?? e.type,
        e.orderReference ?? '',
        e.campaignTitle ?? '',
        e.paymentMethod ?? '',
        e.orderTotalAmount ?? '',
        e.commissionAmount ?? '',
        e.amount,
        e.balanceAfter,
        e.notes ?? '',
        e.createdByName ?? 'Sistema',
      ]),
    );
  };

  const handleExportAccountingCsv = () => {
    if (!accountingData) return;
    downloadCsv(
      `conciliacion-contable-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Fecha',
        'Referencia',
        'Campaña',
        'Cliente',
        'Teléfono',
        'Canal',
        'Método',
        'Vendedor',
        'Ref. SINPE',
        'Bruto',
        'Comisión Vendedor',
        'Neto Empresa',
      ],
      accountingData.orders.map((o) => [
        formatCsvDateTime(o.createdAt),
        o.reference,
        o.campaignTitle,
        o.customerName,
        o.customerPhone,
        o.channel,
        o.paymentMethod,
        o.sellerName ?? '',
        o.sinpeReference ?? '',
        o.totalAmount,
        o.sellerCommissionAmount,
        o.netCompanyAmount,
      ]),
    );
  };

  const handleDownloadPdf = async () => {
    if (!ledgerData || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const selectedCampaignTitle = campaignId
        ? campaigns.find((c) => c.id === campaignId)?.title
        : undefined;
      await downloadSellerLedgerPdf({
        ledger: ledgerData,
        campaignTitle: selectedCampaignTitle,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Selector de tipo de reporte */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setReportKind('ACCOUNTING')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              reportKind === 'ACCOUNTING'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Resumen Contable
          </button>
          <button
            type="button"
            onClick={() => setReportKind('RECONCILIATION')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              reportKind === 'RECONCILIATION'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Conciliación de Pedidos y SINPE
          </button>
          <button
            type="button"
            onClick={() => setReportKind('LEDGER')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              reportKind === 'LEDGER'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Estado de Cuenta Vendedor (Kardex)
          </button>
        </div>

        <div className="flex items-center gap-2">
          {reportKind === 'LEDGER' ? (
            <>
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={!ledgerData || isGeneratingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                onClick={handleExportLedgerCsv}
                disabled={!ledgerData || ledgerData.entries.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 active:scale-95 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleExportAccountingCsv}
              disabled={!accountingData || accountingData.orders.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 active:scale-95 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar Conciliación CSV
            </button>
          )}
        </div>
      </div>

      {/* Filtros comunes con dependencia */}
      <div className="print:hidden">
        <DependentPeriodFilter
          sellers={reportKind === 'LEDGER' ? sellers : undefined}
          sellerId={reportKind === 'LEDGER' ? sellerId : ''}
          onSellerChange={reportKind === 'LEDGER' ? setSellerId : undefined}
          sellerPlaceholder="Seleccionar vendedor..."
          campaigns={campaigns}
          campaignId={campaignId}
          onCampaignChange={setCampaignId}
          campaignPlaceholder={
            reportKind === 'LEDGER'
              ? 'Todas las campañas del vendedor'
              : 'Seleccionar campaña...'
          }
          fromDate={fromDate}
          toDate={toDate}
          onFromDateChange={setFromDate}
          onToDateChange={setToDate}
        />
      </div>

      {/* REPORTE 1: KARDEX DE VENDEDOR */}
      {reportKind === 'LEDGER' ? (
        !sellerId ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
            Seleccioná un vendedor para consultar su estado de cuenta detallado y habilitar el filtro de fechas.
          </div>
        ) : loadingLedger ? (
          <TableSkeleton rows={6} columns={6} />
        ) : !ledgerData ? (
          <div className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
            No se encontraron movimientos para este vendedor.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  {ledgerData.isCampaignFiltered ? 'Saldo Global Actual' : 'Saldo Inicial Período'}
                </p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${getSignedBalanceClass(
                    ledgerData.isCampaignFiltered
                      ? ledgerData.seller.globalCurrentBalance
                      : ledgerData.openingBalance,
                  )}`}
                >
                  {formatSignedCRC(
                    ledgerData.isCampaignFiltered
                      ? ledgerData.seller.globalCurrentBalance
                      : ledgerData.openingBalance,
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Comisión base: {(ledgerData.seller.defaultCommissionBps / 100).toFixed(2)}%
                </p>
              </div>

              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  Ventas POS en Período
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCRC(
                    ledgerData.summary.totalCashSales + ledgerData.summary.totalSinpeSales,
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Efectivo: {formatCRC(ledgerData.summary.totalCashSales)} · SINPE:{' '}
                  {formatCRC(ledgerData.summary.totalSinpeSales)}
                </p>
              </div>

              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  Comisiones y Liquidaciones
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCRC(ledgerData.summary.totalCommission)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cobros: {formatCRC(ledgerData.summary.totalCollections)} · Pagos:{' '}
                  {formatCRC(ledgerData.summary.totalPayouts)}
                </p>
              </div>

              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  {ledgerData.isCampaignFiltered ? 'Impacto Neto Campaña' : 'Saldo Final Período'}
                </p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${getSignedBalanceClass(
                    ledgerData.isCampaignFiltered
                      ? ledgerData.summary.netPeriodImpact
                      : ledgerData.closingBalance,
                  )}`}
                >
                  {formatSignedCRC(
                    ledgerData.isCampaignFiltered
                      ? ledgerData.summary.netPeriodImpact
                      : ledgerData.closingBalance,
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {(ledgerData.isCampaignFiltered
                    ? ledgerData.summary.netPeriodImpact
                    : ledgerData.closingBalance) < 0
                    ? 'A favor del vendedor (por pagar)'
                    : (ledgerData.isCampaignFiltered
                          ? ledgerData.summary.netPeriodImpact
                          : ledgerData.closingBalance) > 0
                      ? 'Por recoger al vendedor'
                      : 'Saldo al día'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
              {ledgerData.entries.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Sin movimientos registrados para este vendedor en el período seleccionado.
                </div>
              ) : (
                <>
                  <div className="md:hidden divide-y dark:divide-slate-800">
                    {ledgerData.entries.map((entry) => {
                      const hasExtra = Boolean(
                        entry.notes ||
                          entry.createdByName ||
                          entry.orderReference ||
                          entry.orderTotalAmount != null,
                      );
                      const isExpanded = expandedLedgerId === entry.id;
                      return (
                        <div key={entry.id} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {MOVEMENT_LABELS[entry.type] ?? entry.type}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {new Date(entry.createdAt).toLocaleDateString('es-CR')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right">
                                <p
                                  className={`text-xs font-bold tabular-nums ${getSignedBalanceClass(
                                    entry.amount,
                                  )}`}
                                >
                                  {formatSignedCRC(entry.amount)}
                                </p>
                                <p
                                  className={`text-[11px] font-medium tabular-nums ${getSignedBalanceClass(
                                    entry.balanceAfter,
                                  )}`}
                                >
                                  Saldo: {formatSignedCRC(entry.balanceAfter)}
                                </p>
                              </div>
                              {hasExtra ? (
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  aria-label="Ver detalle del movimiento"
                                  onClick={() =>
                                    setExpandedLedgerId((prev) =>
                                      prev === entry.id ? null : entry.id,
                                    )
                                  }
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                    isExpanded
                                      ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              ) : null}
                            </div>
                          </div>

                          {hasExtra ? (
                            <div
                              aria-hidden={!isExpanded}
                              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                                isExpanded
                                  ? 'grid-rows-[1fr] opacity-100'
                                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                              }`}
                            >
                              <div className="overflow-hidden">
                                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1.5 dark:bg-slate-800/50 dark:border-slate-700/70">
                                  <p className="text-[11px] text-slate-500">
                                    {new Date(entry.createdAt).toLocaleString('es-CR')}
                                  </p>
                                  {entry.orderReference ? (
                                    <p className="text-slate-700 dark:text-slate-200">
                                      <span className="font-mono font-semibold">
                                        {entry.orderReference}
                                      </span>
                                      {entry.campaignTitle ? ` · ${entry.campaignTitle}` : ''}
                                    </p>
                                  ) : null}
                                  {entry.orderTotalAmount != null ? (
                                    <div className="flex flex-wrap gap-3 text-[11px]">
                                      <span className="text-slate-600 dark:text-slate-300">
                                        Venta: <strong>{formatCRC(entry.orderTotalAmount)}</strong>
                                      </span>
                                      {entry.commissionAmount != null ? (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          Comisión: <strong>{formatCRC(entry.commissionAmount)}</strong>
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                  {entry.notes ? (
                                    <p className="text-[11px] text-slate-600 dark:text-slate-300 break-words">
                                      {entry.notes}
                                    </p>
                                  ) : null}
                                  {entry.createdByName ? (
                                    <p className="text-[11px] text-slate-400">
                                      Por: {entry.createdByName}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:border-slate-800">
                      <tr>
                        <th className="px-4 py-3">Fecha</th>
                        <th className="px-4 py-3">Movimiento</th>
                        <th className="px-4 py-3">Pedido / Campaña</th>
                        <th className="px-4 py-3 text-right">Venta / Com.</th>
                        <th className="px-4 py-3 text-right">Impacto</th>
                        <th className="px-4 py-3 text-right">Saldo Acumulado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-800">
                      {ledgerData.entries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {new Date(entry.createdAt).toLocaleString('es-CR')}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {MOVEMENT_LABELS[entry.type] ?? entry.type}
                            </p>
                            {entry.notes ? (
                              <p className="text-[11px] text-slate-500">{entry.notes}</p>
                            ) : null}
                            {entry.createdByName ? (
                              <p className="text-[11px] text-slate-400">
                                Por: {entry.createdByName}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {entry.orderReference ? (
                              <div>
                                <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                                  {entry.orderReference}
                                </span>
                                {entry.campaignTitle ? (
                                  <p className="text-[11px] text-slate-500">
                                    {entry.campaignTitle}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">
                            {entry.orderTotalAmount != null ? (
                              <div>
                                <p>{formatCRC(entry.orderTotalAmount)}</p>
                                {entry.commissionAmount != null ? (
                                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                    Com: {formatCRC(entry.commissionAmount)}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 text-right text-xs font-bold tabular-nums whitespace-nowrap ${getSignedBalanceClass(
                              entry.amount,
                            )}`}
                          >
                            {formatSignedCRC(entry.amount)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right text-xs font-bold tabular-nums whitespace-nowrap ${getSignedBalanceClass(
                              entry.balanceAfter,
                            )}`}
                          >
                            {formatSignedCRC(entry.balanceAfter)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )
      ) : !campaignId ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          Seleccioná una campaña arriba para generar el reporte contable o de conciliación SINPE y habilitar el rango de fechas.
        </div>
      ) : loadingAccounting ? (
        <TableSkeleton rows={6} columns={5} />
      ) : !accountingData ? null : reportKind === 'ACCOUNTING' ? (
        /* REPORTE 2: RESUMEN CONTABLE */
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-bold uppercase text-slate-400">Ingresos Brutos</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCRC(accountingData.summary.totalGross)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {accountingData.summary.ordersCount} pedidos confirmados
              </p>
            </div>
            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-bold uppercase text-slate-400">Comisiones Vendedores</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                -{formatCRC(accountingData.summary.totalCommissions)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Deducción sobre ventas POS</p>
            </div>
            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-bold uppercase text-slate-400">Gastos Registrados</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                -{formatCRC(accountingData.summary.totalExpenses)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {accountingData.expenses.length} movimientos de gasto
              </p>
            </div>
            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-bold uppercase text-slate-400">
                Utilidad Neta Contable
              </p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  accountingData.summary.netProfit < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatCRC(accountingData.summary.netProfit)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Bruto menos comisiones y gastos</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                Desglose por Canal y Medio de Pago
              </h3>
              <div className="sm:hidden divide-y dark:divide-slate-800">
                {[
                  {
                    label: 'Web (SINPE Móvil)',
                    count: accountingData.channelBreakdown.webSinpe.count,
                    gross: accountingData.channelBreakdown.webSinpe.gross,
                    commission: 0,
                  },
                  {
                    label: 'Vendedores (Efectivo)',
                    count: accountingData.channelBreakdown.sellerCash.count,
                    gross: accountingData.channelBreakdown.sellerCash.gross,
                    commission: accountingData.channelBreakdown.sellerCash.commission,
                  },
                  {
                    label: 'Vendedores (SINPE QR)',
                    count: accountingData.channelBreakdown.sellerSinpe.count,
                    gross: accountingData.channelBreakdown.sellerSinpe.gross,
                    commission: accountingData.channelBreakdown.sellerSinpe.commission,
                  },
                  {
                    label: 'Aliados / Partner',
                    count: accountingData.channelBreakdown.partner.count,
                    gross: accountingData.channelBreakdown.partner.gross,
                    commission: 0,
                  },
                ].map((ch) => (
                  <div key={ch.label} className="py-2.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {ch.label}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {ch.count} {ch.count === 1 ? 'pedido' : 'pedidos'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        Bruto:{' '}
                        <strong className="text-slate-900 dark:text-slate-100">
                          {formatCRC(ch.gross)}
                        </strong>
                      </span>
                      <span
                        className={
                          ch.commission > 0
                            ? 'text-amber-700 dark:text-amber-400 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        Comisión: {formatCRC(ch.commission)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 pr-2">Canal / Medio</th>
                      <th className="py-2 px-2 text-right">Pedidos</th>
                      <th className="py-2 px-2 text-right">Bruto</th>
                      <th className="py-2 pl-2 text-right">Comisión</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                    <tr>
                      <td className="py-2.5 pr-2 font-medium">Web (SINPE Móvil)</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        {accountingData.channelBreakdown.webSinpe.count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                        {formatCRC(accountingData.channelBreakdown.webSinpe.gross)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-slate-400">₡0</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2 font-medium">Vendedores (Efectivo)</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        {accountingData.channelBreakdown.sellerCash.count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                        {formatCRC(accountingData.channelBreakdown.sellerCash.gross)}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-amber-700">
                        {formatCRC(accountingData.channelBreakdown.sellerCash.commission)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2 font-medium">Vendedores (SINPE QR)</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        {accountingData.channelBreakdown.sellerSinpe.count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                        {formatCRC(accountingData.channelBreakdown.sellerSinpe.gross)}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-amber-700">
                        {formatCRC(accountingData.channelBreakdown.sellerSinpe.commission)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-2 font-medium">Aliados / Partner</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        {accountingData.channelBreakdown.partner.count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold tabular-nums">
                        {formatCRC(accountingData.channelBreakdown.partner.gross)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-slate-400">₡0</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                Gastos por Categoría
              </h3>
              <div className="sm:hidden divide-y dark:divide-slate-800">
                {Object.entries(accountingData.expensesByCategory).map(([cat, info]) => (
                  <div
                    key={cat}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {EXPENSE_CATEGORY_LABELS[cat] ?? cat}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {info.count} {info.count === 1 ? 'registro' : 'registros'}
                      </p>
                    </div>
                    <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                      {formatCRC(info.total)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 pr-2">Categoría</th>
                      <th className="py-2 px-2 text-right">Registros</th>
                      <th className="py-2 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-800">
                    {Object.entries(accountingData.expensesByCategory).map(([cat, info]) => (
                      <tr key={cat}>
                        <td className="py-2.5 pr-2 font-medium">
                          {EXPENSE_CATEGORY_LABELS[cat] ?? cat}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">{info.count}</td>
                        <td className="py-2.5 pl-2 text-right font-semibold tabular-nums text-rose-600">
                          {formatCRC(info.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* REPORTE 3: CONCILIACIÓN DE PEDIDOS Y SINPE */
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          {accountingData.orders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No hay pedidos confirmados en el período seleccionado.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y dark:divide-slate-800">
                {accountingData.orders.map((o) => {
                  const isExpanded = expandedOrderId === o.id;
                  return (
                    <div key={o.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                              {o.reference}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {o.paymentMethod}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 truncate">
                            {o.customerName}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <p className="text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCRC(o.netCompanyAmount)}
                            </p>
                            <p className="text-[10px] text-slate-400">Neto empresa</p>
                          </div>
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label="Ver detalle de conciliación"
                            onClick={() =>
                              setExpandedOrderId((prev) => (prev === o.id ? null : o.id))
                            }
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              isExpanded
                                ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div
                        aria-hidden={!isExpanded}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                          isExpanded
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1.5 dark:bg-slate-800/50 dark:border-slate-700/70">
                            <p className="text-[11px] text-slate-500">
                              {new Date(o.createdAt).toLocaleString('es-CR')}
                            </p>
                            <p className="font-medium text-slate-800 dark:text-slate-100">
                              {o.campaignTitle}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              Tel: {o.customerPhone} · Canal: <strong>{o.channel}</strong>
                              {o.sellerName ? ` · ${o.sellerName}` : ''}
                            </p>
                            {o.sinpeReference ? (
                              <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                Ref. SINPE: {o.sinpeReference}
                              </p>
                            ) : null}
                            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px]">
                              <div>
                                <span className="text-slate-500">Bruto: </span>
                                <strong className="tabular-nums text-slate-800 dark:text-slate-100">
                                  {formatCRC(o.totalAmount)}
                                </strong>
                              </div>
                              <div className="text-right">
                                <span className="text-slate-500">Comisión: </span>
                                <strong className="tabular-nums text-amber-700 dark:text-amber-400">
                                  {o.sellerCommissionAmount > 0
                                    ? `-${formatCRC(o.sellerCommissionAmount)}`
                                    : '₡0'}
                                </strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b uppercase text-slate-500 dark:bg-slate-800/60 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Referencia</th>
                    <th className="px-4 py-3">Campaña / Cliente</th>
                    <th className="px-4 py-3">Canal / Vendedor</th>
                    <th className="px-4 py-3">Medio / Ref. SINPE</th>
                    <th className="px-4 py-3 text-right">Bruto</th>
                    <th className="px-4 py-3 text-right">Comisión</th>
                    <th className="px-4 py-3 text-right">Neto Empresa</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {accountingData.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {new Date(o.createdAt).toLocaleString('es-CR')}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-800 dark:text-slate-100">
                        {o.reference}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {o.campaignTitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {o.customerName} · {o.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{o.channel}</p>
                        {o.sellerName ? (
                          <p className="text-[11px] text-slate-500">{o.sellerName}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium">{o.paymentMethod}</span>
                        {o.sinpeReference ? (
                          <p className="font-mono text-[11px] text-slate-500">
                            SINPE: {o.sinpeReference}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCRC(o.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-700">
                        {o.sellerCommissionAmount > 0
                          ? `-${formatCRC(o.sellerCommissionAmount)}`
                          : '₡0'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCRC(o.netCompanyAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
