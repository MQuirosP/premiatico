'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Info,
  Loader2,
  Percent,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DependentPeriodFilter } from '@/components/admin/dependent-period-filter';
import { SellerSettlementsPanel } from '@/components/admin/seller-settlements-panel';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AdminModal } from '@/components/ui/admin-modal';
import { AppSelect } from '@/components/ui/app-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PercentStepper } from '@/components/ui/percent-stepper';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import { updateAdminUserRequest } from '@/services/admin-users';
import { listAdminCampaigns } from '@/services/campaigns';
import {
  createSellerMovementRequest,
  deleteCampaignCommissionRequest,
  getAdminSellerAccountRequest,
  getSellersReportRequest,
  listCommissionMatrixRequest,
  reverseSellerMovementRequest,
  upsertCampaignCommissionRequest,
  type SellerAccountMovementRecord,
  type SellerMovementType,
} from '@/services/sellers';

type TabKey = 'reports' | 'cash' | 'commissions';

const MOVEMENT_LABELS: Record<SellerMovementType, string> = {
  OPENING_FUND: 'Fondo de caja asignado',
  FUND_RETURN: 'Devolución de fondo',
  CASH_SALE: 'Venta en efectivo (neto)',
  SINPE_COMMISSION: 'Comisión SINPE QR acreditada',
  COLLECTION: 'Cobro al vendedor',
  PAYOUT: 'Pago / giro al vendedor',
  ORDER_REVERSAL: 'Reverso por anulación',
  ADJUSTMENT: 'Ajuste manual',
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

function isReversibleManualMovement(
  m: SellerAccountMovementRecord,
  allMovements: SellerAccountMovementRecord[],
): boolean {
  if (m.isReversed) return false;
  const manualTypes = new Set<SellerMovementType>([
    'COLLECTION',
    'PAYOUT',
    'OPENING_FUND',
    'FUND_RETURN',
    'ADJUSTMENT',
  ]);
  if (!manualTypes.has(m.type)) return false;
  if (m.notes?.includes('[REF:')) return false;
  return !allMovements.some((other) => other.notes?.includes(`[REF:${m.id}]`));
}

function AdminVendedoresInner() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const sellerIdParam = searchParams.get('sellerId');
  const actionParam = searchParams.get('action');
  const campaignIdParam = searchParams.get('campaignId') ?? undefined;

  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>(
    tabParam === 'cash' || tabParam === 'settlements'
      ? 'cash'
      : tabParam === 'commissions'
        ? 'commissions'
        : 'reports',
  );
  const [cashSubTab, setCashSubTab] = useState<'account' | 'settlements'>(
    tabParam === 'settlements' ? 'settlements' : 'account',
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Report filters
  const [campaignFilter, setCampaignFilter] = useState('');
  const [sellerFilter, setSellerFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Cash management state
  const [selectedSellerId, setSelectedSellerId] = useState(sellerIdParam ?? '');
  const pendingPrefillRef = useRef(
    Boolean(sellerIdParam && (actionParam === 'COLLECTION' || actionParam === 'PAYOUT')),
  );
  const cashPagination = useCursorPagination();

  useEffect(() => {
    cashPagination.reset();
  }, [selectedSellerId, cashPagination.reset]);
  const [movementType, setMovementType] = useState<
    'COLLECTION' | 'PAYOUT' | 'OPENING_FUND' | 'FUND_RETURN' | 'ADJUSTMENT'
  >(actionParam === 'PAYOUT' ? 'PAYOUT' : 'COLLECTION');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementCampaignId, setMovementCampaignId] = useState('');
  const [movementNotes, setMovementNotes] = useState('');
  const [movementToReverse, setMovementToReverse] = useState<SellerAccountMovementRecord | null>(
    null,
  );
  const [reverseReason, setReverseReason] = useState('');
  const [reverseModalError, setReverseModalError] = useState<string | null>(null);
  const lastInitializedSellerRef = useRef<string>('');
  const [overrideToDelete, setOverrideToDelete] = useState<{
    sId: string;
    cId: string;
    sellerName: string;
    campaignTitle: string;
  } | null>(null);

  // Commission state
  const [overrideSellerId, setOverrideSellerId] = useState('');
  const [overrideCampaignId, setOverrideCampaignId] = useState('');
  const [overridePercent, setOverridePercent] = useState('12');
  const [commissionSearch, setCommissionSearch] = useState('');

  const { data: matrix, isLoading: matrixLoading } = useQuery({
    queryKey: ['admin-sellers-commissions'],
    queryFn: listCommissionMatrixRequest,
  });

  const { data: allAdminCampaigns } = useQuery({
    queryKey: ['admin-campaigns-for-sellers'],
    queryFn: listAdminCampaigns,
  });

  const sellers = matrix?.sellers ?? [];
  const campaigns = matrix?.campaigns ?? [];
  const operationalCampaigns = (allAdminCampaigns ?? campaigns).filter(
    (c) => c.status !== 'CANCELLED',
  );

  useEffect(() => {
    const firstSeller = sellers[0];
    if (firstSeller && !overrideSellerId) {
      setOverrideSellerId(firstSeller.id);
    }
  }, [sellers, overrideSellerId]);

  useEffect(() => {
    const firstCampaign = campaigns[0];
    if (firstCampaign && !overrideCampaignId) {
      setOverrideCampaignId(firstCampaign.id);
    }
  }, [campaigns, overrideCampaignId]);

  const hasReportContext = Boolean(campaignFilter || sellerFilter);

  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ['admin-sellers-report', campaignFilter, sellerFilter, fromDate, toDate],
    queryFn: () =>
      getSellersReportRequest({
        ...(campaignFilter ? { campaignId: campaignFilter } : {}),
        ...(sellerFilter ? { sellerId: sellerFilter } : {}),
        ...(fromDate ? { from: fromDate } : {}),
        ...(toDate ? { to: toDate } : {}),
      }),
    enabled: activeTab === 'reports' && hasReportContext,
  });

  const { data: selectedAccount, isLoading: accountLoading, isFetching: accountFetching } = useQuery({
    queryKey: ['admin-seller-account', selectedSellerId, cashPagination.currentCursor],
    queryFn: () =>
      getAdminSellerAccountRequest(selectedSellerId, {
        limit: 20,
        cursor: cashPagination.currentCursor,
      }),
    enabled: Boolean(selectedSellerId) && activeTab === 'cash',
  });

  useEffect(() => {
    if (!selectedAccount) return;
    if (pendingPrefillRef.current && selectedAccount.currentBalance !== 0) {
      pendingPrefillRef.current = false;
      lastInitializedSellerRef.current = selectedAccount.seller.id;
      setMovementType(selectedAccount.currentBalance > 0 ? 'COLLECTION' : 'PAYOUT');
      setMovementAmount(String(Math.abs(selectedAccount.currentBalance)));
      return;
    }
    if (lastInitializedSellerRef.current !== selectedAccount.seller.id) {
      lastInitializedSellerRef.current = selectedAccount.seller.id;
      if (selectedAccount.currentBalance !== 0) {
        setMovementType(selectedAccount.currentBalance > 0 ? 'COLLECTION' : 'PAYOUT');
      }
    }
  }, [selectedAccount]);

  const openSellerCashAction = (sellerId: string, balance: number) => {
    setSelectedSellerId(sellerId);
    setActiveTab('cash');
    setCashSubTab('account');
    if (balance !== 0) {
      setMovementType(balance > 0 ? 'COLLECTION' : 'PAYOUT');
      setMovementAmount(String(Math.abs(balance)));
      pendingPrefillRef.current = true;
    } else {
      setMovementAmount('');
      pendingPrefillRef.current = false;
    }
  };

  const movementMutation = useMutation({
    mutationFn: () =>
      createSellerMovementRequest(selectedSellerId, {
        type: movementType,
        amount: Number.parseInt(movementAmount, 10),
        campaignId: movementCampaignId || undefined,
        notes: movementNotes.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Movimiento registrado correctamente.' });
      setMovementAmount('');
      setMovementNotes('');
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-account', selectedSellerId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-report'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-settlements'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No se pudo registrar el movimiento',
      });
    },
  });

  const reverseMutation = useMutation({
    mutationFn: () =>
      reverseSellerMovementRequest(
        selectedSellerId,
        movementToReverse!.id,
        reverseReason.trim() || undefined,
      ),
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Movimiento reversado correctamente.' });
      setMovementToReverse(null);
      setReverseReason('');
      setReverseModalError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-account', selectedSellerId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-report'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-settlements'] });
    },
    onError: (err) => {
      setReverseModalError(
        err instanceof ApiError ? err.message : 'No se pudo reversar el movimiento',
      );
    },
  });

  const updateDefaultCommissionMutation = useMutation({
    mutationFn: ({ id, bps }: { id: string; bps: number }) =>
      updateAdminUserRequest(id, { defaultCommissionBps: bps }),
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Comisión base actualizada.' });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No se pudo actualizar la comisión',
      });
    },
  });

  const upsertOverrideMutation = useMutation({
    mutationFn: () => {
      const pct = Number.parseFloat(overridePercent);
      const bps = Math.max(0, Math.min(10000, Math.round(pct * 100)));
      return upsertCampaignCommissionRequest({
        sellerId: overrideSellerId,
        campaignId: overrideCampaignId,
        commissionBps: bps,
      });
    },
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Comisión por campaña guardada.' });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar la regla',
      });
    },
  });

  const deleteOverrideMutation = useMutation({
    mutationFn: ({ sId, cId }: { sId: string; cId: string }) =>
      deleteCampaignCommissionRequest(sId, cId),
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Regla eliminada.' });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No se pudo eliminar la regla',
      });
    },
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={UserCheck}
        title="Vendedores, Comisiones y Caja"
        subtitle="Control de ventas por vendedor, esquemas de comisión, fondo de caja, cobros y giros."
        actions={
          <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'reports'
                ? 'bg-blue-600 text-white'
                : 'bg-white border text-slate-600 hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Reportes y Saldos
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cash')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'cash'
                ? 'bg-blue-600 text-white'
                : 'bg-white border text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Wallet className="h-4 w-4" />
            Caja, Cobros y Pagos
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('commissions')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'commissions'
                ? 'bg-blue-600 text-white'
                : 'bg-white border text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Percent className="h-4 w-4" />
            Esquema de Comisiones
          </button>
        </div>
        }
      />

      {feedback ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0 break-words">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 text-xs font-bold underline"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {/* TAB 1: REPORTS */}
      {activeTab === 'reports' ? (
        <div className="space-y-5">
          <DependentPeriodFilter
            campaigns={operationalCampaigns}
            campaignId={campaignFilter}
            onCampaignChange={setCampaignFilter}
            campaignPlaceholder="Todas las campañas"
            sellers={sellers}
            sellerId={sellerFilter}
            onSellerChange={setSellerFilter}
            sellerPlaceholder="Todos los vendedores"
            fromDate={fromDate}
            toDate={toDate}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
          />

          {!hasReportContext ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2 dark:border-slate-700 dark:bg-slate-900">
              <BarChart3 className="h-8 w-8 mx-auto text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Seleccioná una campaña o un vendedor para consultar saldos
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Por claridad contable no se muestran acumulados globales mezclados al entrar. Elegí una campaña o vendedor arriba para habilitar fechas y ver el detalle.
              </p>
            </div>
          ) : (
            <>

          {report ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">Ventas brutas</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatCRC(report.totals.grossSales)}
                </p>
                <p className="text-xs text-slate-500">
                  {report.totals.totalOrders} órdenes · {report.totals.totalFichas} fichas
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">En efectivo</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {formatCRC(report.totals.cashSales)}
                </p>
              </div>
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">SINPE Móvil QR</p>
                <p className="mt-1 text-xl font-extrabold text-blue-700">
                  {formatCRC(report.totals.sinpeSales)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/40 p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                  Comisiones
                </p>
                <p className="mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  {formatCRC(report.totals.commissionEarned)}
                </p>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 dark:border-blue-800/60 dark:bg-blue-950/40 p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-blue-700 dark:text-blue-400">
                  Saldo neto global
                </p>
                <p
                  className={`mt-1 text-xl font-extrabold tabular-nums ${getBalanceTextClass(
                    report.totals.totalBalance,
                  )}`}
                >
                  {formatSignedCRC(report.totals.totalBalance)}
                </p>
                <p className="text-xs text-slate-500">
                  Fondo asignado: {formatCRC(report.totals.totalCashFund)}
                </p>
              </div>
            </div>
          ) : null}

          {reportLoading ? (
            <TableSkeleton rows={5} />
          ) : !report || report.rows.length === 0 ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              No hay vendedores registrados aún. Creá un usuario con rol Vendedor en Configuración.
            </div>
          ) : (
            <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
              <div className="divide-y sm:hidden">
                {report.rows.map((r) => (
                  <div key={r.sellerId} className="p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 min-w-0 truncate">{r.name}</span>
                      <span className="text-xs font-semibold text-slate-500 shrink-0 tabular-nums">
                        {(r.defaultCommissionBps / 100).toFixed(2)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-xs text-slate-600">
                      <span>Bruto: {formatCRC(r.grossSales)}</span>
                      <span>Comisión: {formatCRC(r.commissionEarned)}</span>
                      <span>Efectivo: {formatCRC(r.cashSales)}</span>
                      <span>SINPE: {formatCRC(r.sinpeSales)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span
                        className={`text-xs font-bold tabular-nums whitespace-nowrap ${getBalanceTextClass(
                          r.currentBalance,
                        )}`}
                      >
                        Saldo: {formatSignedCRC(r.currentBalance)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openSellerCashAction(r.sellerId, r.currentBalance)}
                        className={`whitespace-nowrap shrink-0 rounded-full border px-3 py-1 text-xs font-bold active:scale-95 transition ${
                          r.currentBalance > 0
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : r.currentBalance < 0
                              ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                        }`}
                      >
                        {r.currentBalance > 0
                          ? `Cobrar ${formatCRC(r.currentBalance)}`
                          : r.currentBalance < 0
                            ? `Pagar ${formatCRC(Math.abs(r.currentBalance))}`
                            : 'Gestionar caja'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Vendedor</th>
                      <th className="px-4 py-3">Fichas</th>
                      <th className="px-4 py-3">Efectivo</th>
                      <th className="px-4 py-3">SINPE QR</th>
                      <th className="px-4 py-3">Total Bruto</th>
                      <th className="px-4 py-3">Comisión</th>
                      <th className="px-4 py-3">Fondo Caja</th>
                      <th className="px-4 py-3">Saldo Actual</th>
                      <th className="px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {report.rows.map((r) => (
                      <tr key={r.sellerId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{r.name}</div>
                          <div className="text-xs text-slate-500">
                            Com. base {(r.defaultCommissionBps / 100).toFixed(2)}%
                          </div>
                        </td>
                        <td className="px-4 py-3">{r.fichasSold}</td>
                        <td className="px-4 py-3">{formatCRC(r.cashSales)}</td>
                        <td className="px-4 py-3 text-blue-700">{formatCRC(r.sinpeSales)}</td>
                        <td className="px-4 py-3 font-bold">{formatCRC(r.grossSales)}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-700">
                          {formatCRC(r.commissionEarned)}
                        </td>
                        <td className="px-4 py-3">{formatCRC(r.cashFundAmount)}</td>
                        <td
                          className={`px-4 py-3 font-extrabold tabular-nums whitespace-nowrap ${getBalanceTextClass(
                            r.currentBalance,
                          )}`}
                        >
                          {formatSignedCRC(r.currentBalance)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openSellerCashAction(r.sellerId, r.currentBalance)}
                            className={`rounded-full border px-3 py-1 text-xs font-bold active:scale-95 transition whitespace-nowrap ${
                              r.currentBalance > 0
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : r.currentBalance < 0
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                            }`}
                          >
                            {r.currentBalance > 0
                              ? `Cobrar ${formatCRC(r.currentBalance)}`
                              : r.currentBalance < 0
                                ? `Pagar ${formatCRC(Math.abs(r.currentBalance))}`
                                : 'Caja / Pagos'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      ) : null}

      {/* TAB 2: CASH / COLLECTIONS / PAYOUTS */}
      {activeTab === 'cash' ? (
        <div className="space-y-5">
          {/* Sub-navegación dentro de Caja, Cobros y Pagos */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCashSubTab('account')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  cashSubTab === 'account'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Wallet className="h-3.5 w-3.5" />
                Cuenta corriente y movimientos
              </button>
              <button
                type="button"
                onClick={() => setCashSubTab('settlements')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  cashSubTab === 'settlements'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Liquidación por campaña
              </button>
            </div>
            <span className="px-2 text-[11px] text-slate-500 dark:text-slate-400">
              {cashSubTab === 'account'
                ? 'Cobros, pagos de comisión, fondo de caja e historial por vendedor'
                : 'Cierre formal de campaña, faltantes/bloqueos y reversos'}
            </span>
          </div>

          {cashSubTab === 'settlements' ? (
            <SellerSettlementsPanel
            campaigns={operationalCampaigns}
            initialCampaignId={campaignIdParam}
            onFeedback={setFeedback}
          />
          ) : (
            <>
          {/* Bloque 1: Selector de vendedor + 3 KPI Cards */}
          <div className="rounded-2xl border bg-white p-4 sm:p-5 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Vendedor
              </label>
              <AppSelect
                value={selectedSellerId}
                onChange={setSelectedSellerId}
                ariaLabel="Vendedor seleccionado"
                className="min-w-[220px] sm:w-auto"
                options={[
                  { value: '', label: 'Seleccionar vendedor...' },
                  ...sellers.map((s) => ({
                    value: s.id,
                    label: s.name,
                  })),
                ]}
              />
            </div>
            {selectedAccount ? (
              <span className="text-xs text-slate-500">
                Comisión base:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {(selectedAccount.seller.defaultCommissionBps / 100).toFixed(2)}%
                </strong>
              </span>
            ) : null}
          </div>

          {!selectedSellerId ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2 dark:border-slate-700 dark:bg-slate-900">
              <Wallet className="h-8 w-8 mx-auto text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Seleccioná un vendedor para gestionar su caja
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Elegí un vendedor arriba para consultar su fondo de caja, saldo corriente, movimientos y registrar cobros o pagos.
              </p>
            </div>
          ) : (
            <>

          {selectedAccount ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">Fondo de caja</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatCRC(selectedAccount.seller.cashFundAmount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Efectivo base asignado</p>
              </div>

              <div
                className={`rounded-2xl border p-4 shadow-sm ${
                  selectedAccount.currentBalance > 0
                    ? 'border-blue-200 bg-blue-50/40 dark:border-blue-800/60 dark:bg-blue-950/40'
                    : selectedAccount.currentBalance < 0
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/40'
                      : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase text-slate-400">Saldo actual</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      selectedAccount.currentBalance > 0
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300'
                        : selectedAccount.currentBalance < 0
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {selectedAccount.currentBalance > 0
                      ? 'Por cobrar al vendedor'
                      : selectedAccount.currentBalance < 0
                        ? 'Por pagar al vendedor'
                        : 'Al día'}
                  </span>
                </div>
                <p
                  className={`mt-1 text-2xl font-extrabold tabular-nums ${
                    selectedAccount.currentBalance > 0
                      ? 'text-blue-700 dark:text-blue-300'
                      : selectedAccount.currentBalance < 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-900'
                  }`}
                >
                  {formatCRC(Math.abs(selectedAccount.currentBalance))}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  Ventas y comisiones
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatCRC(selectedAccount.confirmedSalesTotal)}
                </p>
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                  {selectedAccount.confirmedSalesCount} órdenes · Com.{' '}
                  {formatCRC(selectedAccount.confirmedCommissionTotal)}
                </p>
              </div>
            </div>
          ) : null}

          {/* Bloque 2: Formulario compacto en 1 fila */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsedAmount = Number.parseInt(movementAmount, 10);
              if (!Number.isFinite(parsedAmount) || parsedAmount === 0) {
                setFeedback({ type: 'err', text: 'Ingresá un monto válido distinto de cero.' });
                return;
              }
              if (movementType !== 'ADJUSTMENT' && parsedAmount < 0) {
                setFeedback({
                  type: 'err',
                  text: 'El monto debe ser mayor a cero para este tipo de movimiento.',
                });
                return;
              }
              movementMutation.mutate();
            }}
            className="rounded-2xl border bg-white p-5 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Registrar cobro al vendedor o pago de comisión
              </h2>
              {selectedAccount && selectedAccount.currentBalance !== 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const abs = Math.abs(selectedAccount.currentBalance);
                    setMovementType(selectedAccount.currentBalance > 0 ? 'COLLECTION' : 'PAYOUT');
                    setMovementAmount(String(abs));
                  }}
                  className="rounded-full border border-blue-200 bg-blue-50 dark:border-blue-800/60 dark:bg-blue-950/40 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 active:scale-95 transition"
                >
                  Usar saldo exacto ({formatCRC(Math.abs(selectedAccount.currentBalance))})
                </button>
              ) : null}
            </div>

            {selectedAccount && selectedAccount.currentBalance !== 0 ? (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  selectedAccount.currentBalance > 0
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200'
                }`}
              >
                {selectedAccount.currentBalance > 0
                  ? `Saldo positivo por ventas en efectivo: corresponde cobrarle ${formatCRC(selectedAccount.currentBalance)} al vendedor.`
                  : `Saldo negativo por comisiones SINPE: corresponde pagarle ${formatCRC(Math.abs(selectedAccount.currentBalance))} al vendedor.`}
              </div>
            ) : null}

            <div className="grid gap-3 md:grid-cols-[1.3fr_1.1fr_0.8fr_1.2fr_auto] items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tipo de movimiento
                </label>
                <AppSelect
                  value={movementType}
                  onChange={(val) =>
                    setMovementType(
                      val as
                        | 'COLLECTION'
                        | 'PAYOUT'
                        | 'OPENING_FUND'
                        | 'FUND_RETURN'
                        | 'ADJUSTMENT',
                    )
                  }
                  ariaLabel="Tipo de movimiento"
                  options={[
                    { value: 'COLLECTION', label: 'Cobro al vendedor (entrega efectivo)' },
                    { value: 'PAYOUT', label: 'Pago / giro al vendedor (comisión)' },
                    { value: 'OPENING_FUND', label: 'Asignar fondo de caja' },
                    { value: 'FUND_RETURN', label: 'Devolución de fondo de caja' },
                    { value: 'ADJUSTMENT', label: 'Ajuste manual (+/-)' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Campaña (opcional)
                </label>
                <AppSelect
                  value={movementCampaignId}
                  onChange={setMovementCampaignId}
                  ariaLabel="Imputar movimiento a campaña"
                  options={[
                    { value: '', label: 'General (sin campaña)' },
                    ...operationalCampaigns.map((c) => ({ value: c.id, label: c.title })),
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Monto (CRC)
                </label>
                <input
                  required
                  type="number"
                  step={1}
                  min={movementType === 'ADJUSTMENT' ? undefined : 1}
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                  placeholder="10000"
                  className="h-10 w-full rounded-xl border px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nota / referencia
                </label>
                <input
                  type="text"
                  value={movementNotes}
                  onChange={(e) => setMovementNotes(e.target.value)}
                  placeholder="Ej. Cierre del día / SINPE #123"
                  className="h-10 w-full rounded-xl border px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={movementMutation.isPending || !selectedSellerId}
                className="h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {movementType === 'PAYOUT' ? (
                  <ArrowUpCircle className="h-4 w-4" />
                ) : (
                  <ArrowDownCircle className="h-4 w-4" />
                )}
                Registrar
              </button>
            </div>
          </form>

          {/* Bloque 3: Historial de movimientos */}
          {accountLoading ? (
            <TableSkeleton rows={4} />
          ) : selectedAccount ? (
            <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
              <div className="border-b px-5 py-3.5 font-bold text-sm text-slate-900">
                Historial de movimientos — {selectedAccount.seller.name}
              </div>
              {selectedAccount.movements.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">Sin movimientos registrados.</div>
              ) : (
                <>
                  <div className="divide-y sm:hidden">
                    {selectedAccount.movements.map((m) => (
                      <div
                        key={m.id}
                        className={`p-4 text-sm space-y-1.5 ${m.isReversed ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                MOVEMENT_BADGES[m.type] ?? 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {MOVEMENT_LABELS[m.type] ?? m.type}
                            </span>
                            {m.isReversed ? (
                              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                Reversado
                              </span>
                            ) : null}
                          </div>
                          <span
                            className={`shrink-0 whitespace-nowrap font-bold tabular-nums ${
                              m.isReversed
                                ? 'line-through text-slate-400'
                                : m.amount < 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-900'
                            }`}
                          >
                            {formatSignedCRC(m.amount)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">{m.notes ?? '—'}</p>
                        <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-slate-400">
                          <span>{new Date(m.createdAt).toLocaleString('es-CR')}</span>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`tabular-nums whitespace-nowrap font-bold ${getBalanceTextClass(
                                m.balanceAfter,
                              )}`}
                            >
                              Saldo: {formatSignedCRC(m.balanceAfter)}
                            </span>
                            {isReversibleManualMovement(m, selectedAccount.movements) ? (
                              <ActionIconButton
                                label="Reversar movimiento"
                                tone="red"
                                onClick={() => {
                                  setReverseReason('');
                                  setReverseModalError(null);
                                  setMovementToReverse(m);
                                }}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </ActionIconButton>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Fecha</th>
                          <th className="px-4 py-3">Tipo</th>
                          <th className="px-4 py-3">Detalle</th>
                          <th className="px-4 py-3 text-right">Monto</th>
                          <th className="px-4 py-3 text-right">Saldo</th>
                          <th className="px-4 py-3 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {selectedAccount.movements.map((m) => {
                          const canReverse = isReversibleManualMovement(
                            m,
                            selectedAccount.movements,
                          );
                          return (
                            <tr
                              key={m.id}
                              className={`hover:bg-slate-50/50 ${m.isReversed ? 'opacity-60' : ''}`}
                            >
                              <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                {new Date(m.createdAt).toLocaleString('es-CR')}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                      MOVEMENT_BADGES[m.type] ?? 'bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    {MOVEMENT_LABELS[m.type] ?? m.type}
                                  </span>
                                  {m.isReversed ? (
                                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                      Reversado
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-600">
                                {m.notes ?? '—'}
                              </td>
                              <td
                                className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                                  m.isReversed
                                    ? 'line-through text-slate-400'
                                    : m.amount < 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-900'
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
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                {canReverse ? (
                                  <ActionIconButton
                                    label="Reversar movimiento"
                                    tone="red"
                                    onClick={() => {
                                      setReverseReason('');
                                      setReverseModalError(null);
                                      setMovementToReverse(m);
                                    }}
                                  >
                                    <RotateCcw className="h-4 w-4" />
                                  </ActionIconButton>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <div className="border-t px-5 py-3">
                <CursorPagination
                  page={cashPagination.page}
                  itemCount={selectedAccount.movements.length}
                  hasPrev={cashPagination.hasPrev}
                  hasMore={selectedAccount.hasMore}
                  isFetching={accountFetching}
                  onPrev={cashPagination.goPrev}
                  onNext={() => cashPagination.goNext(selectedAccount.nextCursor)}
                  itemLabel="movimientos"
                />
              </div>
            </div>
          ) : null}
            </>
          )}
            </>
          )}
        </div>
      ) : null}

      {/* TAB 3: COMMISSIONS */}
      {activeTab === 'commissions' ? (
        <div className="space-y-5">
          {matrixLoading ? (
            <TableSkeleton rows={4} />
          ) : (
            <>
              <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                <p>
                  <strong>Prioridad de cálculo:</strong> si un vendedor tiene una{' '}
                  <strong>excepción por campaña</strong> configurada, esa tasa reemplaza su{' '}
                  <strong>comisión base</strong> en los pedidos de dicha campaña.
                </p>
              </div>

              <div className="grid gap-5 xl:grid-cols-2 items-start">
                {/* Columna 1: Comisión base por vendedor */}
                <div className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        Comisión base por vendedor
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {sellers.length} {sellers.length === 1 ? 'vendedor' : 'vendedores'} en el
                        sistema
                      </p>
                    </div>
                    {sellers.length > 3 ? (
                      <div className="relative w-full sm:w-56">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={commissionSearch}
                          onChange={(e) => setCommissionSearch(e.target.value)}
                          placeholder="Filtrar vendedor..."
                          className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        {commissionSearch ? (
                          <button
                            type="button"
                            onClick={() => setCommissionSearch('')}
                            aria-label="Limpiar búsqueda"
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {(() => {
                    const query = commissionSearch.trim().toLowerCase();
                    const filteredSellers = query
                      ? sellers.filter(
                          (s) =>
                            s.name.toLowerCase().includes(query) ||
                            s.email.toLowerCase().includes(query),
                        )
                      : sellers;

                    if (filteredSellers.length === 0) {
                      return (
                        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                          No hay vendedores que coincidan con &ldquo;{commissionSearch}&rdquo;.
                        </div>
                      );
                    }

                    return (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredSellers.map((s) => {
                          const overridesCount = (matrix?.overrides ?? []).filter(
                            (ov) => ov.sellerId === s.id,
                          ).length;
                          const isSavingThis =
                            updateDefaultCommissionMutation.isPending &&
                            updateDefaultCommissionMutation.variables?.id === s.id;
                          return (
                            <SellerDefaultCommissionRow
                              key={s.id}
                              seller={s}
                              overridesCount={overridesCount}
                              onSave={(bps) =>
                                updateDefaultCommissionMutation.mutate({ id: s.id, bps })
                              }
                              isSaving={isSavingThis}
                            />
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                {/* Columna 2: Excepción por campaña y vendedor */}
                <div className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Excepciones por campaña
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Definí una tasa específica para un vendedor en una campaña puntual.
                    </p>
                  </div>

                  {(() => {
                    const selectedSellerForOverride = sellers.find(
                      (s) => s.id === overrideSellerId,
                    );
                    const parsedOverridePct = Number.parseFloat(overridePercent);
                    const overrideBps = Number.isFinite(parsedOverridePct)
                      ? Math.max(0, Math.min(10000, Math.round(parsedOverridePct * 100)))
                      : null;
                    const matchesBaseCommission = Boolean(
                      selectedSellerForOverride &&
                        overrideBps !== null &&
                        overrideBps === selectedSellerForOverride.defaultCommissionBps,
                    );

                    return (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (matchesBaseCommission) return;
                          upsertOverrideMutation.mutate();
                        }}
                        className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <div className="grid gap-3 sm:grid-cols-2 items-end">
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                              Vendedor
                            </label>
                            <AppSelect
                              value={overrideSellerId}
                              onChange={setOverrideSellerId}
                              ariaLabel="Vendedor para comisión"
                              options={sellers.map((s) => ({
                                value: s.id,
                                label: s.name,
                                hint: `${(s.defaultCommissionBps / 100).toFixed(2)}% base`,
                              }))}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                              Campaña
                            </label>
                            <AppSelect
                              value={overrideCampaignId}
                              onChange={setOverrideCampaignId}
                              ariaLabel="Campaña para comisión"
                              options={campaigns.map((c) => ({
                                value: c.id,
                                label: c.title,
                              }))}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                              Comisión (%)
                            </label>
                            <PercentStepper
                              value={overridePercent}
                              onChange={setOverridePercent}
                              size="md"
                              ariaLabel="Comisión por campaña"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={
                              upsertOverrideMutation.isPending ||
                              !overrideSellerId ||
                              !overrideCampaignId ||
                              overrideBps === null ||
                              matchesBaseCommission
                            }
                            className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 active:scale-95 transition"
                          >
                            {upsertOverrideMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Guardando...
                              </>
                            ) : (
                              'Guardar regla'
                            )}
                          </button>
                        </div>

                        {matchesBaseCommission && selectedSellerForOverride ? (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            Este porcentaje ya coincide con la comisión base de{' '}
                            {selectedSellerForOverride.name} (
                            {(selectedSellerForOverride.defaultCommissionBps / 100).toFixed(2)}%).
                            Ingresá una tasa distinta para crear una excepción.
                          </p>
                        ) : null}
                      </form>
                    );
                  })()}

                  {matrix && matrix.overrides.length > 0 ? (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {matrix.overrides.map((ov) => {
                        const baseSeller = sellers.find((s) => s.id === ov.sellerId);
                        const basePct = baseSeller
                          ? (baseSeller.defaultCommissionBps / 100).toFixed(2)
                          : null;
                        return (
                          <div
                            key={ov.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                {ov.seller.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {ov.campaign.title}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              {basePct !== null &&
                              baseSeller?.defaultCommissionBps !== ov.commissionBps ? (
                                <span className="text-[11px] text-slate-400 line-through tabular-nums">
                                  {basePct}%
                                </span>
                              ) : null}
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                                {(ov.commissionBps / 100).toFixed(2)}%
                              </span>
                              <ActionIconButton
                                label={`Eliminar regla de ${ov.seller.name} en ${ov.campaign.title}`}
                                tone="red"
                                onClick={() =>
                                  setOverrideToDelete({
                                    sId: ov.sellerId,
                                    cId: ov.campaignId,
                                    sellerName: ov.seller.name,
                                    campaignTitle: ov.campaign.title,
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </ActionIconButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Sin excepciones activas. Todos los vendedores aplican su comisión base.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
      <AdminModal
        open={Boolean(movementToReverse)}
        onClose={() => setMovementToReverse(null)}
        isPending={reverseMutation.isPending}
        title="Reversar movimiento"
      >
        {movementToReverse ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1 dark:bg-slate-950/60 dark:border-slate-800">
              <p className="font-bold text-slate-800 dark:text-slate-100">
                {MOVEMENT_LABELS[movementToReverse.type] ?? movementToReverse.type}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Monto original:{' '}
                <strong className="font-mono tabular-nums">
                  {formatSignedCRC(movementToReverse.amount)}
                </strong>
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Se creará un movimiento compensatorio por{' '}
                <strong className="font-mono tabular-nums">
                  {formatSignedCRC(-movementToReverse.amount)}
                </strong>
                .
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motivo del reverso
              </label>
              <input
                type="text"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Ej. Monto digitado por error"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {reverseModalError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                {reverseModalError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMovementToReverse(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={reverseMutation.isPending}
                onClick={() => reverseMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {reverseMutation.isPending ? 'Reversando...' : 'Confirmar reverso'}
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(overrideToDelete)}
        title="Eliminar excepción de comisión"
        description={`¿Seguro que querés eliminar la excepción de comisión para ${
          overrideToDelete?.sellerName ?? ''
        } en "${overrideToDelete?.campaignTitle ?? ''}"? Volverá a aplicar su comisión base.`}
        confirmLabel="Eliminar excepción"
        variant="danger"
        isPending={deleteOverrideMutation.isPending}
        onCancel={() => setOverrideToDelete(null)}
        onConfirm={() => {
          if (!overrideToDelete) return;
          deleteOverrideMutation.mutate(
            { sId: overrideToDelete.sId, cId: overrideToDelete.cId },
            { onSettled: () => setOverrideToDelete(null) },
          );
        }}
      />
    </div>
  );
}

function SellerDefaultCommissionRow({
  seller,
  overridesCount,
  onSave,
  isSaving,
}: {
  seller: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    defaultCommissionBps: number;
  };
  overridesCount: number;
  onSave: (bps: number) => void;
  isSaving: boolean;
}) {
  const savedPctStr = (seller.defaultCommissionBps / 100).toFixed(2);
  const [pct, setPct] = useState(savedPctStr);

  useEffect(() => {
    setPct((seller.defaultCommissionBps / 100).toFixed(2));
  }, [seller.defaultCommissionBps]);

  const parsed = Number.parseFloat(pct);
  const draftBps = Number.isFinite(parsed)
    ? Math.max(0, Math.min(10000, Math.round(parsed * 100)))
    : seller.defaultCommissionBps;
  const isDirty = draftBps !== seller.defaultCommissionBps;

  const initials = seller.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {initials || 'V'}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
              {seller.name}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                seller.isActive
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {seller.isActive ? 'Activo' : 'Inactivo'}
            </span>
            {overridesCount > 0 ? (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                {overridesCount} {overridesCount === 1 ? 'excepción' : 'excepciones'}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{seller.email}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <PercentStepper
          value={pct}
          onChange={setPct}
          size="sm"
          disabled={isSaving}
          ariaLabel={`Comisión base de ${seller.name}`}
        />
        <ActionIconButton
          label={isDirty ? `Descartar cambio de ${seller.name}` : 'Sin cambios por descartar'}
          tone="slate"
          disabled={!isDirty || isSaving}
          onClick={() => setPct(savedPctStr)}
        >
          <RotateCcw className="h-4 w-4" />
        </ActionIconButton>
        <ActionIconButton
          label={isSaving ? 'Guardando...' : isDirty ? `Guardar comisión de ${seller.name}` : 'Sin cambios por guardar'}
          tone="blue"
          disabled={!isDirty || isSaving}
          onClick={() => onSave(draftBps)}
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
        </ActionIconButton>
      </div>
    </div>
  );
}

export default function AdminVendedoresPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} columns={5} />}>
      <AdminVendedoresInner />
    </Suspense>
  );
}
