'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  Filter,
  Loader2,
  Pencil,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { FichasModal, type FichasModalEntry } from '@/components/shared/fichas-modal';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ViewChip } from '@/components/ui/view-chip';
import { ApiError, apiRequest } from '@/lib/api';
import { listAdminCampaigns } from '@/services/campaigns';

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
}

type OrderFilter = 'ALL' | 'WITH_CONFIRMED' | 'WITH_PENDING' | 'NO_ORDERS';
type CustomerSortBy = 'recent' | 'oldest' | 'name_asc' | 'name_desc' | 'most_orders';

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export default function AdminClientesPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('ALL');
  const [campaignId, setCampaignId] = useState('');
  const [sortBy, setSortBy] = useState<CustomerSortBy>('recent');
  const [pageSize, setPageSize] = useState<'20' | '50' | '100'>('20');
  const [loadingOrdersId, setLoadingOrdersId] = useState<string | null>(null);
  const pagination = useCursorPagination();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    pagination.reset();
  }, [debouncedSearch, orderFilter, campaignId, sortBy, pageSize, pagination.reset]);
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

  const { data: campaigns } = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: listAdminCampaigns,
    staleTime: 60_000,
  });

  const { data, isLoading, isFetching } = useQuery({
    queryKey: [
      'admin-customers',
      debouncedSearch,
      orderFilter,
      campaignId,
      sortBy,
      pageSize,
      pagination.currentCursor,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: pageSize,
        orderFilter,
        sortBy,
      });
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (campaignId) params.set('campaignId', campaignId);
      if (pagination.currentCursor) params.set('cursor', pagination.currentCursor);
      return apiRequest<{
        customers: CustomerRow[];
        nextCursor: string | null;
        hasMore: boolean;
        totalMatching: number;
      }>(`/admin/customers?${params.toString()}`);
    },
  });

  const filteredCustomers = data?.customers ?? [];
  const totalMatching = data?.totalMatching ?? filteredCustomers.length;

  const handleOpenCustomerOrders = async (c: CustomerRow) => {
    setLoadingOrdersId(c.id);
    try {
      const res = await apiRequest<{ orders: CustomerOrderRow[] }>(
        `/admin/customers/${encodeURIComponent(c.id)}/orders`,
      );
      setSelectedCustomer({
        title: c.fullName,
        subtitle: `${c.phone} · ${c.email ?? 'Sin correo'}`,
        entries: res.orders.map((order) => ({
          label: `${order.publicReference} · ${order.campaign.title}`,
          sublabel: order.items.map((i) => i.comboNameSnapshot).join(', ') || 'Combo',
          numbers: order.participations ?? [],
        })),
      });
    } catch (err) {
      setFeedback({
        type: 'warn',
        text: err instanceof ApiError ? err.message : 'No se pudieron cargar las fichas del cliente',
      });
    } finally {
      setLoadingOrdersId(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredCustomers.length === 0) return;
    const header = ['Nombre', 'Teléfono', 'Correo', 'Pedidos', 'Fecha registro'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...filteredCustomers.map((c) =>
        [
          c.fullName,
          c.phone,
          c.email ?? '',
          String(c._count.orders),
          new Date(c.createdAt).toLocaleDateString('es-CR'),
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clientes-premiatico-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
      <AdminPageHeader
        icon={Users}
        title="Clientes"
        subtitle="Listado de compradores registrados en Premiático."
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar nombre, correo o teléfono..."
                className="w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredCustomers.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        }
      />

      {/* Barra de filtros y ordenamiento */}
      <div className="rounded-xl border bg-white p-3.5 shadow-sm flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <Filter className="h-3.5 w-3.5" />
            Filtros:
          </span>
          <select
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value as OrderFilter)}
            className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Todos los estados</option>
            <option value="WITH_CONFIRMED">Con compras confirmadas</option>
            <option value="WITH_PENDING">Con pagos pendientes</option>
            <option value="NO_ORDERS">Sin pedidos</option>
          </select>

          <select
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 max-w-[200px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Todas las campañas</option>
            {(campaigns ?? []).map((camp) => (
              <option key={camp.id} value={camp.id}>
                {camp.title}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CustomerSortBy)}
            className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="recent">Orden: Más recientes</option>
            <option value="oldest">Orden: Más antiguos</option>
            <option value="name_asc">Nombre: A → Z</option>
            <option value="name_desc">Nombre: Z → A</option>
            <option value="most_orders">Más pedidos</option>
          </select>

          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as '20' | '50' | '100')}
            className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="20">20 por página</option>
            <option value="50">50 por página</option>
            <option value="100">100 por página</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {totalMatching.toLocaleString('es-CR')}{' '}
            {totalMatching === 1 ? 'cliente encontrado' : 'clientes encontrados'}
          </span>
          {orderFilter !== 'ALL' || campaignId || sortBy !== 'recent' || searchTerm ? (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setOrderFilter('ALL');
                setCampaignId('');
                setSortBy('recent');
              }}
              className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Limpiar
            </button>
          ) : null}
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
                const isLoadingRow = loadingOrdersId === c.id;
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
                      {c._count.orders > 0 ? (
                        <button
                          type="button"
                          disabled={isLoadingRow}
                          onClick={() => void handleOpenCustomerOrders(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                        >
                          {isLoadingRow ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          Ver fichas ({c._count.orders})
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
                    const isLoadingRow = loadingOrdersId === c.id;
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
                            {c._count.orders > 0 ? (
                              <ViewChip
                                label={isLoadingRow ? 'Cargando...' : 'Ver'}
                                onClick={() => void handleOpenCustomerOrders(c)}
                              />
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:shadow-sm active:scale-95 transition"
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
