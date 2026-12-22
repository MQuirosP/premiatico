'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AppSelect } from '@/components/ui/app-select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import {
  getCampaignSettlementSummaryRequest,
  reverseSellerCampaignSettlementRequest,
  settleSellerCampaignRequest,
  type CampaignSellerSettlementRowStatus,
  type CampaignSettlementSummaryRow,
} from '@/services/sellers';

interface SellerSettlementsPanelProps {
  campaigns: Array<{ id: string; title: string; slug: string; status: string }>;
  onFeedback: (msg: { type: 'ok' | 'err'; text: string }) => void;
}

const ROW_STATUS_META: Record<
  CampaignSellerSettlementRowStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'Pendiente',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  BALANCED: {
    label: 'Al día',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  SETTLED: {
    label: 'Liquidada',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  REOPENED: {
    label: 'Con mov. posteriores',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  DEFAULTED: {
    label: 'Impago / Bloqueado',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
  },
  RECOVERED: {
    label: 'Saldo recuperado',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
  },
  NO_ACTIVITY: {
    label: 'Sin actividad',
    badgeClass: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  },
};

function formatSignedBalance(amount: number) {
  if (amount > 0) return `+${formatCRC(amount)}`;
  if (amount < 0) return `-${formatCRC(Math.abs(amount))}`;
  return formatCRC(0);
}

export function SellerSettlementsPanel({ campaigns, onFeedback }: SellerSettlementsPanelProps) {
  const queryClient = useQueryClient();
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [actionModal, setActionModal] = useState<{
    mode: 'SETTLE' | 'DEFAULT_BLOCK';
    row: CampaignSettlementSummaryRow;
  } | null>(null);
  const [includeFundReturn, setIncludeFundReturn] = useState(false);
  const [actionNotes, setActionNotes] = useState('');
  const [reverseTarget, setReverseTarget] = useState<CampaignSettlementSummaryRow | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCampaignId || campaigns.length === 0) return;
    const preferred =
      campaigns.find((c) => c.status === 'CLOSED') ??
      campaigns.find((c) => c.status === 'COMPLETED') ??
      campaigns[0];
    if (preferred) setSelectedCampaignId(preferred.id);
  }, [campaigns, selectedCampaignId]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-seller-settlements', selectedCampaignId],
    queryFn: () => getCampaignSettlementSummaryRequest(selectedCampaignId),
    enabled: Boolean(selectedCampaignId),
  });

  const settleMutation = useMutation({
    mutationFn: () =>
      settleSellerCampaignRequest({
        campaignId: selectedCampaignId,
        sellerId: actionModal!.row.seller.id,
        mode: actionModal!.mode,
        includeFundReturn: actionModal!.mode === 'SETTLE' ? includeFundReturn : false,
        notes: actionNotes.trim() || undefined,
      }),
    onSuccess: () => {
      const wasDefault = actionModal?.mode === 'DEFAULT_BLOCK';
      const wasPreviouslyDefaulted = actionModal?.row.rowStatus === 'DEFAULTED';
      const sellerInactive = actionModal ? !actionModal.row.seller.isActive : false;
      onFeedback({
        type: 'ok',
        text: wasDefault
          ? 'Vendedor bloqueado y deuda registrada en estado impago.'
          : wasPreviouslyDefaulted && sellerInactive
            ? 'Liquidación de recuperación registrada. Recordá reactivar al vendedor desde Usuarios si corresponde.'
            : 'Liquidación de campaña registrada correctamente.',
      });
      setModalError(null);
      setActionModal(null);
      setActionNotes('');
      setIncludeFundReturn(false);
      void queryClient.invalidateQueries({
        queryKey: ['admin-seller-settlements', selectedCampaignId],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-report'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-account'] });
    },
    onError: (err) => {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo procesar la liquidación',
      );
    },
  });

  const reverseMutation = useMutation({
    mutationFn: () =>
      reverseSellerCampaignSettlementRequest(
        reverseTarget!.activeSettlement!.id,
        reverseReason.trim() || undefined,
      ),
    onSuccess: () => {
      const wasDefaulted =
        reverseTarget?.activeSettlement?.status === 'DEFAULTED' &&
        !reverseTarget.seller.isActive;
      onFeedback({
        type: 'ok',
        text: wasDefaulted
          ? 'Liquidación reversada. El vendedor sigue inactivo; reactivalo desde Usuarios si corresponde.'
          : 'Liquidación reversada correctamente.',
      });
      setModalError(null);
      setReverseTarget(null);
      setReverseReason('');
      void queryClient.invalidateQueries({
        queryKey: ['admin-seller-settlements', selectedCampaignId],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-report'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-account'] });
    },
    onError: (err) => {
      setModalError(
        err instanceof ApiError ? err.message : 'No se pudo reversar la liquidación',
      );
    },
  });

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'Vendedor',
      'Estado Cuenta',
      'Pedidos Confirmados',
      'Bruto CRC',
      'Efectivo CRC',
      'SINPE CRC',
      'Comisión CRC',
      'Abonos/Cobros Previos',
      'Pagos/Giros Previos',
      'Saldo Campaña CRC',
      'Estado Liquidación',
      'Fondo Caja CRC',
    ];
    const escapeCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escapeCell).join(','),
      ...data.rows.map((r) =>
        [
          r.seller.name,
          r.seller.isActive ? 'Activo' : 'Bloqueado',
          r.confirmedOrdersCount,
          r.grossSales,
          r.cashSales,
          r.sinpeSales,
          r.commissionEarned,
          r.priorCollections,
          r.priorPayouts,
          r.netCampaignBalance,
          ROW_STATUS_META[r.rowStatus].label,
          r.seller.cashFundAmount,
        ]
          .map(escapeCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `liquidacion-${data.campaign.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border bg-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="w-full sm:max-w-sm">
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
            Campaña a liquidar
          </label>
          <AppSelect
            value={selectedCampaignId}
            onChange={setSelectedCampaignId}
            ariaLabel="Seleccionar campaña para liquidación"
            searchable={campaigns.length > 5}
            searchPlaceholder="Buscar campaña..."
            options={campaigns.map((c) => {
              const statusLabel =
                c.status === 'COMPLETED'
                  ? 'Completada'
                  : c.status === 'CLOSED'
                    ? 'Cerrada'
                    : c.status === 'ACTIVE'
                      ? 'Activa'
                      : c.status === 'PAUSED'
                        ? 'Pausada'
                        : c.status === 'DRAFT'
                          ? 'Borrador'
                          : c.status;
              return {
                value: c.id,
                label: `${c.title} (${statusLabel})`,
              };
            })}
          />
        </div>
        {data ? (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        ) : null}
      </div>

      {data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Vendido (vendedores)
            </span>
            <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {formatCRC(data.totals.grossSales)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Comisiones: {formatCRC(data.totals.commissionEarned)}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Pendiente por cobrar
            </span>
            <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
              {formatCRC(data.totals.pendingCollect)}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Pendiente por pagar
            </span>
            <p className="text-xl font-extrabold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
              {formatCRC(data.totals.pendingPayout)}
            </p>
          </div>
          <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Estado del cierre
            </span>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1.5">
              {data.totals.settledCount} liquidados · {data.totals.pendingCount} pendientes
            </p>
            {data.totals.defaultedCount > 0 ? (
              <p className="text-xs font-bold text-red-600 dark:text-red-400 mt-0.5">
                {data.totals.defaultedCount} bloqueado(s) por impago
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : !data || data.rows.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No hay vendedores con actividad en esta campaña.
        </div>
      ) : (
        <div className="rounded-2xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          {/* Móvil */}
          <div className="divide-y sm:hidden dark:divide-slate-800">
            {data.rows.map((r) => {
              const meta = ROW_STATUS_META[r.rowStatus];
              const canSettle = r.rowStatus !== 'SETTLED' && r.rowStatus !== 'DEFAULTED';
              const canBlock = r.rowStatus !== 'DEFAULTED' && r.seller.isActive;
              const canReverse = Boolean(r.activeSettlement);

              return (
                <div key={r.seller.id} className="p-4 space-y-2.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                        {r.seller.name}
                      </p>
                      {!r.seller.isActive ? (
                        <span className="text-[10px] font-bold uppercase text-red-600 dark:text-red-400">
                          Cuenta bloqueada
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>Efectivo: {formatCRC(r.cashSales)}</span>
                    <span>SINPE: {formatCRC(r.sinpeSales)}</span>
                    <span>Comisión: {formatCRC(r.commissionEarned)}</span>
                    <span>
                      Abonos: {formatCRC(r.priorCollections + r.priorPayouts)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[11px] text-slate-500 block">Saldo campaña</span>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          r.netCampaignBalance > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.netCampaignBalance < 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatSignedBalance(r.netCampaignBalance)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {canSettle ? (
                        <ActionIconButton
                          label="Liquidar campaña"
                          tone="emerald"
                          onClick={() => {
                            setIncludeFundReturn(false);
                            setActionNotes('');
                            setActionModal({ mode: 'SETTLE', row: r });
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </ActionIconButton>
                      ) : null}
                      {canBlock ? (
                        <ActionIconButton
                          label="Bloquear por impago / faltante"
                          tone="red"
                          onClick={() => {
                            setIncludeFundReturn(false);
                            setActionNotes('');
                            setActionModal({ mode: 'DEFAULT_BLOCK', row: r });
                          }}
                        >
                          <Ban className="h-4 w-4" />
                        </ActionIconButton>
                      ) : null}
                      {canReverse ? (
                        <ActionIconButton
                          label="Reversar liquidación"
                          tone="slate"
                          onClick={() => {
                            setReverseReason('');
                            setReverseTarget(r);
                          }}
                        >
                          <RotateCcw className="h-4 w-4" />
                        </ActionIconButton>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Vendedor</th>
                  <th className="px-4 py-3 text-right">Efectivo</th>
                  <th className="px-4 py-3 text-right">SINPE QR</th>
                  <th className="px-4 py-3 text-right">Comisión</th>
                  <th className="px-4 py-3 text-right">Abonos prev.</th>
                  <th className="px-4 py-3 text-right">Saldo campaña</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {data.rows.map((r) => {
                  const meta = ROW_STATUS_META[r.rowStatus];
                  const canSettle = r.rowStatus !== 'SETTLED' && r.rowStatus !== 'DEFAULTED';
                  const canBlock = r.rowStatus !== 'DEFAULTED' && r.seller.isActive;
                  const canReverse = Boolean(r.activeSettlement);

                  return (
                    <tr
                      key={r.seller.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {r.seller.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {r.confirmedOrdersCount} conf.
                          {r.pendingOrdersCount > 0
                            ? ` · ${r.pendingOrdersCount} pend.`
                            : ''}
                          {!r.seller.isActive ? ' · Bloqueado' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCRC(r.cashSales)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCRC(r.sinpeSales)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                        {formatCRC(r.commissionEarned)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                        {formatCRC(r.priorCollections + r.priorPayouts)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          r.netCampaignBalance > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.netCampaignBalance < 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatSignedBalance(r.netCampaignBalance)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {canSettle ? (
                            <ActionIconButton
                              label="Liquidar campaña"
                              tone="emerald"
                              onClick={() => {
                                setIncludeFundReturn(false);
                                setActionNotes('');
                                setModalError(null);
                                setActionModal({ mode: 'SETTLE', row: r });
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </ActionIconButton>
                          ) : null}
                          {canBlock ? (
                            <ActionIconButton
                              label="Bloquear por impago / faltante"
                              tone="red"
                              onClick={() => {
                                setIncludeFundReturn(false);
                                setActionNotes('');
                                setModalError(null);
                                setActionModal({ mode: 'DEFAULT_BLOCK', row: r });
                              }}
                            >
                              <Ban className="h-4 w-4" />
                            </ActionIconButton>
                          ) : null}
                          {canReverse ? (
                            <ActionIconButton
                              label="Reversar liquidación"
                              tone="slate"
                              onClick={() => {
                                setReverseReason('');
                                setModalError(null);
                                setReverseTarget(r);
                              }}
                            >
                              <RotateCcw className="h-4 w-4" />
                            </ActionIconButton>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Liquidar / Bloquear */}
      {actionModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-2xl space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {actionModal.mode === 'DEFAULT_BLOCK' ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {actionModal.mode === 'DEFAULT_BLOCK'
                      ? 'Bloquear por impago / faltante'
                      : 'Liquidación definitiva de campaña'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {actionModal.row.seller.name} · {data?.campaign.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionModal.mode === 'DEFAULT_BLOCK' ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 space-y-1 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200">
                <p className="font-bold inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Esta acción desactivará la cuenta del vendedor de inmediato.
                </p>
                <p>
                  No se registrará un cobro falso en caja; quedará documentada la deuda pendiente de{' '}
                  <strong>{formatSignedBalance(actionModal.row.netCampaignBalance)}</strong>
                  {actionModal.row.seller.cashFundAmount > 0
                    ? ` más ${formatCRC(actionModal.row.seller.cashFundAmount)} de fondo de caja retenido.`
                    : '.'}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex justify-between">
                  <span className="text-slate-500">Saldo neto de la campaña:</span>
                  <strong className="tabular-nums text-slate-900 dark:text-slate-100">
                    {formatSignedBalance(actionModal.row.netCampaignBalance)}
                  </strong>
                </div>
                <p className="text-[11px] text-slate-500">
                  {actionModal.row.netCampaignBalance > 0
                    ? `Se registrará un cobro (COLLECTION) por ${formatCRC(actionModal.row.netCampaignBalance)}.`
                    : actionModal.row.netCampaignBalance < 0
                      ? `Se registrará un pago/giro (PAYOUT) por ${formatCRC(Math.abs(actionModal.row.netCampaignBalance))}.`
                      : 'El saldo de esta campaña ya está en ₡0; se emitirá el acta de cierre.'}
                </p>
                {actionModal.row.pendingOrdersCount > 0 ? (
                  <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                    Atención: tiene {actionModal.row.pendingOrdersCount} pedido(s) pendiente(s) en esta campaña.
                  </p>
                ) : null}
              </div>
            )}

            {actionModal.mode === 'SETTLE' && actionModal.row.seller.cashFundAmount > 0 ? (
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs cursor-pointer dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={includeFundReturn}
                  onChange={(e) => setIncludeFundReturn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blue-600 shrink-0"
                />
                <span>
                  <strong className="block text-slate-900 dark:text-slate-100">
                    Incluir devolución de fondo de caja ({formatCRC(actionModal.row.seller.cashFundAmount)})
                  </strong>
                  <span className="text-slate-500">
                    Marcá esta opción solo si el vendedor devuelve el fondo operativo y no continúa.
                  </span>
                </span>
              </label>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {actionModal.mode === 'DEFAULT_BLOCK'
                  ? 'Motivo del bloqueo / faltante *'
                  : 'Notas / referencia de transferencia (opcional)'}
              </label>
              <input
                type="text"
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder={
                  actionModal.mode === 'DEFAULT_BLOCK'
                    ? 'Ej. Faltante de efectivo no entregado al cierre'
                    : 'Ej. SINPE #459201 · Liquidación final'
                }
                className="w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            {modalError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                {modalError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setActionModal(null);
                }}
                className="rounded-xl border px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  settleMutation.isPending ||
                  (actionModal.mode === 'DEFAULT_BLOCK' && actionNotes.trim().length < 5)
                }
                onClick={() => {
                  setModalError(null);
                  settleMutation.mutate();
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  actionModal.mode === 'DEFAULT_BLOCK'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {settleMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {actionModal.mode === 'DEFAULT_BLOCK' ? 'Confirmar bloqueo' : 'Confirmar liquidación'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Reversar Liquidación */}
      {reverseTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-2xl space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Reversar liquidación de {reverseTarget.seller.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Se revertirá el movimiento contable asociado y la campaña volverá a estado pendiente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motivo del reverso (opcional)
              </label>
              <input
                type="text"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Ej. Error al seleccionar devolución de fondo"
                className="w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>
            {modalError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                {modalError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setReverseTarget(null);
                }}
                className="rounded-xl border px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={reverseMutation.isPending}
                onClick={() => {
                  setModalError(null);
                  reverseMutation.mutate();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {reverseMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Confirmar reverso
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
