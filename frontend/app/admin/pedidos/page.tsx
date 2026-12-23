'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  FileCheck2,
  Loader2,
  Receipt,
  Search,
  Ticket,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ProofReviewModal } from '@/components/admin/proof-review-modal';
import { FichasModal, type FichasModalEntry } from '@/components/shared/fichas-modal';
import { CursorPagination, useCursorPagination } from '@/components/ui/cursor-pagination';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { AdminModal } from '@/components/ui/admin-modal';
import { AppSelect } from '@/components/ui/app-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { PAYMENT_STATUS_BADGES } from '@/lib/domain-constants';
import { formatCRC } from '@/lib/utils';
import {
  approveAdminPaymentRequest,
  listAdminPaymentsRequest,
  rejectAdminPaymentRequest,
  uploadAdminPaymentProofRequest,
  type AdminPaymentRow,
} from '@/services/admin-payments';
import { cancelAdminOrder } from '@/services/campaigns';
import { listCommissionMatrixRequest } from '@/services/sellers';

const STATUS_BADGES = PAYMENT_STATUS_BADGES as Record<
  string,
  { label: string; className: string }
>;

const VALID_STATUS_FILTERS = new Set([
  'UNDER_REVIEW',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
  'ALL',
]);

export default function AdminPedidosPage() {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('UNDER_REVIEW');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('status');
    if (param && VALID_STATUS_FILTERS.has(param)) {
      setStatusFilter(param);
    }
  }, []);
  const [campaignFilter, setCampaignFilter] = useState<string>('ACTIVE_ONLY');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const pagination = useCursorPagination();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    pagination.reset();
  }, [statusFilter, campaignFilter, channelFilter, debouncedSearch, pagination.reset]);
  const [orderToCancel, setOrderToCancel] = useState<{
    id: string;
    publicReference: string;
    channel?: 'WEB' | 'PARTNER' | 'SELLER';
    partnerCode?: string | null;
    seller?: { id: string; name: string } | null;
    customerName: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [paymentToApprove, setPaymentToApprove] = useState<{
    id: string;
    publicReference: string;
    customerName: string;
    amount: number;
  } | null>(null);
  const [selectedProof, setSelectedProof] = useState<{
    payment: AdminPaymentRow;
    url: string;
    mimeType: string;
  } | null>(null);
  const [selectedFichas, setSelectedFichas] = useState<{
    title: string;
    subtitle: string;
    entries: FichasModalEntry[];
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('Comprobante rechazado en revisión manual');
  const [paymentToReject, setPaymentToReject] = useState<{
    id: string;
    publicReference: string;
    customerName: string;
    amount: number;
  } | null>(null);
  const [rejectModalReason, setRejectModalReason] = useState(
    'Comprobante rechazado en revisión manual',
  );
  const [rejectModalError, setRejectModalError] = useState<string | null>(null);
  const proofFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadProofTargetId, setUploadProofTargetId] = useState<string | null>(null);
  const [pendingToApprove, setPendingToApprove] = useState<{
    id: string;
    publicReference: string;
    customerName: string;
    amount: number;
  } | null>(null);
  const [pendingApproveNote, setPendingApproveNote] = useState('');
  const [pendingApproveError, setPendingApproveError] = useState<string | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: [
      'admin-payments',
      statusFilter,
      campaignFilter,
      channelFilter,
      debouncedSearch,
      pagination.currentCursor,
    ],
    queryFn: () =>
      listAdminPaymentsRequest({
        limit: 20,
        status: statusFilter,
        campaign: campaignFilter,
        channel: channelFilter,
        q: debouncedSearch || undefined,
        cursor: pagination.currentCursor,
      }),
  });

  const { data: sellersMatrix } = useQuery({
    queryKey: ['admin-sellers-commissions'],
    queryFn: listCommissionMatrixRequest,
    staleTime: 60_000,
  });

  const campaignOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of sellersMatrix?.campaigns ?? []) {
      map.set(c.slug, c.title);
    }
    for (const p of data?.payments ?? []) {
      map.set(p.order.campaign.slug, p.order.campaign.title);
    }
    return Array.from(map.entries());
  }, [sellersMatrix?.campaigns, data?.payments]);

  const sellerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sellersMatrix?.sellers ?? []) {
      map.set(s.id, s.name);
    }
    for (const p of data?.payments ?? []) {
      if (p.order.channel === 'SELLER' && p.order.seller?.id) {
        map.set(p.order.seller.id, p.order.seller.name);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [sellersMatrix?.sellers, data?.payments]);

  const filteredPayments = data?.payments ?? [];

  const cancelOrderMutation = useMutation({
    mutationFn: (payload: { orderId: string; reason?: string }) =>
      cancelAdminOrder(payload.orderId, payload.reason),
    onSuccess: () => {
      setCancelError(null);
      setOrderToCancel(null);
      setCancelReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      setCancelError(err instanceof ApiError ? err.message : 'No se pudo anular la orden');
    },
  });

  const approveMutation = useMutation({
    mutationFn: (paymentId: string) => approveAdminPaymentRequest(paymentId),
    onSuccess: () => {
      setErrorMsg(null);
      setActionFeedback('Pago aprobado y fichas confirmadas.');
      setSelectedProof(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Error al aprobar pago');
    },
  });

  const approveWithNoteMutation = useMutation({
    mutationFn: ({ paymentId, reviewNotes }: { paymentId: string; reviewNotes: string }) =>
      approveAdminPaymentRequest(paymentId, reviewNotes),
    onSuccess: () => {
      setErrorMsg(null);
      setActionFeedback('Pago aprobado con nota y fichas confirmadas.');
      setPendingToApprove(null);
      setPendingApproveNote('');
      setPendingApproveError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      setPendingApproveError(err instanceof ApiError ? err.message : 'Error al aprobar pago');
    },
  });

  const attachProofMutation = useMutation({
    mutationFn: ({ paymentId, file }: { paymentId: string; file: File }) =>
      uploadAdminPaymentProofRequest(paymentId, file),
    onSuccess: () => {
      setErrorMsg(null);
      setActionFeedback('Comprobante adjuntado correctamente.');
      setUploadProofTargetId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      setUploadProofTargetId(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'Error al adjuntar comprobante');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      rejectAdminPaymentRequest(paymentId, reason),
    onSuccess: () => {
      setErrorMsg(null);
      setActionFeedback('Pago rechazado y fichas liberadas.');
      setSelectedProof(null);
      setPaymentToReject(null);
      setRejectModalError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Error al rechazar pago';
      setErrorMsg(msg);
      setRejectModalError(msg);
    },
  });

  const renderReviewActions = (p: AdminPaymentRow, canCancelOrder: boolean, alignRight = false) => {
    const isApprovingRow =
      (approveMutation.isPending && approveMutation.variables === p.id) ||
      (approveWithNoteMutation.isPending && approveWithNoteMutation.variables?.paymentId === p.id);
    const isAttachingProof =
      attachProofMutation.isPending && attachProofMutation.variables?.paymentId === p.id;
    const isRejectingRow =
      rejectMutation.isPending && rejectMutation.variables?.paymentId === p.id;
    const isCancellingRow =
      cancelOrderMutation.isPending && cancelOrderMutation.variables?.orderId === p.order.id;
    const rowBusy = isApprovingRow || isAttachingProof || isRejectingRow || isCancellingRow;

    const openCancelModal = () => {
      setCancelError(null);
      setCancelReason('');
      setOrderToCancel({
        id: p.order.id,
        publicReference: p.order.publicReference,
        channel: p.order.channel,
        partnerCode: p.order.partnerCode,
        customerName: p.order.customer.fullName,
      });
    };

    const tooltipAlign = alignRight ? 'right' : 'left';

    return (
      <div className={`inline-flex flex-wrap items-center gap-1.5 ${alignRight ? 'justify-end' : ''}`}>
        {p.status === 'PENDING' && p.order.status === 'PENDING_PAYMENT' ? (
          <>
            <ActionIconButton
              label={isAttachingProof ? 'Subiendo comprobante...' : 'Adjuntar comprobante'}
              tone="blue"
              tooltipAlign={tooltipAlign}
              disabled={rowBusy}
              onClick={() => {
                setUploadProofTargetId(p.id);
                proofFileInputRef.current?.click();
              }}
            >
              {isAttachingProof ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
            </ActionIconButton>
            <ActionIconButton
              label="Aprobar con nota"
              tone="emerald"
              tooltipAlign={tooltipAlign}
              disabled={rowBusy}
              onClick={() => {
                setPendingApproveError(null);
                setPendingApproveNote('');
                setPendingToApprove({
                  id: p.id,
                  publicReference: p.order.publicReference,
                  customerName: p.order.customer.fullName,
                  amount: p.amount,
                });
              }}
            >
              <Check className="h-4 w-4" />
            </ActionIconButton>
          </>
        ) : null}

        {p.status === 'UNDER_REVIEW' ? (
          <>
            <ActionIconButton
              label={isApprovingRow ? 'Aprobando pago...' : 'Aprobar pago'}
              tone="emerald"
              tooltipAlign={tooltipAlign}
              disabled={rowBusy}
              onClick={() =>
                setPaymentToApprove({
                  id: p.id,
                  publicReference: p.order.publicReference,
                  customerName: p.order.customer.fullName,
                  amount: p.amount,
                })
              }
            >
              {isApprovingRow ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
            </ActionIconButton>
            <ActionIconButton
              label={isRejectingRow ? 'Rechazando pago...' : 'Rechazar pago'}
              tone="red"
              tooltipAlign={tooltipAlign}
              disabled={rowBusy}
              onClick={() => {
                setRejectModalError(null);
                setRejectModalReason(rejectReason);
                setPaymentToReject({
                  id: p.id,
                  publicReference: p.order.publicReference,
                  customerName: p.order.customer.fullName,
                  amount: p.amount,
                });
              }}
            >
              {isRejectingRow ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <X className="h-4 w-4" />
              )}
            </ActionIconButton>
          </>
        ) : null}

        {canCancelOrder ? (
          <ActionIconButton
            label={isCancellingRow ? 'Anulando orden...' : 'Anular orden'}
            tone="red"
            tooltipAlign={tooltipAlign}
            disabled={rowBusy}
            onClick={openCancelModal}
          >
            {isCancellingRow ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
          </ActionIconButton>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Receipt}
        title="Pedidos y revisión SINPE"
        subtitle="Verificá comprobantes bancarios antes de confirmar las fichas del cliente."
      />

      {errorMsg ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      ) : null}

      <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar ref, cliente, tel o correo..."
              className="w-full rounded-lg border pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          <AppSelect
            size="sm"
            value={campaignFilter}
            onChange={setCampaignFilter}
            ariaLabel="Filtrar por campaña"
            searchable={campaignOptions.length > 6}
            searchPlaceholder="Buscar campaña..."
            className="sm:w-52"
            options={[
              { value: 'ACTIVE_ONLY', label: 'Campañas activas' },
              { value: 'ALL', label: 'Todas las campañas' },
              ...campaignOptions.map(([slug, title]) => ({
                value: slug,
                label: title,
              })),
            ]}
          />
          <AppSelect
            size="sm"
            value={
              channelFilter === 'ALL_SELLERS' || channelFilter.startsWith('SELLER:')
                ? 'ALL_SELLERS'
                : channelFilter
            }
            onChange={setChannelFilter}
            ariaLabel="Filtrar por canal"
            className="sm:w-44"
            options={[
              { value: 'ALL', label: 'Todos los canales' },
              { value: 'WEB', label: 'Solo Web' },
              { value: 'ALL_SELLERS', label: 'Vendedores' },
              { value: 'PARTNER', label: 'Bancas / Partner' },
            ]}
          />
          {channelFilter === 'ALL_SELLERS' || channelFilter.startsWith('SELLER:') ? (
            <AppSelect
              size="sm"
              value={channelFilter}
              onChange={setChannelFilter}
              ariaLabel="Filtrar por vendedor"
              searchable={sellerOptions.length > 5}
              searchPlaceholder="Buscar vendedor..."
              className="sm:w-52"
              options={[
                { value: 'ALL_SELLERS', label: 'Todos los vendedores' },
                ...sellerOptions.map(([id, name]) => ({
                  value: `SELLER:${id}`,
                  label: name,
                })),
              ]}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'UNDER_REVIEW', label: 'En revisión SINPE' },
            { key: 'PENDING', label: 'Pendientes' },
            { key: 'APPROVED', label: 'Aprobados' },
            { key: 'REJECTED', label: 'Rechazados SINPE' },
            { key: 'CANCELLED', label: 'Anulados' },
            { key: 'ALL', label: 'Todos' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-blue-600 text-white'
                  : 'border bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionFeedback ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span className="min-w-0 break-words">{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="shrink-0 rounded-full px-2 py-0.5 text-[11px] hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
          >
            Cerrar
          </button>
        </div>
      ) : null}

      <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : filteredPayments.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No hay pagos que coincidan con los filtros seleccionados.
            </p>
            {statusFilter !== 'ALL' ||
            campaignFilter !== 'ALL' ||
            channelFilter !== 'ALL' ||
            searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setCampaignFilter('ALL');
                  setChannelFilter('ALL');
                  setSearchTerm('');
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 active:scale-95 transition"
              >
                Limpiar filtros
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Vista móvil en cards */}
            <div className="divide-y sm:hidden">
              {filteredPayments.map((p) => {
                const isOrderCancelled = p.order.status === 'CANCELLED';
                const badge = isOrderCancelled
                  ? { label: 'Anulada', className: 'bg-slate-200 text-slate-700' }
                  : (STATUS_BADGES[p.status] ?? {
                      label: p.status,
                      className: 'bg-slate-100 text-slate-700',
                    });
                const isPartner = p.order.channel === 'PARTNER';
                const isSeller = p.order.channel === 'SELLER';
                const canCancelOrder =
                  (p.order.status === 'CONFIRMED' || p.order.status === 'PENDING_PAYMENT') &&
                  p.order.campaign.status === 'ACTIVE';
                const proof = p.proofs[0];
                const comboLabel =
                  p.order.items?.map((item) => item.comboNameSnapshot).join(', ') || 'Combo';

                const channelLabel = isPartner
                  ? (p.order.partnerCode ?? 'Bancas')
                  : isSeller
                    ? `Vendedor${p.order.seller?.name ? `: ${p.order.seller.name}` : ''}`
                    : 'Web';

                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    {/* Fila 1: Referencia y Estado (sin saltos de línea) */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 whitespace-nowrap dark:text-slate-100">
                        {p.order.publicReference}
                      </span>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {/* Fila 2: Contexto limpio (Campaña · Canal) */}
                    <p className="text-xs font-medium text-blue-700 truncate dark:text-blue-400">
                      {p.order.campaign.title}{' '}
                      <span className="text-slate-400 dark:text-slate-500">·</span>{' '}
                      <span className="text-slate-600 dark:text-slate-300">{channelLabel}</span>
                    </p>

                    {/* Fila 3: Cliente a la izquierda | Monto y Combo a la derecha */}
                    <div className="flex items-start justify-between gap-3 pt-0.5">
                      <div className="min-w-0 text-xs text-slate-600 space-y-0.5 dark:text-slate-300">
                        <p className="font-semibold text-slate-900 truncate dark:text-slate-100">
                          {p.order.customer.fullName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {p.order.customer.phone}
                          {p.order.customer.email ? ` · ${p.order.customer.email}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-bold text-slate-900 text-sm tabular-nums whitespace-nowrap dark:text-slate-100">
                          {formatCRC(p.amount)}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500 max-w-[140px] truncate dark:text-slate-400">
                          {comboLabel}
                        </p>
                      </div>
                    </div>

                    {/* Fila 4: Consulta a la izquierda | Acciones de revisión a la derecha */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {p.order.participations && p.order.participations.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedFichas({
                                title: `${p.order.publicReference} · ${p.order.customer.fullName}`,
                                subtitle: p.order.campaign.title,
                                entries: [
                                  {
                                    label: comboLabel,
                                    sublabel: `${p.order.participations!.length} fichas`,
                                    numbers: p.order.participations!,
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 active:scale-95 transition dark:text-blue-400 dark:hover:bg-blue-950/50"
                          >
                            <Ticket className="h-3.5 w-3.5 shrink-0" />
                            <span>{p.order.participations.length} fichas</span>
                          </button>
                        ) : null}

                        {proof?.signedUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedProof({
                                payment: p,
                                url: proof.signedUrl!,
                                mimeType: proof.mimeType,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                            <span>Comprobante</span>
                          </button>
                        ) : null}
                      </div>

                      <div className="shrink-0">{renderReviewActions(p, canCancelOrder, true)}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vista desktop en tabla */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">Pedido y campaña</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-3 py-3">Cliente</th>
                <th className="px-3 py-3">Combo / Fichas</th>
                <th className="px-3 py-3">Monto</th>
                <th className="px-3 py-3">Comprobante</th>
                <th className="px-3 py-3 text-right">Revisión</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredPayments.map((p) => {
                const isOrderCancelled = p.order.status === 'CANCELLED';
                const badge = isOrderCancelled
                  ? { label: 'Anulada', className: 'bg-slate-200 text-slate-700' }
                  : (STATUS_BADGES[p.status] ?? {
                      label: p.status,
                      className: 'bg-slate-100 text-slate-700',
                    });
                const isPartner = p.order.channel === 'PARTNER';
                const isSeller = p.order.channel === 'SELLER';
                const canCancelOrder =
                  (p.order.status === 'CONFIRMED' || p.order.status === 'PENDING_PAYMENT') &&
                  p.order.campaign.status === 'ACTIVE';
                const proof = p.proofs[0];
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-3 align-top">
                      <div className="font-mono font-bold text-slate-900 whitespace-nowrap">
                        {p.order.publicReference}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="inline-block rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          {p.order.campaign.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isPartner
                              ? 'bg-purple-100 text-purple-800'
                              : isSeller
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isPartner
                            ? (p.order.partnerCode ?? 'BANCAS')
                            : isSeller
                              ? `VENDEDOR${p.order.seller?.name ? ` · ${p.order.seller.name}` : ''}`
                              : 'WEB'}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap align-top">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top max-w-[200px]">
                      <div className="font-medium text-slate-900 truncate">
                        {p.order.customer.fullName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {p.order.customer.phone}
                        {p.order.customer.email ? ` · ${p.order.customer.email}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-xs font-semibold text-slate-800">
                          {p.order.items?.map((item) => item.comboNameSnapshot).join(', ') || 'Combo'}
                        </span>
                        {p.order.participations && p.order.participations.length > 0 ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="text-xs text-slate-500">
                              · {p.order.participations.length} fichas
                            </span>
                            <ActionIconButton
                              label={`Ver ${p.order.participations.length} fichas`}
                              tone="blue"
                              tooltipAlign="left"
                              onClick={() =>
                                setSelectedFichas({
                                  title: `${p.order.publicReference} · ${p.order.customer.fullName}`,
                                  subtitle: p.order.campaign.title,
                                  entries: [
                                    {
                                      label:
                                        p.order.items?.map((item) => item.comboNameSnapshot).join(', ') ||
                                        'Combo',
                                      sublabel: `${p.order.participations!.length} fichas`,
                                      numbers: p.order.participations!,
                                    },
                                  ],
                                })
                              }
                            >
                              <Ticket className="h-4 w-4" />
                            </ActionIconButton>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sin números</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold whitespace-nowrap align-top">
                      {formatCRC(p.amount)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap align-top">
                      {proof?.signedUrl ? (
                        <ActionIconButton
                          label="Ver comprobante"
                          tone="blue"
                          tooltipAlign="left"
                          onClick={() =>
                            setSelectedProof({
                              payment: p,
                              url: proof.signedUrl!,
                              mimeType: proof.mimeType,
                            })
                          }
                        >
                          <FileCheck2 className="h-4 w-4" />
                        </ActionIconButton>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right align-top">
                      {renderReviewActions(p, canCancelOrder, true)}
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
        itemCount={filteredPayments.length}
        hasPrev={pagination.hasPrev}
        hasMore={Boolean(data?.hasMore)}
        isFetching={isFetching}
        onPrev={pagination.goPrev}
        onNext={() => pagination.goNext(data?.nextCursor ?? null)}
        itemLabel="pedidos"
      />

      <ProofReviewModal
        selectedProof={selectedProof}
        statusLabel={
          selectedProof
            ? (STATUS_BADGES[selectedProof.payment.status]?.label ?? selectedProof.payment.status)
            : ''
        }
        rejectReason={rejectReason}
        onRejectReasonChange={setRejectReason}
        onClose={() => setSelectedProof(null)}
        onApprove={(paymentId) => approveMutation.mutate(paymentId)}
        onReject={(paymentId, reason) => rejectMutation.mutate({ paymentId, reason })}
        isSubmitting={approveMutation.isPending || rejectMutation.isPending}
      />

      <FichasModal
        open={Boolean(selectedFichas)}
        onClose={() => setSelectedFichas(null)}
        title={selectedFichas?.title ?? ''}
        subtitle={selectedFichas?.subtitle}
        entries={selectedFichas?.entries ?? []}
      />

      <AdminModal
        open={Boolean(paymentToReject)}
        onClose={() => setPaymentToReject(null)}
        isPending={rejectMutation.isPending}
        title={paymentToReject ? `Rechazar pago ${paymentToReject.publicReference}` : ''}
      >
        {paymentToReject ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
              Cliente:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {paymentToReject.customerName}
              </span>{' '}
              · Monto:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatCRC(paymentToReject.amount)}
              </span>
              .
            </p>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              Esta acción marcará el pedido como rechazado, liberará las fichas reservadas y notificará al cliente por correo. No se puede deshacer.
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motivo del rechazo *
              </label>
              <input
                type="text"
                value={rejectModalReason}
                onChange={(e) => setRejectModalReason(e.target.value)}
                placeholder="Ej: Comprobante ilegible o monto incorrecto"
                maxLength={300}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            {rejectModalError ? (
              <div className="rounded-xl bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {rejectModalError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={rejectMutation.isPending}
                onClick={() => setPaymentToReject(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={rejectMutation.isPending || rejectModalReason.trim().length < 5}
                onClick={() =>
                  rejectMutation.mutate({
                    paymentId: paymentToReject.id,
                    reason: rejectModalReason.trim(),
                  })
                }
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {rejectMutation.isPending ? 'Rechazando...' : 'Confirmar rechazo'}
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>

      <AdminModal
        open={Boolean(pendingToApprove)}
        onClose={() => setPendingToApprove(null)}
        isPending={approveWithNoteMutation.isPending}
        title={pendingToApprove ? `Aprobar pago ${pendingToApprove.publicReference}` : ''}
      >
        {pendingToApprove ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
              Cliente:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {pendingToApprove.customerName}
              </span>{' '}
              · Monto:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatCRC(pendingToApprove.amount)}
              </span>
              .
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Número de comprobante SINPE o nota de verificación *
              </label>
              <input
                type="text"
                value={pendingApproveNote}
                onChange={(e) => setPendingApproveNote(e.target.value)}
                placeholder="Ej: SINPE #948271 verificado en BAC"
                maxLength={500}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            {pendingApproveError ? (
              <div className="rounded-xl bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {pendingApproveError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={approveWithNoteMutation.isPending}
                onClick={() => setPendingToApprove(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={approveWithNoteMutation.isPending || pendingApproveNote.trim().length < 4}
                onClick={() =>
                  approveWithNoteMutation.mutate({
                    paymentId: pendingToApprove.id,
                    reviewNotes: pendingApproveNote.trim(),
                  })
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {approveWithNoteMutation.isPending ? 'Aprobando...' : 'Confirmar aprobación'}
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>

      <input
        ref={proofFileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && uploadProofTargetId) {
            attachProofMutation.mutate({ paymentId: uploadProofTargetId, file });
          }
        }}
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
              . Esta acción cancelará la orden y liberará las fichas asignadas.
            </p>
            {orderToCancel.channel === 'PARTNER' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                Esta orden proviene de <strong>{orderToCancel.partnerCode ?? 'PARTNER'}</strong>.
                Anularla aquí liberará las fichas en Premiático, pero si el tiquete sigue activo en Bancas
                debés anularlo también allá para revertir crédito y estado de cuenta.
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motivo
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ej: Anulado desde administración"
                maxLength={250}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            {cancelError ? (
              <div className="rounded-xl bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {cancelError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={cancelOrderMutation.isPending}
                onClick={() => setOrderToCancel(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelOrderMutation.isPending ? 'Anulando...' : 'Confirmar anulación'}
              </button>
            </div>
          </div>
        ) : null}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(paymentToApprove)}
        title="Confirmar aprobación de pago SINPE"
        description={`¿Confirmás aprobar el pago de ${
          paymentToApprove ? formatCRC(paymentToApprove.amount) : ''
        } para el pedido ${paymentToApprove?.publicReference ?? ''} (${
          paymentToApprove?.customerName ?? ''
        })? Se confirmarán las fichas y se enviarán los pases al cliente.`}
        confirmLabel="Aprobar pago"
        variant="primary"
        isPending={approveMutation.isPending}
        onCancel={() => setPaymentToApprove(null)}
        onConfirm={() => {
          if (!paymentToApprove) return;
          approveMutation.mutate(paymentToApprove.id, {
            onSettled: () => setPaymentToApprove(null),
          });
        }}
      />
    </div>
  );
}
