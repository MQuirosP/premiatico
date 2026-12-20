'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PendingSinpeOrderCard } from '@/components/public/pending-sinpe-order-card';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { OrderLookupSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { normalizeLookupIdentifier } from '@/lib/form-validators';
import {
  getPublicOrderRequest,
  lookupPublicOrdersByCustomerRequest,
  uploadProofByCustomerRequest,
  type PublicOrderDetail,
} from '@/services/checkout';

function formatOrderStatusLabel(order: PublicOrderDetail): { label: string; className: string } {
  if (order.status === 'CONFIRMED' && order.payment?.status === 'APPROVED') {
    return { label: 'Pago confirmado', className: 'text-emerald-700' };
  }
  if (order.status === 'UNDER_REVIEW' || order.payment?.status === 'UNDER_REVIEW') {
    return { label: 'En verificación', className: 'text-amber-700' };
  }
  if (order.status === 'CANCELLED' || order.payment?.status === 'REJECTED') {
    return { label: 'Rechazado / Cancelado', className: 'text-red-700' };
  }
  return { label: 'Pendiente de pago', className: 'text-slate-600' };
}

function formatCampaignStatusBadge(status?: string): { label: string; className: string } {
  if (status === 'COMPLETED') {
    return { label: 'FINALIZADA', className: 'bg-slate-100 text-slate-700' };
  }
  if (status === 'CLOSED') {
    return { label: 'CERRADA', className: 'bg-amber-100 text-amber-800' };
  }
  return { label: 'ACTIVA', className: 'bg-emerald-100 text-emerald-700' };
}

type OrdersFilterTab = 'ACTIVE' | 'FINISHED' | 'PENDING';

function isPendingOrder(order: PublicOrderDetail): boolean {
  return order.status === 'PENDING_PAYMENT' || order.status === 'UNDER_REVIEW';
}

