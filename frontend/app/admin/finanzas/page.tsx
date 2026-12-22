'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ReportsPanel } from '@/components/admin/reports-panel';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AppSelect } from '@/components/ui/app-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import {
  createCampaignExpenseRequest,
  deleteCampaignExpenseRequest,
  getCampaignsFinanceSummaryRequest,
  getFinanceCampaignIndexRequest,
  type CampaignExpenseCategory,
} from '@/services/finance';

function formatDeductionCRC(amount: number): string {
  return amount > 0 ? `-${formatCRC(amount)}` : formatCRC(amount);
}

const CATEGORY_LABELS: Record<CampaignExpenseCategory, string> = {
  PRIZE: 'Premio',
  MARKETING: 'Publicidad / Marketing',
  OPERATIONAL: 'Operativo / Plataforma',
  OTHER: 'Otro gasto',
};

const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activa',
  CLOSED: 'Cerrada',
  COMPLETED: 'Completada',
  PAUSED: 'Pausada',
  DRAFT: 'Borrador',
};

function AdminFinanzasInner() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab: 'FINANCE' | 'REPORTS' =
    searchParams.get('tab') === 'reportes' ? 'REPORTS' : 'FINANCE';

  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [expandedCosts, setExpandedCosts] = useState(true);
  const [expenseToDelete, setExpenseToDelete] = useState<{
    id: string;
    description: string;
    amount: number;
  } | null>(null);
  const [category, setCategory] = useState<CampaignExpenseCategory>('PRIZE');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: indexData, isLoading: loadingIndex } = useQuery({
    queryKey: ['admin-finance-campaign-index'],
    queryFn: getFinanceCampaignIndexRequest,
    enabled: activeTab === 'FINANCE',
  });

  const filteredIndexCampaigns = useMemo(() => {
    const list = indexData?.campaigns ?? [];
    if (scopeFilter === 'OPEN') return list.filter((c) => !c.accountingClosed);
    if (scopeFilter === 'CLOSED') return list.filter((c) => c.accountingClosed);
    return list;
  }, [indexData, scopeFilter]);

  const { data: summaryData, isLoading: loadingSummary } = useQuery({
    queryKey: ['admin-finance-campaigns', selectedCampaignId],
    queryFn: () => getCampaignsFinanceSummaryRequest(selectedCampaignId),
    enabled: activeTab === 'FINANCE' && Boolean(selectedCampaignId),
  });

  const selectedCampaign = summaryData?.campaigns[0] ?? null;

  const createMutation = useMutation({
    mutationFn: (campaignId: string) =>
      createCampaignExpenseRequest(campaignId, {
        category,
        description: description.trim(),
        amount: Number.parseInt(amount, 10),
      }),
    onSuccess: () => {
      setDescription('');
      setAmount('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({
        queryKey: ['admin-finance-campaigns', selectedCampaignId],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-finance-campaign-index'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo registrar el gasto');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCampaignExpenseRequest,
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({
        queryKey: ['admin-finance-campaigns', selectedCampaignId],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-finance-campaign-index'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo eliminar el gasto');
    },
  });

  const setTab = (tab: 'FINANCE' | 'REPORTS') => {
    router.replace(tab === 'REPORTS' ? '/admin/finanzas?tab=reportes' : '/admin/finanzas');
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={TrendingUp}
        title={activeTab === 'REPORTS' ? 'Reportería Contable y Vendedores' : 'Finanzas por Campaña'}
        subtitle={
          activeTab === 'REPORTS'
            ? 'Reportes contables por campaña, conciliación de pedidos SINPE y estado de cuenta por vendedor.'
            : 'Estado de resultados, conciliación de cartera (CxC/CxP) y costos independientes por campaña.'
        }
        actions={
          <div className="inline-flex rounded-xl border bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('FINANCE')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'FINANCE'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Finanzas por campaña
            </button>
            <button
              type="button"
              onClick={() => setTab('REPORTS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                activeTab === 'REPORTS'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Reportería Contable
            </button>
          </div>
        }
      />

      {activeTab === 'REPORTS' ? (
        <ReportsPanel />
      ) : (
        <>
          {/* Barra de selección limpia */}
          <div className="rounded-2xl border bg-white p-4 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                {(
                  [
                    { key: 'ALL', label: 'Todas' },
                    { key: 'OPEN', label: 'Por cerrar' },
                    { key: 'CLOSED', label: 'Cerradas contab.' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setScopeFilter(opt.key);
                      setSelectedCampaignId('');
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      scopeFilter === opt.key
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedCampaignId ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCampaignId('');
                    setDescription('');
                    setAmount('');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpiar selección
                </button>
              ) : null}
            </div>

            <div className="max-w-lg">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Campaña a consultar
              </label>
              <AppSelect
                value={selectedCampaignId}
                onChange={(val) => {
                  setSelectedCampaignId(val);
                  setDescription('');
                  setAmount('');
                  setErrorMsg(null);
                }}
                ariaLabel="Seleccionar campaña financiera"
                searchable={filteredIndexCampaigns.length > 5}
                searchPlaceholder="Buscar campaña..."
                options={[
                  {
                    value: '',
                    label: loadingIndex
                      ? 'Cargando campañas...'
                      : 'Seleccionar una campaña...',
                  },
                  ...filteredIndexCampaigns.map((c) => {
                    const statusLabel = CAMPAIGN_STATUS_LABEL[c.status] ?? c.status;
                    return {
                      value: c.id,
                      label: c.title,
                      hint: c.accountingClosed ? `${statusLabel} · Cerrada` : statusLabel,
                    };
                  }),
                ]}
              />
            </div>
          </div>

          {!selectedCampaignId ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2 dark:border-slate-700 dark:bg-slate-900">
              <TrendingUp className="h-8 w-8 mx-auto text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Seleccioná una campaña para ver su detalle financiero
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Cada campaña opera como una unidad contable independiente. Elegí una arriba para revisar ingresos devengados, conciliación de caja, cartera de vendedores y gastos.
              </p>
            </div>
          ) : loadingSummary ? (
            <TableSkeleton rows={4} />
          ) : !selectedCampaign ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No se encontró información financiera para esta campaña.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Encabezado de campaña + estado contable */}
              <div className="rounded-2xl border bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                      {selectedCampaign.title}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {CAMPAIGN_STATUS_LABEL[selectedCampaign.status] ?? selectedCampaign.status}
                    </span>
                    {selectedCampaign.accountingClosed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Contablemente cerrada
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        Pendiente de liquidar
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedCampaign.confirmedFichas.toLocaleString('es-CR')} /{' '}
                    {selectedCampaign.totalFichas.toLocaleString('es-CR')} fichas vendidas · Web:{' '}
                    {formatCRC(selectedCampaign.webRevenue)} · Vendedores:{' '}
                    {formatCRC(selectedCampaign.sellerRevenue)}
                  </p>
                </div>

                {!selectedCampaign.accountingClosed &&
                (selectedCampaign.unsettledSellersCount > 0 ||
                  selectedCampaign.pendingSellerOrdersCount > 0) ? (
                  <Link
                    href={`/admin/vendedores?tab=settlements&campaignId=${encodeURIComponent(
                      selectedCampaign.campaignId,
                    )}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 shrink-0"
                  >
                    Ir a liquidar campaña
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </div>

              {/* Bloques contables con jerarquía clara (Devengado + Conciliación de Caja) */}
              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Estado de resultados
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Devengado</span>
                  </div>

                  <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                    <div className="flex items-center justify-between py-2">
                      <dt className="text-slate-600 dark:text-slate-300">Ingresos brutos</dt>
                      <dd className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatCRC(selectedCampaign.grossRevenue)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <dt className="text-slate-600 dark:text-slate-300">Comisiones de vendedores</dt>
                      <dd className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatDeductionCRC(selectedCampaign.sellerCommissions)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <dt className="font-medium text-slate-700 dark:text-slate-200">Ingreso neto</dt>
                      <dd className="font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                        {formatCRC(selectedCampaign.netRevenue)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <dt className="text-slate-600 dark:text-slate-300">Costos de campaña</dt>
                      <dd className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                        {formatDeductionCRC(selectedCampaign.totalCosts)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 dark:border-emerald-800/60 dark:bg-emerald-950/30">
                    <span className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      Utilidad devengada
                    </span>
                    <span
                      className={`text-xl font-extrabold tabular-nums ${
                        selectedCampaign.netProfit >= 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {formatCRC(selectedCampaign.netProfit)}
                    </span>
                  </div>
                </section>

                <section className="rounded-2xl border bg-white p-5 shadow-sm flex flex-col justify-between space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Conciliación de caja
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Cartera de vendedores
                      </span>
                    </div>

                    <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-slate-600 dark:text-slate-300">
                          Por cobrar a vendedores
                        </dt>
                        <dd className="font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                          {formatCRC(selectedCampaign.accountsReceivable)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-slate-600 dark:text-slate-300">
                          Comisiones por pagar
                        </dt>
                        <dd className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          {formatCRC(selectedCampaign.accountsPayable)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-slate-600 dark:text-slate-300">Saldo incobrable</dt>
                        <dd className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                          {formatCRC(selectedCampaign.defaultedUnpaid)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 dark:border-blue-800/60 dark:bg-blue-950/30">
                    <span className="text-sm font-bold text-blue-900 dark:text-blue-200">
                      Caja neta realizada
                    </span>
                    <span
                      className={`text-xl font-extrabold tabular-nums ${
                        selectedCampaign.realizedCashProfit >= 0
                          ? 'text-blue-800 dark:text-blue-300'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {formatCRC(selectedCampaign.realizedCashProfit)}
                    </span>
                  </div>
                </section>
              </div>

              {/* Bloque 3: Costos / Gastos */}
              <div className="rounded-2xl border bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b px-5 py-3.5 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Costos y gastos de la campaña ({selectedCampaign.expenses.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setExpandedCosts((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {expandedCosts ? 'Ocultar' : 'Gestionar costos'}
                  </button>
                </div>

                {expandedCosts ? (
                  <div className="bg-slate-50/70 p-5 space-y-4 dark:bg-slate-950/40">
                    {errorMsg ? (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                        {errorMsg}
                      </div>
                    ) : null}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        createMutation.mutate(selectedCampaign.campaignId);
                      }}
                      className="grid gap-3 sm:grid-cols-4 items-end"
                    >
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Categoría
                        </label>
                        <AppSelect
                          value={category}
                          onChange={(val) => setCategory(val as CampaignExpenseCategory)}
                          ariaLabel="Categoría de gasto"
                          options={[
                            { value: 'PRIZE', label: 'Premio' },
                            { value: 'MARKETING', label: 'Publicidad / Marketing' },
                            { value: 'OPERATIONAL', label: 'Operativo / Plataforma' },
                            { value: 'OTHER', label: 'Otro gasto' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Descripción
                        </label>
                        <input
                          required
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Ej. Pauta Meta Ads"
                          className="h-10 w-full rounded-xl border bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Monto (CRC)
                        </label>
                        <input
                          required
                          min={1}
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="150000"
                          className="h-10 w-full rounded-xl border bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={createMutation.isPending}
                        className="h-10 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {createMutation.isPending ? 'Guardando...' : 'Agregar gasto'}
                      </button>
                    </form>

                    {selectedCampaign.expenses.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Sin costos registrados aún para esta campaña.
                      </p>
                    ) : (
                      <div className="divide-y rounded-xl border bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                        {selectedCampaign.expenses.map((exp) => (
                          <div
                            key={exp.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                          >
                            <div>
                              <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 mr-2 dark:bg-slate-800 dark:text-slate-300">
                                {CATEGORY_LABELS[exp.category]}
                              </span>
                              <span className="font-medium text-slate-800 dark:text-slate-100">
                                {exp.description}
                              </span>
                              <span className="ml-2 text-xs text-slate-400">
                                {new Date(exp.createdAt).toLocaleDateString('es-CR')}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-red-600 dark:text-red-400 tabular-nums">
                                {formatDeductionCRC(exp.amount)}
                              </span>
                              <ActionIconButton
                                label="Eliminar gasto"
                                tone="red"
                                disabled={deleteMutation.isPending}
                                onClick={() =>
                                  setExpenseToDelete({
                                    id: exp.id,
                                    description: exp.description,
                                    amount: exp.amount,
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </ActionIconButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(expenseToDelete)}
        title="Eliminar gasto de campaña"
        description={`¿Seguro que querés eliminar el gasto "${expenseToDelete?.description ?? ''}" por ${
          expenseToDelete ? formatCRC(expenseToDelete.amount) : ''
        }? Esta acción actualizará la rentabilidad de la campaña.`}
        confirmLabel="Eliminar gasto"
        variant="danger"
        isPending={deleteMutation.isPending}
        onCancel={() => setExpenseToDelete(null)}
        onConfirm={() => {
          if (!expenseToDelete) return;
          deleteMutation.mutate(expenseToDelete.id, {
            onSettled: () => setExpenseToDelete(null),
          });
        }}
      />
    </div>
  );
}

export default function AdminFinanzasPage() {
  return (
    <Suspense fallback={null}>
      <AdminFinanzasInner />
    </Suspense>
  );
}
