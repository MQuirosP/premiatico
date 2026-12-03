'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  CheckCircle2,
  Percent,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import { updateAdminUserRequest } from '@/services/admin-users';
import {
  createSellerMovementRequest,
  deleteCampaignCommissionRequest,
  getAdminSellerAccountRequest,
  getSellersReportRequest,
  listCommissionMatrixRequest,
  upsertCampaignCommissionRequest,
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

export default function AdminVendedoresPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('reports');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Report filters
  const [campaignFilter, setCampaignFilter] = useState('');
  const [sellerFilter, setSellerFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Cash management state
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [movementType, setMovementType] = useState<
    'COLLECTION' | 'PAYOUT' | 'OPENING_FUND' | 'FUND_RETURN' | 'ADJUSTMENT'
  >('COLLECTION');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementNotes, setMovementNotes] = useState('');

  // Commission state
  const [overrideSellerId, setOverrideSellerId] = useState('');
  const [overrideCampaignId, setOverrideCampaignId] = useState('');
  const [overridePercent, setOverridePercent] = useState('12');

  const { data: matrix, isLoading: matrixLoading } = useQuery({
    queryKey: ['admin-sellers-commissions'],
    queryFn: listCommissionMatrixRequest,
  });

  const sellers = matrix?.sellers ?? [];
  const campaigns = matrix?.campaigns ?? [];

  useEffect(() => {
    const firstSeller = sellers[0];
    if (firstSeller && !selectedSellerId) {
      setSelectedSellerId(firstSeller.id);
    }
    if (firstSeller && !overrideSellerId) {
      setOverrideSellerId(firstSeller.id);
    }
  }, [sellers, selectedSellerId, overrideSellerId]);

  useEffect(() => {
    const firstCampaign = campaigns[0];
    if (firstCampaign && !overrideCampaignId) {
      setOverrideCampaignId(firstCampaign.id);
    }
  }, [campaigns, overrideCampaignId]);

  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ['admin-sellers-report', campaignFilter, sellerFilter, fromDate, toDate],
    queryFn: () =>
      getSellersReportRequest({
        ...(campaignFilter ? { campaignId: campaignFilter } : {}),
        ...(sellerFilter ? { sellerId: sellerFilter } : {}),
        ...(fromDate ? { from: fromDate } : {}),
        ...(toDate ? { to: toDate } : {}),
      }),
  });

  const { data: selectedAccount, isLoading: accountLoading } = useQuery({
    queryKey: ['admin-seller-account', selectedSellerId],
    queryFn: () => getAdminSellerAccountRequest(selectedSellerId),
    enabled: Boolean(selectedSellerId) && activeTab === 'cash',
  });

  const movementMutation = useMutation({
    mutationFn: () =>
      createSellerMovementRequest(selectedSellerId, {
        type: movementType,
        amount: Number.parseInt(movementAmount, 10),
        notes: movementNotes.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedback({ type: 'ok', text: 'Movimiento registrado correctamente.' });
      setMovementAmount('');
      setMovementNotes('');
      void queryClient.invalidateQueries({ queryKey: ['admin-seller-account', selectedSellerId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-report'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-sellers-commissions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'No se pudo registrar el movimiento',
      });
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
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <UserCheck className="h-6 w-6 text-blue-600" />
            Vendedores, Comisiones y Caja
          </h1>
          <p className="text-sm text-slate-500">
            Control de ventas por vendedor, esquemas de comisión, fondo de caja, cobros y giros.
          </p>
        </div>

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
      </div>

      {feedback ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold underline"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      {/* TAB 1: REPORTS */}
      {activeTab === 'reports' ? (
        <div className="space-y-5">
          <div className="rounded-2xl border bg-white p-4 shadow-sm grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Campaña
              </label>
              <select
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm bg-white"
              >
                <option value="">Todas las campañas</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Vendedor
              </label>
              <select
                value={sellerFilter}
                onChange={(e) => setSellerFilter(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm bg-white"
              >
                <option value="">Todos los vendedores</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Desde
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Hasta
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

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
                <p className="mt-1 text-xl font-extrabold text-blue-800 dark:text-blue-300">
                  {formatCRC(report.totals.totalBalance)}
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
              No hay vendedores registrados aún. Creá un usuario con rol SELLER en Configuración.
            </div>
          ) : (
            <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
              <div className="divide-y sm:hidden">
                {report.rows.map((r) => (
                  <div key={r.sellerId} className="p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{r.name}</span>
                      <span className="text-xs font-semibold text-slate-500">
                        {(r.defaultCommissionBps / 100).toFixed(2)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-xs text-slate-600">
                      <span>Bruto: {formatCRC(r.grossSales)}</span>
                      <span>Comisión: {formatCRC(r.commissionEarned)}</span>
                      <span>Efectivo: {formatCRC(r.cashSales)}</span>
                      <span>SINPE: {formatCRC(r.sinpeSales)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-bold text-blue-700">
                        Saldo: {formatCRC(r.currentBalance)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSellerId(r.sellerId);
                          setActiveTab('cash');
                        }}
                        className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700"
                      >
                        Gestionar caja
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
                        <td className="px-4 py-3 font-extrabold text-blue-800">
                          {formatCRC(r.currentBalance)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSellerId(r.sellerId);
                              setActiveTab('cash');
                            }}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                          >
                            Caja / Pagos
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: CASH / COLLECTIONS / PAYOUTS */}
      {activeTab === 'cash' ? (
        <div className="space-y-5">
          <div className="rounded-2xl border bg-white p-5 shadow-sm grid gap-4 lg:grid-cols-[280px_1fr]">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                Vendedor seleccionado
              </label>
              <select
                value={selectedSellerId}
                onChange={(e) => setSelectedSellerId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm font-semibold bg-white"
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {selectedAccount ? (
                <div className="mt-4 space-y-2 rounded-xl bg-slate-50 border p-3.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fondo de caja:</span>
                    <span className="font-bold">
                      {formatCRC(selectedAccount.seller.cashFundAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Saldo actual:</span>
                    <span className="font-extrabold text-blue-700">
                      {formatCRC(selectedAccount.currentBalance)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 pt-1 border-t">
                    {selectedAccount.currentBalance > 0
                      ? 'Positivo = el vendedor debe entregar este monto.'
                      : selectedAccount.currentBalance < 0
                        ? 'Negativo = Premiático le debe este monto al vendedor.'
                        : 'Cuenta al día (₡0).'}
                  </p>
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                movementMutation.mutate();
              }}
              className="space-y-4"
            >
              <h2 className="text-base font-bold text-slate-900">
                Registrar cobro, giro o fondo de caja
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tipo de movimiento
                  </label>
                  <select
                    value={movementType}
                    onChange={(e) =>
                      setMovementType(
                        e.target.value as
                          | 'COLLECTION'
                          | 'PAYOUT'
                          | 'OPENING_FUND'
                          | 'FUND_RETURN'
                          | 'ADJUSTMENT',
                      )
                    }
                    className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
                  >
                    <option value="COLLECTION">Cobro al vendedor (entrega efectivo)</option>
                    <option value="PAYOUT">Pago / giro al vendedor (comisión)</option>
                    <option value="OPENING_FUND">Asignar fondo de caja</option>
                    <option value="FUND_RETURN">Devolución de fondo de caja</option>
                    <option value="ADJUSTMENT">Ajuste manual (+/-)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Monto (CRC)
                  </label>
                  <input
                    required
                    type="number"
                    value={movementAmount}
                    onChange={(e) => setMovementAmount(e.target.value)}
                    placeholder="10000"
                    className="w-full rounded-xl border px-3 py-2 text-sm"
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
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={movementMutation.isPending || !selectedSellerId}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {movementType === 'PAYOUT' ? (
                    <ArrowUpCircle className="h-4 w-4" />
                  ) : (
                    <ArrowDownCircle className="h-4 w-4" />
                  )}
                  Registrar movimiento
                </button>
              </div>
            </form>
          </div>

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
                      <div key={m.id} className="p-4 text-sm space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>{MOVEMENT_LABELS[m.type] ?? m.type}</span>
                          <span>{m.amount >= 0 ? `+${formatCRC(m.amount)}` : formatCRC(m.amount)}</span>
                        </div>
                        <p className="text-xs text-slate-500">{m.notes ?? '—'}</p>
                        <div className="flex justify-between text-xs text-slate-400">
                          <span>{new Date(m.createdAt).toLocaleString('es-CR')}</span>
                          <span>Saldo: {formatCRC(m.balanceAfter)}</span>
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
                          <th className="px-4 py-3">Monto</th>
                          <th className="px-4 py-3">Saldo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {selectedAccount.movements.map((m) => (
                          <tr key={m.id}>
                            <td className="px-4 py-3 text-xs text-slate-500">
                              {new Date(m.createdAt).toLocaleString('es-CR')}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {MOVEMENT_LABELS[m.type] ?? m.type}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">{m.notes ?? '—'}</td>
                            <td
                              className={`px-4 py-3 font-bold ${
                                m.amount >= 0 ? 'text-slate-900' : 'text-emerald-700'
                              }`}
                            >
                              {m.amount >= 0 ? `+${formatCRC(m.amount)}` : formatCRC(m.amount)}
                            </td>
                            <td className="px-4 py-3 font-bold text-blue-700">
                              {formatCRC(m.balanceAfter)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 3: COMMISSIONS */}
      {activeTab === 'commissions' ? (
        <div className="space-y-6">
          {matrixLoading ? (
            <TableSkeleton rows={4} />
          ) : (
            <>
              <div className="rounded-2xl border bg-white p-5 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Comisión base por vendedor
                </h2>
                <div className="divide-y">
                  {sellers.map((s) => (
                    <SellerDefaultCommissionRow
                      key={s.id}
                      seller={s}
                      onSave={(bps) =>
                        updateDefaultCommissionMutation.mutate({ id: s.id, bps })
                      }
                      isSaving={updateDefaultCommissionMutation.isPending}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Excepción de comisión por campaña y vendedor
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    upsertOverrideMutation.mutate();
                  }}
                  className="grid gap-3 sm:grid-cols-4 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Vendedor
                    </label>
                    <select
                      value={overrideSellerId}
                      onChange={(e) => setOverrideSellerId(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
                    >
                      {sellers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Campaña
                    </label>
                    <select
                      value={overrideCampaignId}
                      onChange={(e) => setOverrideCampaignId(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 text-sm bg-white"
                    >
                      {campaigns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Comisión (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={overridePercent}
                      onChange={(e) => setOverridePercent(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={upsertOverrideMutation.isPending}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
                  >
                    Guardar regla
                  </button>
                </form>

                {matrix && matrix.overrides.length > 0 ? (
                  <div className="divide-y rounded-xl border">
                    {matrix.overrides.map((ov) => (
                      <div
                        key={ov.id}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{ov.seller.name}</span>
                          <span className="text-slate-400 mx-2">·</span>
                          <span className="text-slate-700">{ov.campaign.title}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-emerald-700">
                            {(ov.commissionBps / 100).toFixed(2)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              deleteOverrideMutation.mutate({
                                sId: ov.sellerId,
                                cId: ov.campaignId,
                              })
                            }
                            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SellerDefaultCommissionRow({
  seller,
  onSave,
  isSaving,
}: {
  seller: { id: string; name: string; defaultCommissionBps: number };
  onSave: (bps: number) => void;
  isSaving: boolean;
}) {
  const [pct, setPct] = useState(String((seller.defaultCommissionBps / 100).toFixed(2)));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="font-semibold text-sm text-slate-900">{seller.name}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={100}
          step="0.5"
          value={pct}
          onChange={(e) => setPct(e.target.value)}
          className="w-24 rounded-lg border px-2.5 py-1.5 text-sm"
        />
        <span className="text-xs text-slate-500">%</span>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            const parsed = Number.parseFloat(pct);
            const bps = Number.isFinite(parsed)
              ? Math.max(0, Math.min(10000, Math.round(parsed * 100)))
              : 0;
            onSave(bps);
          }}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
        >
          Actualizar
        </button>
      </div>
    </div>
  );
}