function OrdersSummaryView({
  orders,
  customerIdentifier,
}: {
  orders: PublicOrderDetail[];
  customerIdentifier?: string | null;
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetRef, setUploadTargetRef] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessRef, setUploadSuccessRef] = useState<string | null>(null);

  const uploadByCustomerMutation = useMutation({
    mutationFn: ({ publicReference, file }: { publicReference: string; file: File }) =>
      uploadProofByCustomerRequest({
        publicReference,
        identifier: customerIdentifier!,
        file,
      }),
    onSuccess: (_data, variables) => {
      setUploadError(null);
      setUploadSuccessRef(variables.publicReference);
      setUploadTargetRef(null);
      void queryClient.invalidateQueries({
        queryKey: ['public-orders-customer', customerIdentifier],
      });
    },
    onError: (err) => {
      setUploadError(
        err instanceof ApiError ? err.message : 'No se pudo subir el comprobante SINPE',
      );
    },
  });
  const { customerName, totalFichas, activeCampaigns, finishedCampaigns, pendingOrders, grouped } =
    useMemo(() => {
      const map = new Map<
        string,
        {
          campaign: PublicOrderDetail['campaign'];
          fichas: string[];
          orders: PublicOrderDetail[];
        }
      >();

      let pending = 0;
      let total = 0;
      let resolvedName: string | null = null;

      for (const order of orders) {
        if (!resolvedName && order.customerName) {
          resolvedName = order.customerName;
        }
        if (isPendingOrder(order)) {
          pending += 1;
        }
        total += order.fichas.length;

        const existing = map.get(order.campaign.id);
        const orderNumbers = order.fichas.map((c) => c.number);
        if (existing) {
          existing.fichas.push(...orderNumbers);
          existing.orders.push(order);
        } else {
          map.set(order.campaign.id, {
            campaign: order.campaign,
            fichas: [...orderNumbers],
            orders: [order],
          });
        }
      }

      const groups = Array.from(map.values())
        .map((g) => ({
          ...g,
          fichas: [...g.fichas].sort(),
        }))
        .sort((a, b) => {
          const aFinished = a.campaign.status === 'COMPLETED' || a.campaign.status === 'CANCELLED';
          const bFinished = b.campaign.status === 'COMPLETED' || b.campaign.status === 'CANCELLED';
          if (aFinished !== bFinished) return aFinished ? 1 : -1;
          return 0;
        });

      const activeCount = groups.filter(
        (g) => g.campaign.status !== 'COMPLETED' && g.campaign.status !== 'CANCELLED',
      ).length;
      const finishedCount = groups.length - activeCount;

      return {
        customerName: resolvedName,
        totalFichas: total,
        activeCampaigns: activeCount,
        finishedCampaigns: finishedCount,
        pendingOrders: pending,
        grouped: groups,
      };
    }, [orders]);

  const defaultTab: OrdersFilterTab =
    activeCampaigns > 0 ? 'ACTIVE' : pendingOrders > 0 ? 'PENDING' : 'FINISHED';
  const [selectedTab, setSelectedTab] = useState<OrdersFilterTab>(defaultTab);

  useEffect(() => {
    setSelectedTab(defaultTab);
  }, [defaultTab]);

  const visibleGroups = useMemo(() => {
    if (selectedTab === 'ACTIVE') {
      return grouped.filter(
        (g) => g.campaign.status !== 'COMPLETED' && g.campaign.status !== 'CANCELLED',
      );
    }
    if (selectedTab === 'FINISHED') {
      return grouped.filter(
        (g) => g.campaign.status === 'COMPLETED' || g.campaign.status === 'CANCELLED',
      );
    }
    return grouped
      .map((g) => {
        const pendingOnly = g.orders.filter(isPendingOrder);
        const pendingFichas = pendingOnly.flatMap((o) => o.fichas.map((f) => f.number)).sort();
        return {
          ...g,
          orders: pendingOnly,
          fichas: pendingFichas,
        };
      })
      .filter((g) => g.orders.length > 0);
  }, [grouped, selectedTab]);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
        <div>
          {customerName ? (
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
              {customerName}
            </p>
          ) : null}
          <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
            {totalFichas} {totalFichas === 1 ? 'ficha' : 'fichas'} en {grouped.length}{' '}
            {grouped.length === 1 ? 'campaña' : 'campañas'}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3" role="tablist" aria-label="Filtrar campañas">
          <button
            type="button"
            role="tab"
            aria-selected={selectedTab === 'ACTIVE'}
            onClick={() => setSelectedTab('ACTIVE')}
            className={`rounded-xl border px-2 py-3 sm:p-4 text-center transition active:scale-[0.98] ${
              selectedTab === 'ACTIVE'
                ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/30'
                : 'border-slate-100 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-xl font-extrabold text-slate-900">{activeCampaigns}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5">Activas</div>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedTab === 'FINISHED'}
            onClick={() => setSelectedTab('FINISHED')}
            className={`rounded-xl border px-2 py-3 sm:p-4 text-center transition active:scale-[0.98] ${
              selectedTab === 'FINISHED'
                ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/30'
                : 'border-slate-100 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-xl font-extrabold text-slate-900">{finishedCampaigns}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5">Finalizadas</div>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedTab === 'PENDING'}
            onClick={() => setSelectedTab('PENDING')}
            className={`rounded-xl border px-2 py-3 sm:p-4 text-center transition active:scale-[0.98] ${
              selectedTab === 'PENDING'
                ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 dark:border-amber-500 dark:bg-amber-950/30'
                : 'border-slate-100 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
            }`}
          >
            <div className="text-xl font-extrabold text-slate-900">{pendingOrders}</div>
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5">Pendientes</div>
          </button>
        </div>
      </section>

      {visibleGroups.length === 0 ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 space-y-2">
          <p>
            {selectedTab === 'ACTIVE'
              ? 'No tenés participaciones en campañas activas en este momento.'
              : selectedTab === 'FINISHED'
                ? 'Aún no tenés participaciones en campañas finalizadas.'
                : 'No tenés pedidos pendientes de pago o verificación.'}
          </p>
        </div>
      ) : (
        visibleGroups.map((group) => {
        const badge = formatCampaignStatusBadge(group.campaign.status);
        return (
          <section
            key={group.campaign.id}
            className="rounded-2xl border bg-white p-6 shadow-sm space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-slate-900">{group.campaign.title}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  {group.campaign.drawAt || group.campaign.endAt ? (
                    <span className="text-xs text-slate-500">
                      {group.campaign.status === 'COMPLETED' ? 'Jugó ' : 'Sorteo '}
                      {new Date(group.campaign.drawAt ?? group.campaign.endAt!).toLocaleDateString(
                        'es-CR',
                      )}
                    </span>
                  ) : null}
                </div>
              </div>
              {group.campaign.status === 'COMPLETED' ? (
                <Link
                  href="/ganadores"
                  className="text-xs font-semibold text-amber-700 hover:text-amber-600 whitespace-nowrap"
                >
                  Ver ganadores
                </Link>
              ) : (
                <Link
                  href={`/campana?slug=${encodeURIComponent(group.campaign.slug)}`}
                  className="text-xs font-semibold text-slate-600 hover:text-blue-600 whitespace-nowrap"
                >
                  Ver campaña
                </Link>
              )}
            </div>

            <div className="space-y-2 border-t pt-4">
              <p className="text-xs font-bold text-slate-700">
                Tus fichas ({group.fichas.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {group.fichas.map((num, idx) => (
                  <span
                    key={`${num}-${idx}`}
                    className="rounded-lg bg-blue-50 px-3 py-1.5 font-mono text-xs font-bold text-blue-700"
                  >
                    {num}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t pt-4">
              {group.orders.map((order) => {
                const statusInfo = formatOrderStatusLabel(order);
                const dateStr = new Date(
                  order.confirmedAt ?? order.createdAt ?? order.expiresAt,
                ).toLocaleDateString('es-CR');

                return (
                  <div key={order.publicReference} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">Pedido {order.publicReference}</p>
                        <p className={`font-medium ${statusInfo.className}`}>{statusInfo.label}</p>
                      </div>
                      <span className="text-slate-400">{dateStr}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {order.fichas.map((c) => (
                        <span
                          key={c.number}
                          className="rounded-lg bg-blue-50 px-3 py-1.5 font-mono text-xs font-bold text-blue-700"
                        >
                          {c.number}
                        </span>
                      ))}
                    </div>
                    {customerIdentifier && order.status === 'PENDING_PAYMENT' ? (
                      new Date(order.expiresAt).getTime() > Date.now() ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={uploadByCustomerMutation.isPending}
                            onClick={() => {
                              setUploadError(null);
                              setUploadTargetRef(order.publicReference);
                              fileInputRef.current?.click();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                          >
                            {uploadByCustomerMutation.isPending &&
                            uploadTargetRef === order.publicReference ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            {uploadByCustomerMutation.isPending &&
                            uploadTargetRef === order.publicReference
                              ? 'Subiendo comprobante...'
                              : 'Subir comprobante SINPE'}
                          </button>
                          {uploadError && uploadTargetRef === order.publicReference ? (
                            <span className="text-xs text-red-600">{uploadError}</span>
                          ) : null}
                          {uploadSuccessRef === order.publicReference ? (
                            <span className="text-xs font-medium text-emerald-700">
                              Comprobante recibido, en verificación
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          La reserva venció. Si ya realizaste el SINPE, no volvás a pagar;
                          contactanos por WhatsApp con la referencia {order.publicReference} para
                          ayudarte.
                        </p>
                      )
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file || !uploadTargetRef || !customerIdentifier) return;
          const allowed = new Set([
            'image/jpeg',
            'image/jpg',
            'image/png',
            'image/webp',
            'application/pdf',
          ]);
          if (!allowed.has(file.type)) {
            setUploadError('Formato no válido. Subí JPG, PNG, WEBP o PDF.');
            return;
          }
          if (file.size > 5 * 1024 * 1024) {
            setUploadError('El comprobante supera el límite de 5 MB.');
            return;
          }
          setUploadError(null);
          uploadByCustomerMutation.mutate({ publicReference: uploadTargetRef, file });
        }}
      />
    </div>
  );
}

function OrderLookupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRef = searchParams.get('ref') ?? '';
  const initialToken = searchParams.get('token') ?? '';
  const initialQuery = searchParams.get('q')?.trim() ?? '';

  const [identifierInput, setIdentifierInput] = useState(initialQuery);
  const [customerQuery, setCustomerQuery] = useState<string | null>(
    initialQuery ? initialQuery : null,
  );

  useEffect(() => {
    if (initialQuery) {
      setIdentifierInput(initialQuery);
      setCustomerQuery(initialQuery);
    }
  }, [initialQuery]);

  const directQuery = useQuery({
    queryKey: ['public-order', initialRef, initialToken],
    queryFn: () => getPublicOrderRequest(initialRef, initialToken),
    enabled: Boolean(initialRef && initialToken),
    retry: false,
  });

  const customerOrdersQuery = useQuery({
    queryKey: ['public-orders-customer', customerQuery],
    queryFn: () => lookupPublicOrdersByCustomerRequest(customerQuery!),
    enabled: Boolean(customerQuery),
    retry: false,
  });

  const isLoading = directQuery.isLoading || customerOrdersQuery.isLoading;
  const isError = directQuery.isError || customerOrdersQuery.isError;
  const orders: PublicOrderDetail[] = customerQuery
    ? (customerOrdersQuery.data ?? [])
    : directQuery.data
      ? [directQuery.data]
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-8 space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const normalized = normalizeLookupIdentifier(identifierInput);
            if (normalized) {
              setCustomerQuery(normalized);
              router.replace(`/pedido?q=${encodeURIComponent(normalized)}`, { scroll: false });
            }
          }}
          className="rounded-2xl border bg-white p-6 shadow-sm space-y-4"
        >
          <div>
            <h1 className="text-xl font-bold text-slate-900">Consultá tus pedidos</h1>
            <p className="text-sm text-slate-500 mt-1">
              Usá el mismo correo o teléfono con el que compraste. No necesitás crear cuenta.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              required
              value={identifierInput}
              onChange={(e) => setIdentifierInput(e.target.value)}
              placeholder="Correo electrónico o teléfono (ej. 88887777)"
              className="flex-1 rounded-lg border px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              Buscar fichas
            </button>
          </div>
        </form>

        {isLoading ? (
          <div className="text-center text-sm text-slate-500 py-6">Buscando pedidos...</div>
        ) : isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            No pudimos consultar tus pedidos. Revisá que el correo o teléfono esté bien escrito.
          </div>
        ) : customerQuery && orders.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            No encontramos pedidos con ese correo o teléfono.
          </div>
        ) : orders.length > 0 ? (
          <>
            {!customerQuery && directQuery.data && initialToken ? (
              <PendingSinpeOrderCard order={directQuery.data} accessToken={initialToken} />
            ) : null}
            <OrdersSummaryView orders={orders} customerIdentifier={customerQuery} />
          </>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}

export default function PedidoPage() {
  return (
    <Suspense fallback={<OrderLookupSkeleton />}>
      <OrderLookupContent />
    </Suspense>
  );
}
