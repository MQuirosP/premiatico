'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  Megaphone,
  ShieldCheck,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { CampaignWizard } from '@/components/admin/campaign-wizard';
import { CampaignProgressBar } from '@/components/shared/campaign-progress';
import { FichasModal, type FichasModalEntry } from '@/components/shared/fichas-modal';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AdminModal } from '@/components/ui/admin-modal';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { AdminCampaignDetailSkeleton } from '@/components/ui/skeleton';
import { apiRequest, ApiError } from '@/lib/api';
import {
  CAMPAIGN_STATUS,
  ORDER_STATUS,
  ORDER_STATUS_LABELS,
  getCampaignStatusBadge,
  getLegalStatusBadge,
} from '@/lib/domain-constants';
import { formatCRC } from '@/lib/utils';
import { cancelAdminOrder, getAdminCampaignDetail } from '@/services/campaigns';

const ORDER_STATUS_LABEL = ORDER_STATUS_LABELS as Record<string, string>;

function CampaignDetailInner() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  const queryClient = useQueryClient();

  const [selectedFichas, setSelectedFichas] = useState<{
    title: string;
    subtitle: string;
    entries: FichasModalEntry[];
  } | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<{
    id: string;
    publicReference: string;
    channel?: 'WEB' | 'PARTNER';
    partnerCode?: string | null;
    customerName: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const pagination = useCursorPagination();

  const { data: campaign, isLoading, isError } = useQuery({
    queryKey: ['admin-campaign-detail', id],
    queryFn: () => getAdminCampaignDetail(id),
    enabled: Boolean(id),
  });

  const { data: ordersPage, isFetching: ordersFetching } = useQuery({
    queryKey: ['admin-campaign-orders', id, pagination.currentCursor],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '20' });
      if (pagination.currentCursor) params.set('cursor', pagination.currentCursor);
      return apiRequest<{
        orders: NonNullable<typeof campaign>['orders'];
        nextCursor: string | null;
        hasMore: boolean;
      }>(`/admin/campaigns/${encodeURIComponent(id)}/orders?${params.toString()}`);
    },
    enabled: Boolean(id),
  });

  const cancelOrderMutation = useMutation({
    mutationFn: (payload: { orderId: string; reason?: string }) =>
      cancelAdminOrder(payload.orderId, payload.reason),
    onSuccess: () => {
      setCancelError(null);
      setOrderToCancel(null);
      setCancelReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin-campaign-detail', id] });
    },
    onError: (err) => {
      setCancelError(err instanceof ApiError ? err.message : 'No se pudo anular la orden');
    },
  });

  if (!id) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/campanas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a campañas
        </Link>
        <p className="text-sm text-slate-500">No se especificó ninguna campaña.</p>
      </div>
    );
  }

  if (isLoading) {
    return <AdminCampaignDetailSkeleton />;
  }

  if (isError || !campaign) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/campanas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a campañas
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          No se pudo cargar la campaña solicitada.
        </div>
      </div>
    );
  }

  const orders = ordersPage?.orders ?? campaign.orders ?? [];
  const statusBadge = getCampaignStatusBadge(campaign.status);
  const legalBadge = getLegalStatusBadge(campaign.legalApprovalStatus);

  const ordersSection = (
    <section className="rounded-2xl border bg-white shadow-sm overflow-hidden">
      <div className="border-b px-6 py-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Users className="h-4 w-4 text-blue-600" />
          Órdenes y clientes participantes ({orders.length})
        </h2>
      </div>

      {orders.length === 0 ? (
        <div className="p-6 text-sm text-slate-500">
          Aún no hay órdenes registradas en esta campaña.
        </div>
      ) : (
        <>
          <div className="divide-y sm:hidden">
            {orders.map((order) => {
              const items = order.items ?? [];
              const participations = order.participations ?? [];
              const comboLabel = items.map((i) => i.comboNameSnapshot).join(', ') || '—';
              const canCancel =
                campaign.status === CAMPAIGN_STATUS.ACTIVE &&
                order.status !== ORDER_STATUS.CANCELLED &&
                order.status !== ORDER_STATUS.REJECTED &&
                order.status !== ORDER_STATUS.EXPIRED;

              return (
                <div key={order.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-slate-900">
                        {order.publicReference}
                      </div>
                      <div className="text-xs font-medium text-slate-800">
                        {order.customer?.fullName ?? '—'}
                      </div>
                      <div className="text-xs text-slate-500 break-all">
                        {order.customer?.phone ?? '—'} · {order.customer?.email ?? '—'}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 whitespace-nowrap shrink-0">
                      {ORDER_STATUS_LABEL[order.status] ?? order.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600">
                    <span className="font-medium text-slate-700">Combo:</span> {comboLabel}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatCRC(order.totalAmount)}
                    </span>
                    <div className="flex items-center gap-2">
                      {participations.length > 0 ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="text-xs font-medium text-slate-600">
                            {participations.length} fichas
                          </span>
                          <ActionIconButton
                            label={`Ver ${participations.length} fichas`}
                            tone="blue"
                            tooltipAlign="left"
                            onClick={() =>
                              setSelectedFichas({
                                title: `${order.publicReference} · ${order.customer?.fullName ?? 'Cliente'}`,
                                subtitle: campaign.title,
                                entries: [
                                  {
                                    label: comboLabel,
                                    sublabel: `${participations.length} fichas`,
                                    numbers: participations,
                                  },
                                ],
                              })
                            }
                          >
                            <Eye className="h-4 w-4" />
                          </ActionIconButton>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Sin números</span>
                      )}
                      {canCancel ? (
                        <ActionIconButton
                          label="Anular orden"
                          tone="red"
                          tooltipAlign="left"
                          onClick={() => {
                            setCancelError(null);
                            setCancelReason('');
                            setOrderToCancel({
                              id: order.id,
                              publicReference: order.publicReference,
                              channel: order.channel,
                              partnerCode: order.partnerCode,
                              customerName: order.customer?.fullName ?? 'Cliente',
                            });
                          }}
                        >
                          <XCircle className="h-4 w-4" />
                        </ActionIconButton>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3">Referencia</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Combo</th>
                  <th className="px-4 py-3">Fichas</th>
                  <th className="px-4 py-3">Monto</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => {
                  const items = order.items ?? [];
                  const participations = order.participations ?? [];
                  const comboLabel = items.map((i) => i.comboNameSnapshot).join(', ') || '—';
                  const canCancel =
                    campaign.status === CAMPAIGN_STATUS.ACTIVE &&
                    order.status !== ORDER_STATUS.CANCELLED &&
                    order.status !== ORDER_STATUS.REJECTED &&
                    order.status !== ORDER_STATUS.EXPIRED;

                  return (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {order.publicReference}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {order.customer?.fullName ?? '—'}
                        </div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          {order.customer?.phone ?? '—'} · {order.customer?.email ?? '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {comboLabel}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {participations.length > 0 ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="text-xs font-medium text-slate-600">
                              {participations.length} fichas
                            </span>
                            <ActionIconButton
                              label={`Ver ${participations.length} fichas`}
                              tone="blue"
                              tooltipAlign="left"
                              onClick={() =>
                                setSelectedFichas({
                                  title: `${order.publicReference} · ${order.customer?.fullName ?? 'Cliente'}`,
                                  subtitle: campaign.title,
                                  entries: [
                                    {
                                      label: comboLabel,
                                      sublabel: `${participations.length} fichas`,
                                      numbers: participations,
                                    },
                                  ],
                                })
                              }
                            >
                              <Eye className="h-4 w-4" />
                            </ActionIconButton>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sin números</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {formatCRC(order.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                        {ORDER_STATUS_LABEL[order.status] ?? order.status}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {canCancel ? (
                          <ActionIconButton
                            label="Anular orden"
                            tone="red"
                            onClick={() => {
                              setCancelError(null);
                              setCancelReason('');
                              setOrderToCancel({
                                id: order.id,
                                publicReference: order.publicReference,
                                channel: order.channel,
                                partnerCode: order.partnerCode,
                                customerName: order.customer?.fullName ?? 'Cliente',
                              });
                            }}
                          >
                            <XCircle className="h-4 w-4" />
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
      {ordersPage ? (
        <div className="border-t px-6 py-3">
          <CursorPagination
            page={pagination.page}
            itemCount={orders.length}
            hasPrev={pagination.hasPrev}
            hasMore={ordersPage.hasMore}
            isFetching={ordersFetching}
            onPrev={pagination.goPrev}
            onNext={() => pagination.goNext(ordersPage.nextCursor)}
            itemLabel="órdenes"
          />
        </div>
      ) : null}
    </section>
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={Megaphone}
        title={campaign.title}
        subtitle="Configuración integral, premios, combos y seguimiento de órdenes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/campanas"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver
            </Link>
            <Link
              href={`/admin/sorteos?campaignId=${encodeURIComponent(campaign.id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 active:scale-95 transition dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
            >
              <Trophy className="h-3.5 w-3.5" />
              Centro de Sorteos
            </Link>
            {campaign.status === CAMPAIGN_STATUS.ACTIVE ||
            campaign.status === CAMPAIGN_STATUS.CLOSED ? (
              <Link
                href={`/campana?slug=${encodeURIComponent(campaign.slug)}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800"
              >
                Ver página pública <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        }
      />

      {/* Estado y Progreso */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${legalBadge.className}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Legal: {legalBadge.label}
            {campaign.legalApprovalReference ? ` · ${campaign.legalApprovalReference}` : ''}
          </span>
        </div>

        <CampaignProgressBar progress={campaign.progress} showAvailable />
      </section>

      <CampaignWizard
        campaign={campaign}
        ordersCount={orders.length}
        ordersSlot={ordersSection}
      />

      <FichasModal
        open={Boolean(selectedFichas)}
        onClose={() => setSelectedFichas(null)}
        title={selectedFichas?.title ?? ''}
        subtitle={selectedFichas?.subtitle}
        entries={selectedFichas?.entries ?? []}
      />

      <AdminModal
        open={Boolean(orderToCancel)}
        onClose={() => setOrderToCancel(null)}
        isPending={cancelOrderMutation.isPending}
        title={orderToCancel ? `Anular orden ${orderToCancel.publicReference}` : ''}
      >
        {orderToCancel ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Cliente:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {orderToCancel.customerName}
              </span>
              . Esta acción cancelará la orden y liberará los números asignados.
            </p>

            {orderToCancel.channel === 'PARTNER' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                Esta orden proviene de <strong>{orderToCancel.partnerCode ?? 'PARTNER'}</strong>.
                Anularla aquí liberará los números en Premiático, pero si el tiquete sigue activo en Bancas
                debés anularlo también allá para revertir crédito y estado de cuenta.
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motivo
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ej: Anulado en Bancas / solicitud del cliente"
                maxLength={250}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {cancelError && (
              <div className="rounded-xl bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {cancelError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={cancelOrderMutation.isPending}
                onClick={() => setOrderToCancel(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={cancelOrderMutation.isPending}
                onClick={() =>
                  cancelOrderMutation.mutate({
                    orderId: orderToCancel.id,
                    reason: cancelReason.trim() || undefined,
                  })
                }
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 active:scale-95 transition"
              >
                {cancelOrderMutation.isPending ? 'Anulando...' : 'Confirmar anulación'}
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}

export default function AdminCampaignDetailPage() {
  return (
    <Suspense fallback={<AdminCampaignDetailSkeleton />}>
      <CampaignDetailInner />
    </Suspense>
  );
}
