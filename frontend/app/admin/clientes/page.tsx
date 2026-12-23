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
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AdminModal } from '@/components/ui/admin-modal';
import { AppSelect } from '@/components/ui/app-select';
import { FieldErrorTooltip } from '@/components/ui/field-error-tooltip';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import {
  normalizePhoneInput,
  sanitizeInputText,
  validateCustomerField,
  type CustomerFieldName,
} from '@/lib/form-validators';
import {
  getAdminCustomerOrdersRequest,
  listAdminCustomersRequest,
  updateAdminCustomerRequest,
  type CustomerRow,
  type CustomerSortBy,
  type OrderFilter,
} from '@/services/admin';
import { listAdminCampaigns } from '@/services/campaigns';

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
  const [editFieldErrors, setEditFieldErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
  }>({});
  const [editTouchedFields, setEditTouchedFields] = useState<
    Partial<Record<CustomerFieldName, boolean>>
  >({});

  const handleEditFieldChange = (field: CustomerFieldName, value: string) => {
    if (field === 'fullName') setEditFullName(value);
    else if (field === 'phone') setEditPhone(value);
    else setEditEmail(value);

    if (editTouchedFields[field] || editFieldErrors[field]) {
      setEditFieldErrors((prev) => ({
        ...prev,
        [field]: validateCustomerField(field, value),
      }));
    }
  };

  const handleEditFieldBlur = (field: CustomerFieldName, value: string) => {
    setEditTouchedFields((prev) => ({ ...prev, [field]: true }));
    setEditFieldErrors((prev) => ({
      ...prev,
      [field]: validateCustomerField(field, value),
    }));
  };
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
    queryFn: () =>
      listAdminCustomersRequest({
        limit: pageSize,
        orderFilter,
        sortBy,
        q: debouncedSearch || undefined,
        campaignId: campaignId || undefined,
        cursor: pagination.currentCursor,
      }),
  });

  const filteredCustomers = data?.customers ?? [];
  const totalMatching = data?.totalMatching ?? filteredCustomers.length;

  const handleOpenCustomerOrders = async (c: CustomerRow) => {
    setLoadingOrdersId(c.id);
    try {
      const res = await getAdminCustomerOrdersRequest(c.id);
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
    mutationFn: updateAdminCustomerRequest,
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
          <AppSelect
            size="sm"
            value={orderFilter}
            onChange={(val) => setOrderFilter(val as OrderFilter)}
            ariaLabel="Filtrar por estado de pedidos"
            className="w-auto min-w-[160px]"
            options={[
              { value: 'ALL', label: 'Todos los estados' },
              { value: 'WITH_CONFIRMED', label: 'Con compras confirmadas' },
              { value: 'WITH_PENDING', label: 'Con pagos pendientes' },
              { value: 'NO_ORDERS', label: 'Sin pedidos' },
            ]}
          />

          <AppSelect
            size="sm"
            value={campaignId}
            onChange={setCampaignId}
            ariaLabel="Filtrar por campaña"
            className="w-auto min-w-[165px] max-w-[220px]"
            options={[
              { value: '', label: 'Todas las campañas' },
              ...(campaigns ?? []).map((camp) => ({
                value: camp.id,
                label: camp.title,
              })),
            ]}
          />

          <AppSelect
            size="sm"
            value={sortBy}
            onChange={(val) => setSortBy(val as CustomerSortBy)}
            ariaLabel="Ordenar clientes"
            className="w-auto min-w-[160px]"
            options={[
              { value: 'recent', label: 'Orden: Más recientes' },
              { value: 'oldest', label: 'Orden: Más antiguos' },
              { value: 'name_asc', label: 'Nombre: A → Z' },
              { value: 'name_desc', label: 'Nombre: Z → A' },
              { value: 'most_orders', label: 'Más pedidos' },
            ]}
          />

          <AppSelect
            size="sm"
            value={pageSize}
            onChange={(val) => setPageSize(val as '20' | '50' | '100')}
            ariaLabel="Clientes por página"
            className="w-auto min-w-[130px]"
            options={[
              { value: '20', label: '20 por página' },
              { value: '50', label: '50 por página' },
              { value: '100', label: '100 por página' },
            ]}
          />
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
          <span className="flex items-center gap-2 min-w-0 break-words">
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
            className="shrink-0 text-xs font-bold underline"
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c._count.orders > 0 ? (
                        <ActionIconButton
                          label={`Ver fichas (${c._count.orders})`}
                          tone="blue"
                          tooltipAlign="left"
                          disabled={isLoadingRow}
                          onClick={() => void handleOpenCustomerOrders(c)}
                        >
                          {isLoadingRow ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </ActionIconButton>
                      ) : null}
                      <ActionIconButton
                        label="Editar cliente"
                        tone="slate"
                        tooltipAlign="left"
                        onClick={() => openEditModal(c)}
                      >
                        <Pencil className="h-4 w-4" />
                      </ActionIconButton>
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
                              <ActionIconButton
                                label={isLoadingRow ? 'Cargando fichas...' : 'Ver fichas'}
                                tone="blue"
                                tooltipAlign="left"
                                disabled={isLoadingRow}
                                onClick={() => void handleOpenCustomerOrders(c)}
                              >
                                {isLoadingRow ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </ActionIconButton>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <ActionIconButton
                            label="Editar cliente"
                            tone="slate"
                            onClick={() => openEditModal(c)}
                          >
                            <Pencil className="h-4 w-4" />
                          </ActionIconButton>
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
      <AdminModal
        open={Boolean(editingCustomer)}
        onClose={() => setEditingCustomer(null)}
        isPending={updateMutation.isPending}
        title="Editar cliente"
      >
        {editingCustomer ? (
          <div className="space-y-4">
            {editError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {editError}
              </div>
            ) : null}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                setEditError(null);
                setEditTouchedFields({ fullName: true, phone: true, email: true });
                const cleanName = sanitizeInputText(editFullName);
                const cleanEmail = editEmail.trim().toLowerCase();
                const nextErrors: { fullName?: string; phone?: string; email?: string } = {
                  fullName: validateCustomerField('fullName', editFullName),
                  phone: validateCustomerField('phone', editPhone),
                  email: validateCustomerField('email', editEmail),
                };
                if (nextErrors.fullName || nextErrors.phone || nextErrors.email) {
                  setEditFieldErrors(nextErrors);
                  return;
                }
                setEditFieldErrors({});
                updateMutation.mutate({
                  id: editingCustomer.id,
                  fullName: cleanName,
                  phone: normalizePhoneInput(editPhone),
                  email: cleanEmail || null,
                });
              }}
              className="space-y-3"
            >
              <div className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  value={editFullName}
                  onChange={(e) => handleEditFieldChange('fullName', e.target.value)}
                  onBlur={(e) => handleEditFieldBlur('fullName', e.target.value)}
                  aria-invalid={Boolean(editFieldErrors.fullName)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    editFieldErrors.fullName
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={editFieldErrors.fullName} />
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Teléfono / WhatsApp *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={editPhone}
                  onChange={(e) => handleEditFieldChange('phone', e.target.value)}
                  onBlur={(e) => handleEditFieldBlur('phone', e.target.value)}
                  aria-invalid={Boolean(editFieldErrors.phone)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    editFieldErrors.phone
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={editFieldErrors.phone} />
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  inputMode="email"
                  value={editEmail}
                  onChange={(e) => handleEditFieldChange('email', e.target.value)}
                  onBlur={(e) => handleEditFieldBlur('email', e.target.value)}
                  placeholder="cliente@correo.com"
                  aria-invalid={Boolean(editFieldErrors.email)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    editFieldErrors.email
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={editFieldErrors.email} />
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-400">
                Los cambios se reflejarán automáticamente en los pedidos asociados, sorteos y
                consulta pública del cliente.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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
        ) : null}
      </AdminModal>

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
