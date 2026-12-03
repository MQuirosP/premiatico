'use client';

import { useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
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

export default function MiCajaPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['seller-account'],
    queryFn: getSellerAccountRequest,
  });

  if (isLoading || !data) {
    return <TableSkeleton rows={5} />;
  }

  const balanceLabel =
    data.currentBalance > 0
      ? 'Por entregar a Premiático'
      : data.currentBalance < 0
        ? 'Saldo a tu favor (por cobrar)'
        : 'Cuenta al día';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Wallet className="h-6 w-6 text-blue-600" />
          Mi Caja y Comisiones
        </h1>
        <p className="text-sm text-slate-500">
          Comisión base:{' '}
          <strong>{(data.seller.defaultCommissionBps / 100).toFixed(2)}%</strong>
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Fondo de caja</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatCRC(data.seller.cashFundAmount)}
          </p>
        </div>

        <div className="rounded-2xl border bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-400">Ventas confirmadas</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatCRC(data.confirmedSalesTotal)}
          </p>
          <p className="text-xs text-slate-500">{data.confirmedSalesCount} órdenes</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/40 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
            Comisiones ganadas
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {formatCRC(data.confirmedCommissionTotal)}
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 dark:border-blue-800/60 dark:bg-blue-950/40 p-4 shadow-sm">
          <p className="text-xs font-bold uppercase text-blue-700 dark:text-blue-400">
            {balanceLabel}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-blue-800 dark:text-blue-300">
            {formatCRC(Math.abs(data.currentBalance))}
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
                <div key={m.id} className="p-4 space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {MOVEMENT_LABELS[m.type] ?? m.type}
                    </span>
                    <span
                      className={`font-bold ${m.amount >= 0 ? 'text-slate-900' : 'text-emerald-700'}`}
                    >
                      {m.amount >= 0 ? `+${formatCRC(m.amount)}` : formatCRC(m.amount)}
                    </span>
                  </div>
                  {m.notes ? <p className="text-xs text-slate-500">{m.notes}</p> : null}
                  <div className="flex items-center justify-between text-xs text-slate-400">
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
                    <th className="px-4 py-3">Saldo resultante</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(m.createdAt).toLocaleString('es-CR')}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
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
    </div>
  );
}
