'use client';

import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { formatCRC } from '@/lib/utils';
import { listSellerOrdersRequest } from '@/services/sellers';

function formatStatusBadge(status: string) {
  switch (status) {
    case 'CONFIRMED':
      return { label: 'Confirmada', className: 'bg-emerald-100 text-emerald-700' };
    case 'UNDER_REVIEW':
      return { label: 'En revisión', className: 'bg-amber-100 text-amber-800' };
    case 'PENDING_PAYMENT':
      return { label: 'Pendiente SINPE', className: 'bg-blue-100 text-blue-700' };
    case 'CANCELLED':
      return { label: 'Anulada', className: 'bg-red-100 text-red-700' };
    default:
      return { label: status, className: 'bg-slate-100 text-slate-600' };
  }
}

export default function MisVentasPage() {
  const pagination = useCursorPagination();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['seller-orders', pagination.currentCursor],
    queryFn: () => listSellerOrdersRequest({ limit: 20, cursor: pagination.currentCursor }),
  });

  const orders = data?.orders ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-blue-600" />
          Mis Ventas
        </h1>
        <p className="text-sm text-slate-500">
          Historial de pases emitidos en efectivo y por QR SINPE Móvil.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
          Aún no tenés ventas registradas.
        </div>
      ) : (
        <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
          <div className="divide-y sm:hidden">
            {orders.map((order) => {
              const badge = formatStatusBadge(order.status);
              const method = order.payments[0]?.method === 'CASH' ? 'Efectivo' : 'SINPE QR';
              return (
                <div key={order.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-blue-700">
                      {order.publicReference}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{order.campaign.title}</p>
                  <p className="text-xs text-slate-500">
                    {order.customer.fullName} ({order.customer.phone}) · {method}
                  </p>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="font-bold text-slate-900">
                      Total: {formatCRC(order.totalAmount)}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      Comisión: {formatCRC(order.commissionAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Referencia</th>
                  <th className="px-4 py-3">Campaña</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Método</th>
                  <th className="px-4 py-3">Monto</th>
                  <th className="px-4 py-3">Comisión</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => {
                  const badge = formatStatusBadge(order.status);
                  const method = order.payments[0]?.method === 'CASH' ? 'Efectivo' : 'SINPE QR';
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-blue-700">
                        {order.publicReference}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {order.campaign.title}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{order.customer.fullName}</div>
                        <div className="text-xs text-slate-500">{order.customer.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700">{method}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {formatCRC(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {formatCRC(order.commissionAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(order.createdAt).toLocaleString('es-CR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CursorPagination
        page={pagination.page}
        itemCount={orders.length}
        hasPrev={pagination.hasPrev}
        hasMore={Boolean(data?.hasMore)}
        isFetching={isFetching}
        onPrev={pagination.goPrev}
        onNext={() => pagination.goNext(data?.nextCursor ?? null)}
        itemLabel="ventas"
      />
    </div>
  );
}
