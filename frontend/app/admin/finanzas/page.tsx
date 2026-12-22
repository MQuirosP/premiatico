'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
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

export default function AdminFinanzasPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-finance-campaigns'],
    queryFn: getCampaignsFinanceSummaryRequest,
  });

  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<{
    id: string;
    description: string;
    amount: number;
  } | null>(null);
  const [category, setCategory] = useState<CampaignExpenseCategory>('PRIZE');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      void queryClient.invalidateQueries({ queryKey: ['admin-finance-campaigns'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo registrar el gasto');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCampaignExpenseRequest,
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-finance-campaigns'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo eliminar el gasto');
    },
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={TrendingUp}
        title="Panel Financiero: Costo / Ganancia / Sorteo"
        subtitle="Rentabilidad por campaña considerando ventas web, ventas por vendedores, comisiones y costos del sorteo."
      />

      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Ingresos brutos</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">
              {formatCRC(data.totals.grossRevenue)}
            </p>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Comisiones vendedores</p>
            <p className="mt-1 text-xl font-extrabold text-amber-700">
              {formatDeductionCRC(data.totals.sellerCommissions)}
            </p>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Ingresos netos</p>
            <p className="mt-1 text-xl font-extrabold text-blue-700">
              {formatCRC(data.totals.netRevenue)}
            </p>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-slate-400">Costos totales</p>
            <p className="mt-1 text-xl font-extrabold text-red-600">
              {formatDeductionCRC(data.totals.totalCosts)}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/40 p-4 shadow-sm">
            <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
              Ganancia neta
            </p>
            <p
              className={`mt-1 text-xl font-extrabold ${
                data.totals.netProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {formatCRC(data.totals.netProfit)}
            </p>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : !data || data.campaigns.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
          No hay campañas registradas.
        </div>
      ) : (
        <div className="space-y-4">
          {data.campaigns.map((c) => {
            const isExpanded = expandedCampaignId === c.campaignId;
            return (
              <div key={c.campaignId} className="rounded-2xl border bg-white shadow-sm overflow-hidden">
                <div className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-extrabold text-slate-900">{c.title}</h2>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {c.confirmedFichas.toLocaleString('es-CR')} /{' '}
                      {c.totalFichas.toLocaleString('es-CR')} fichas vendidas · Web:{' '}
                      {formatCRC(c.webRevenue)} · Vendedores: {formatCRC(c.sellerRevenue)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 px-3 py-2">
                      <span className="block text-slate-400 font-bold uppercase">Ingreso neto</span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatCRC(c.netRevenue)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-red-50/70 dark:bg-red-950/40 dark:border dark:border-red-800/50 px-3 py-2">
                      <span className="block text-red-500 dark:text-red-400 font-bold uppercase">
                        Costos
                      </span>
                      <span className="text-sm font-extrabold text-red-700 dark:text-red-300">
                        {formatCRC(c.totalCosts)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 dark:border dark:border-emerald-800/50 px-3 py-2">
                      <span className="block text-emerald-700 dark:text-emerald-400 font-bold uppercase">
                        Ganancia
                      </span>
                      <span
                        className={`text-sm font-extrabold ${
                          c.netProfit >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {formatCRC(c.netProfit)}
                      </span>
                    </div>
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setDescription('');
                          setAmount('');
                          setErrorMsg(null);
                          setExpandedCampaignId(isExpanded ? null : c.campaignId);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isExpanded ? 'Ocultar costos' : `Costos (${c.expenses.length})`}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded ? (
                  <div className="border-t bg-slate-50/70 p-5 space-y-4">
                    {errorMsg ? (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {errorMsg}
                      </div>
                    ) : null}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        createMutation.mutate(c.campaignId);
                      }}
                      className="grid gap-3 sm:grid-cols-4 items-end"
                    >
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Descripción
                        </label>
                        <input
                          required
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Ej. Compra de premio principal"
                          className="w-full rounded-xl border bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Monto (CRC)
                        </label>
                        <input
                          required
                          type="number"
                          min={1}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="50000"
                          className="no-spinner w-full rounded-xl border bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={createMutation.isPending}
                        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
                      >
                        Agregar costo
                      </button>
                    </form>

                    {c.expenses.length > 0 ? (
                      <div className="divide-y rounded-xl border bg-white">
                        {c.expenses.map((exp) => (
                          <div
                            key={exp.id}
                            className="flex flex-col gap-1.5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <div className="flex flex-col items-start gap-1 min-w-0 sm:flex-row sm:items-center sm:gap-2">
                              <span className="shrink-0 whitespace-nowrap rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {CATEGORY_LABELS[exp.category]}
                              </span>
                              <span className="font-medium text-slate-800 dark:text-slate-100 break-words">
                                {exp.description}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 shrink-0 sm:justify-end">
                              <span className="font-bold text-red-700 dark:text-red-400 tabular-nums">
                                {formatCRC(exp.amount)}
                              </span>
                              <ActionIconButton
                                label="Eliminar gasto"
                                tone="red"
                                onClick={() =>
                                  setExpenseToDelete({
                                    id: exp.id,
                                    description: exp.description,
                                    amount: exp.amount,
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </ActionIconButton>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No hay costos registrados para esta campaña.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(expenseToDelete)}
        title="Eliminar gasto de campaña"
        description={`¿Seguro que querés eliminar "${expenseToDelete?.description ?? ''}" (${
          expenseToDelete ? formatCRC(expenseToDelete.amount) : ''
        })?`}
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
