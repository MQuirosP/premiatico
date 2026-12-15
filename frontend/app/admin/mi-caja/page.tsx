'use client';

import { useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { formatCRC } from '@/lib/utils';
import { getSellerAccountRequest, type SellerMovementType } from '@/services/sellers';

const MOVEMENT_LABELS: Record<SellerMovementType, string> = {
  OPENING_FUND: 'Fondo de caja asignado',
  FUND_RETURN: 'Devolución de fondo',
  CASH_SALE: 'Venta en efectivo (neto)',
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

export default function MiCajaPage() {
  const pagination = useCursorPagination();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['seller-account', pagination.currentCursor],
    queryFn: () => getSellerAccountRequest({ limit: 20, cursor: pagination.currentCursor }),
  });

  if (isLoading || !data) {
    return <TableSkeleton rows={5} />;
  }

  const balanceLabel =
    data.currentBalance > 0
      ? 'Efectivo por entregar a Premiático'
      : data.currentBalance < 0
        ? 'Comisión a tu favor por ventas SINPE (por cobrar)'
        : 'Cuenta al día';

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Wallet}
        title="Mi Caja y Comisiones"
        subtitle={`Comisión base: ${(data.seller.defaultCommissionBps / 100).toFixed(2)}%`}
      />

      <div className="grid gap-3.5 sm:grid-cols-3">
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            data.currentBalance < 0
              ? 'border-amber-200 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/40'
              : 'border-blue-200 bg-blue-50/50 dark:border-blue-800/60 dark:bg-blue-950/40'
          }`}
        >
          <p
            className={`text-xs font-bold uppercase ${
              data.currentBalance < 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {balanceLabel}
          </p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              data.currentBalance < 0
                ? 'text-amber-800 dark:text-amber-200'
                : 'text-blue-800 dark:text-blue-300'
            }`}
          >
            {formatCRC(Math.abs(data.currentBalance))}
          </p>
        </div>

        <div className="rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Ventas confirmadas</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            {formatCRC(data.confirmedSalesTotal)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {data.confirmedSalesCount} {data.confirmedSalesCount === 1 ? 'pedido' : 'pedidos'}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/40 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
            Comisiones ganadas
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {formatCRC(data.confirmedCommissionTotal)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
        <div className="border-b px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Movimientos de cuenta corriente</h2>
        </div>

        {data.movements.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">Aún no hay movimientos registrados.</div>
        ) : (
          <>
            <div className="divide-y sm:hidden">
              {data.movements.map((m) => (
                <div key={m.id} className="p-4 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        MOVEMENT_BADGES[m.type] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {MOVEMENT_LABELS[m.type] ?? m.type}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        m.amount < 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900'
                      }`}
                    >
                      {formatSignedCRC(m.amount)}
                    </span>
                  </div>
                  {m.notes ? <p className="text-xs text-slate-500">{m.notes}</p> : null}
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{new Date(m.createdAt).toLocaleString('es-CR')}</span>
                    <span
                      className={`tabular-nums font-bold ${getBalanceTextClass(m.balanceAfter)}`}
                    >
                      Saldo: {formatSignedCRC(m.balanceAfter)}
                    </span>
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
                    <th className="px-4 py-3 text-right">Saldo resultante</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString('es-CR')}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            MOVEMENT_BADGES[m.type] ?? 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {MOVEMENT_LABELS[m.type] ?? m.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{m.notes ?? '—'}</td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          m.amount < 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900'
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
    </div>
  );
}
