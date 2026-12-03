'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Eye, Loader2, Pencil, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FichasModal, type FichasModalEntry } from '@/components/fichas-modal';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError, apiRequest } from '@/lib/api';

interface CustomerOrderRow {
  id: string;
  publicReference: string;
  status: string;
  campaign: { title: string };
  items: Array<{ comboNameSnapshot: string }>;
  participations: Array<{ number: string; status: string }>;
}

interface CustomerRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  createdAt: string;
  _count: { orders: number };
  orders?: CustomerOrderRow[];
}

export default function AdminClientesPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const pagination = useCursorPagination();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    pagination.reset();
  }, [debouncedSearch, pagination.reset]);
  const [selectedCustomer, setSelectedCustomer] = useState<{
    title: string;
    subtitle: string;
    entries: FichasModalEntry[];
  } | null>(null);

  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-customers', debouncedSearch, pagination.currentCursor],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '20' });
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (pagination.currentCursor) params.set('cursor', pagination.currentCursor);
      return apiRequest<{
        customers: CustomerRow[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(`/admin/customers?${params.toString()}`);
    },
  });

  const filteredCustomers = data?.customers ?? [];

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      fullName: string;
      phone: string;
      email: string | null;
    }) =>
      apiRequest<{ customer: CustomerRow; duplicateWarning: string | null }>(
        `/admin/customers/${encodeURIComponent(payload.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: payload.fullName,
            phone: payload.phone,
            email: payload.email,
          }),
        },
      ),
    onSuccess: (res) => {
      setEditingCustomer(null);
      setEditError(null);
      setFeedback({
        type: res.duplicateWarning ? 'warn' : 'ok',
        text: res.duplicateWarning
          ? `Cliente actualizado. Aviso: ${res.duplicateWarning}`
          : `Datos de "${res.customer.fullName}" actualizados correctamente.`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    },
    onError: (err) => {
      setEditError(err instanceof ApiError ? err.message : 'No se pudo actualizar el cliente');
    },
  });

  const openEditModal = (customer: CustomerRow) => {
    setEditingCustomer(customer);
    setEditFullName(customer.fullName);
    setEditPhone(customer.phone);
    setEditEmail(customer.email ?? '');
    setEditError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
          <p className="text-sm text-slate-500">Listado de compradores registrados en Premiático.</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar nombre, correo o teléfono..."
            className="w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {feedback ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'warn'
              ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'warn' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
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

      <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={5} columns={5} />
        ) : filteredCustomers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {searchTerm.trim()
              ? 'No se encontraron clientes con ese criterio.'
              : 'No hay clientes registrados aún.'}
          </div>
        ) : (
          <>
            {/* Vista móvil en cards */}
            <div className="divide-y sm:hidden">
              {filteredCustomers.map((c) => {
                const orders = c.orders ?? [];
                return (
                  <div key={c.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{c.fullName}</p>
                        <p className="text-xs text-slate-500 break-all">{c.email ?? 'Sin correo'}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{c.phone}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {c._count.orders} {c._count.orders === 1 ? 'pedido' : 'pedidos'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {orders.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCustomer({
                              title: c.fullName,
                              subtitle: `${c.phone} · ${c.email ?? 'Sin correo'}`,
                              entries: orders.map((order) => ({
                                label: `${order.publicReference} · ${order.campaign.title}`,
                                sublabel:
                                  order.items.map((i) => i.comboNameSnapshot).join(', ') || 'Combo',
                                numbers: order.participations ?? [],
                              })),
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ver fichas ({orders.length})
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vista desktop en tabla */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500 whitespace-nowrap">
                  <tr>
                    <th className="px-4 py-3">Nombre</th>
                    <th className="px-4 py-3">Correo</th>
                    <th className="px-4 py-3">Teléfono</th>
                    <th className="px-4 py-3">Pedidos / Fichas</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredCustomers.map((c) => {
                    const orders = c.orders ?? [];
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {c.fullName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {c.email ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.phone}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-700">
                              {c._count.orders} {c._count.orders === 1 ? 'pedido' : 'pedidos'}
                            </span>
                            {orders.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedCustomer({
                                    title: c.fullName,
                                    subtitle: `${c.phone} · ${c.email ?? 'Sin correo'}`,
                                    entries: orders.map((order) => ({
                                      label: `${order.publicReference} · ${order.campaign.title}`,
                                      sublabel:
                                        order.items.map((i) => i.comboNameSnapshot).join(', ') ||
                                        'Combo',
                                      numbers: order.participations ?? [],
                                    })),
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Ver
                              </button>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Editar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <CursorPagination
        page={pagination.page}
        itemCount={filteredCustomers.length}
        hasPrev={pagination.hasPrev}
        hasMore={Boolean(data?.hasMore)}
        isFetching={isFetching}
        onPrev={pagination.goPrev}
        onNext={() => pagination.goNext(data?.nextCursor ?? null)}
        itemLabel="clientes"
      />

      {/* Modal de edición de cliente */}
      {editingCustomer ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-slate-900">Editar cliente</h2>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {editError}
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate({
                  id: editingCustomer.id,
                  fullName: editFullName.trim(),
                  phone: editPhone.trim(),
                  email: editEmail.trim() || null,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  minLength={2}
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teléfono / WhatsApp *
                </label>
                <input
                  required
                  minLength={6}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo electrónico (opcional)
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="cliente@correo.com"
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                />
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border rounded-lg px-3 py-2">
                Los cambios se reflejarán automáticamente en los pedidos asociados, sorteos y
                consulta pública del cliente.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-xl border px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {updateMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <FichasModal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.title ?? ''}
        subtitle={selectedCustomer?.subtitle}
        entries={selectedCustomer?.entries ?? []}
      />
    </div>
  );
}
