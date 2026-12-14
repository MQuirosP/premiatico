'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calendar,
  Clock,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Megaphone,
  PackageCheck,
  Plus,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Store,
  Ticket,
  TrendingUp,
  Trophy,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import { NavChip } from '@/components/ui/view-chip';
import { apiRequest } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import {
  completeCampaignTourRequest,
  getAdminMeRequest,
  type AdminUser,
} from '@/services/auth';

interface DashboardStats {
  activeCampaigns: number;
  todayOrders: number;
  confirmedSalesTotal: number;
  pendingPayments: number;
  confirmedFichas: number;
  cashAndSellers?: {
    activeSellersCount: number;
    totalCashFundAssigned: number;
    totalCollected: number;
    totalPaidOut: number;
    totalPendingCollection: number;
    pendingCollectionSellersCount: number;
    totalOwedToSellers: number;
    owedToSellersCount: number;
    settledSellersCount: number;
    topSellers: Array<{
      id: string;
      name: string;
      cashFundAmount: number;
      currentBalance: number;
      todaySalesAmount: number;
      todaySalesCount: number;
    }>;
  };
  salesBreakdownToday?: {
    webRevenue: number;
    webOrders: number;
    webSinpeRevenue: number;
    webSinpeOrders: number;
    sellerRevenue: number;
    sellerOrders: number;
    sellerCashRevenue: number;
    sellerCashOrders: number;
    sellerSinpeRevenue: number;
    sellerSinpeOrders: number;
    partnerRevenue: number;
    partnerOrders: number;
    totalSinpeToday: number;
    totalCashToday: number;
    totalTodayRevenue: number;
  };
  activeCampaignsOverview?: Array<{
    id: string;
    title: string;
    slug: string;
    totalFichas: number;
    confirmedFichas: number;
    reservedFichas: number;
    confirmedRevenue: number;
    sellerCommissions: number;
    totalExpenses: number;
    drawAt: string | null;
    endAt: string;
    drawMode: string;
    pendingPrizesCount: number;
  }>;
  operationsAlerts?: {
    pendingSinpeCount: number;
    pendingDeliveriesCount: number;
    overduePrizesCount: number;
    nextDraw: {
      id: string;
      campaignId: string;
      campaignTitle: string;
      name: string;
      prizeType: string;
      drawAt: string | null;
    } | null;
  };
}

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const { data: meData } = useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMeRequest,
  });
  const showCampaignTourBanner = meData?.admin.hasCompletedCampaignTour === false;

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiRequest<DashboardStats>('/admin/dashboard'),
    refetchInterval: 60_000,
  });

  const hasPendingPayments = Boolean(data && data.pendingPayments > 0);

  const cards = [
    {
      label: 'Campañas activas',
      value: data ? String(data.activeCampaigns) : '—',
      href: '/admin/campanas',
      action: 'Ver campañas',
      icon: Megaphone,
      surfaceClass:
        'border-blue-200/80 bg-gradient-to-br from-blue-50/90 via-white to-blue-50/40 hover:border-blue-400 hover:ring-blue-500/20 focus-visible:ring-blue-500 dark:border-blue-900/60 dark:from-blue-950/50 dark:via-slate-900 dark:to-slate-900 dark:hover:border-blue-500/70',
      iconWrapClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300',
      actionClass: 'text-blue-700 dark:text-blue-400',
    },
    {
      label: 'Pedidos del día',
      value: data ? String(data.todayOrders) : '—',
      href: '/admin/pedidos?status=ALL',
      action: 'Ver pedidos',
      icon: Receipt,
      surfaceClass:
        'border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-white to-indigo-50/40 hover:border-indigo-400 hover:ring-indigo-500/20 focus-visible:ring-indigo-500 dark:border-indigo-900/60 dark:from-indigo-950/50 dark:via-slate-900 dark:to-slate-900 dark:hover:border-indigo-500/70',
      iconWrapClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300',
      actionClass: 'text-indigo-700 dark:text-indigo-400',
    },
    {
      label: 'Ventas confirmadas',
      value: data ? formatCRC(data.confirmedSalesTotal) : '—',
      href: '/admin/pedidos?status=APPROVED',
      action: 'Ver aprobados',
      icon: Banknote,
      surfaceClass:
        'border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/40 hover:border-emerald-400 hover:ring-emerald-500/20 focus-visible:ring-emerald-500 dark:border-emerald-900/60 dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900 dark:hover:border-emerald-500/70',
      iconWrapClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300',
      actionClass: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Pagos pendientes',
      value: data ? String(data.pendingPayments) : '—',
      href: '/admin/pedidos?status=UNDER_REVIEW',
      action: 'Revisar SINPE',
      icon: Clock,
      surfaceClass: hasPendingPayments
        ? 'border-amber-300 bg-gradient-to-br from-amber-50 via-amber-50/60 to-white ring-1 ring-amber-300/60 hover:border-amber-400 hover:ring-amber-400/50 focus-visible:ring-amber-500 dark:border-amber-700/70 dark:from-amber-950/60 dark:via-slate-900 dark:to-slate-900 dark:ring-amber-700/40'
        : 'border-amber-200/70 bg-gradient-to-br from-amber-50/60 via-white to-amber-50/30 hover:border-amber-400 hover:ring-amber-500/20 focus-visible:ring-amber-500 dark:border-amber-900/50 dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-900 dark:hover:border-amber-600/70',
      iconWrapClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
      actionClass: 'text-amber-700 dark:text-amber-400',
    },
    {
      label: 'Fichas confirmadas',
      value: data ? data.confirmedFichas.toLocaleString('es-CR') : '—',
      href: '/admin/campanas',
      action: 'Ver progreso',
      icon: Sparkles,
      surfaceClass:
        'border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-violet-50/40 hover:border-violet-400 hover:ring-violet-500/20 focus-visible:ring-violet-500 dark:border-violet-900/60 dark:from-violet-950/50 dark:via-slate-900 dark:to-slate-900 dark:hover:border-violet-500/70',
      iconWrapClass: 'bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-300',
      actionClass: 'text-violet-700 dark:text-violet-400',
    },
  ];

  const quickActions = [
    {
      label: 'Nueva campaña',
      description: 'Creá una campaña, portada y combos.',
      href: '/admin/campanas?new=1',
      icon: Plus,
      surfaceClass:
        'border-blue-200/70 bg-gradient-to-br from-blue-50/70 via-white to-white hover:border-blue-400 hover:ring-blue-500/20 focus-visible:ring-blue-500 dark:border-blue-900/50 dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900 dark:hover:border-blue-500/70',
      iconWrapClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300',
    },
    {
      label: 'Revisar pagos SINPE',
      description: 'Aprobá o rechazá comprobantes.',
      href: '/admin/pedidos?status=UNDER_REVIEW',
      icon: Receipt,
      surfaceClass:
        'border-emerald-200/70 bg-gradient-to-br from-emerald-50/70 via-white to-white hover:border-emerald-400 hover:ring-emerald-500/20 focus-visible:ring-emerald-500 dark:border-emerald-900/50 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 dark:hover:border-emerald-500/70',
      iconWrapClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300',
    },
    {
      label: 'Centro de Sorteos',
      description: 'Evaluá premios mayores, flash y ganadores.',
      href: '/admin/sorteos',
      icon: Trophy,
      surfaceClass:
        'border-amber-200/70 bg-gradient-to-br from-amber-50/70 via-white to-white hover:border-amber-400 hover:ring-amber-500/20 focus-visible:ring-amber-500 dark:border-amber-900/50 dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 dark:hover:border-amber-500/70',
      iconWrapClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
    },
    {
      label: 'Vendedores y Caja',
      description: 'Controlá saldos, entregas y comisiones.',
      href: '/admin/vendedores',
      icon: UserCheck,
      surfaceClass:
        'border-cyan-200/70 bg-gradient-to-br from-cyan-50/70 via-white to-white hover:border-cyan-400 hover:ring-cyan-500/20 focus-visible:ring-cyan-500 dark:border-cyan-900/50 dark:from-cyan-950/40 dark:via-slate-900 dark:to-slate-900 dark:hover:border-cyan-500/70',
      iconWrapClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/60 dark:text-cyan-300',
    },
    {
      label: 'Pases y Fichas',
      description: 'Subí o administrá pases del catálogo.',
      href: '/admin/pases',
      icon: Ticket,
      surfaceClass:
        'border-violet-200/70 bg-gradient-to-br from-violet-50/70 via-white to-white hover:border-violet-400 hover:ring-violet-500/20 focus-visible:ring-violet-500 dark:border-violet-900/50 dark:from-violet-950/40 dark:via-slate-900 dark:to-slate-900 dark:hover:border-violet-500/70',
      iconWrapClass: 'bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-300',
    },
    {
      label: 'Auditoría',
      description: 'Consultá la bitácora de movimientos.',
      href: '/admin/auditoria',
      icon: ShieldAlert,
      surfaceClass:
        'border-slate-200/80 bg-gradient-to-br from-slate-50/70 via-white to-white hover:border-slate-400 hover:ring-slate-500/20 focus-visible:ring-slate-500 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 dark:hover:border-slate-600',
      iconWrapClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    },
  ];

  const cash = data?.cashAndSellers;
  const salesToday = data?.salesBreakdownToday;
  const alerts = data?.operationsAlerts;
  const campaignsOverview = data?.activeCampaignsOverview ?? [];

  const hasAlerts = Boolean(
    alerts &&
      (alerts.pendingSinpeCount > 0 ||
        alerts.overduePrizesCount > 0 ||
        alerts.pendingDeliveriesCount > 0 ||
        alerts.nextDraw),
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={LayoutDashboard}
        title="Dashboard Ejecutivo"
        subtitle="Estado en tiempo real de campañas, vendedores, cajas, ventas por canal y próximos sorteos."
        actions={
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        }
      />

      {showCampaignTourBanner ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <HelpCircle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                ¿Primera vez creando una campaña?
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Te guiamos en 4 pasos rápidos para crear campañas, configurar combos/pases y evaluar ganadores.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void completeCampaignTourRequest()
                  .then(() => {
                    queryClient.setQueryData<{ admin: AdminUser } | undefined>(
                      ['admin-me'],
                      (prev) =>
                        prev
                          ? { admin: { ...prev.admin, hasCompletedCampaignTour: true } }
                          : prev,
                    );
                  })
                  .catch(() => undefined);
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Omitir
            </button>
            <Link
              href="/admin/campanas?tour=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
            >
              Iniciar tour
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* KPIs principales */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.label}
                  href={card.href}
                  className={`group flex flex-col justify-between rounded-xl border p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-2 focus-visible:outline-none focus-visible:ring-2 ${card.surfaceClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        {card.label}
                      </p>
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${card.iconWrapClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {card.value}
                    </p>
                  </div>
                  <span
                    className={`mt-4 inline-flex items-center gap-1 text-xs font-semibold ${card.actionClass}`}
                  >
                    {card.action}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Pulso Operativo y Alertas */}
          {hasAlerts && alerts ? (
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {alerts.overduePrizesCount > 0 ? (
                <Link
                  href="/admin/sorteos"
                  className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 hover:bg-amber-100/80 transition dark:border-amber-700/70 dark:bg-amber-950/40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {alerts.overduePrizesCount}{' '}
                      {alerts.overduePrizesCount === 1
                        ? 'sorteo listo para evaluar'
                        : 'sorteos listos para evaluar'}
                    </p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Ir al Centro de Sorteos
                    </p>
                  </div>
                </Link>
              ) : null}

              {alerts.pendingSinpeCount > 0 ? (
                <Link
                  href="/admin/pedidos?status=UNDER_REVIEW"
                  className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/80 p-3.5 hover:bg-blue-100/70 transition dark:border-blue-800/60 dark:bg-blue-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                    <Receipt className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-blue-950 dark:text-blue-200">
                      {alerts.pendingSinpeCount}{' '}
                      {alerts.pendingSinpeCount === 1
                        ? 'comprobante SINPE por revisar'
                        : 'comprobantes SINPE por revisar'}
                    </p>
                    <p className="text-[11px] text-blue-700 dark:text-blue-300">
                      Validar pagos pendientes
                    </p>
                  </div>
                </Link>
              ) : null}

              {alerts.pendingDeliveriesCount > 0 ? (
                <Link
                  href="/admin/sorteos"
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 hover:bg-emerald-100/70 transition dark:border-emerald-800/60 dark:bg-emerald-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <PackageCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                      {alerts.pendingDeliveriesCount}{' '}
                      {alerts.pendingDeliveriesCount === 1
                        ? 'entrega de premio pendiente'
                        : 'entregas de premios pendientes'}
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      Seguimiento a ganadores
                    </p>
                  </div>
                </Link>
              ) : null}

              {alerts.nextDraw ? (
                <Link
                  href={`/admin/sorteos?campaignId=${encodeURIComponent(alerts.nextDraw.campaignId)}`}
                  className="flex items-center gap-3 rounded-xl border border-purple-200 bg-purple-50/80 p-3.5 hover:bg-purple-100/70 transition dark:border-purple-800/60 dark:bg-purple-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white">
                    {alerts.nextDraw.prizeType === 'FLASH' ? (
                      <Zap className="h-4 w-4" />
                    ) : (
                      <Trophy className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-purple-950 dark:text-purple-200 truncate">
                      Próximo: {alerts.nextDraw.name}
                    </p>
                    <p className="text-[11px] text-purple-700 dark:text-purple-300 truncate">
                      {alerts.nextDraw.campaignTitle}
                      {alerts.nextDraw.drawAt
                        ? ` · ${new Date(alerts.nextDraw.drawAt).toLocaleString('es-CR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ''}
                    </p>
                  </div>
                </Link>
              ) : null}
            </section>
          ) : null}

          {/* Cajas/Vendedores + Ventas de hoy por canal */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Estado de Cajas y Vendedores */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Cajas y Vendedores
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cash?.activeSellersCount ?? 0}{' '}
                      {(cash?.activeSellersCount ?? 0) === 1
                        ? 'vendedor activo'
                        : 'vendedores activos'}
                    </p>
                  </div>
                </div>
                <NavChip
                  href="/admin/vendedores"
                  label={
                    cash && cash.activeSellersCount > 5
                      ? `Ver todos (${cash.activeSellersCount})`
                      : 'Gestionar'
                  }
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Por recoger
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400">
                    {formatCRC(cash?.totalPendingCollection ?? 0)}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {cash?.pendingCollectionSellersCount ?? 0}{' '}
                    {(cash?.pendingCollectionSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Cobrado / Pagado
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    {formatCRC(cash?.totalCollected ?? 0)}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Pagado: {formatCRC(cash?.totalPaidOut ?? 0)} · Al día: {cash?.settledSellersCount ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Por pagar (com.)
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold text-amber-700 dark:text-amber-400">
                    {formatCRC(cash?.totalOwedToSellers ?? 0)}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {cash?.owedToSellersCount ?? 0}{' '}
                    {(cash?.owedToSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                  </p>
                </div>
              </div>

              {cash && cash.topSellers.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Top {cash.topSellers.length} con mayor saldo
                  </p>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {cash.topSellers.map((seller) => (
                      <div
                        key={seller.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {seller.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Hoy: {seller.todaySalesCount}{' '}
                            {seller.todaySalesCount === 1 ? 'pedido' : 'pedidos'} ·{' '}
                            {formatCRC(seller.todaySalesAmount)}
                          </p>
                        </div>
                        {seller.currentBalance > 0 ? (
                          <NavChip
                            href={`/admin/vendedores?tab=cash&sellerId=${encodeURIComponent(seller.id)}&action=COLLECTION`}
                            label={`Cobrar ${formatCRC(seller.currentBalance)}`}
                            variant="emerald"
                          />
                        ) : seller.currentBalance < 0 ? (
                          <NavChip
                            href={`/admin/vendedores?tab=cash&sellerId=${encodeURIComponent(seller.id)}&action=PAYOUT`}
                            label={`Pagar ${formatCRC(Math.abs(seller.currentBalance))}`}
                            variant="amber"
                          />
                        ) : (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Al día
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No hay vendedores activos registrados todavía.
                </p>
              )}
            </section>

            {/* Ventas de Hoy por Canal */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Ingresos Hoy por Canal y Medio
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Desglose de efectivo vs SINPE por canal de venta
                    </p>
                  </div>
                </div>
                <NavChip href="/admin/finanzas" label="Ver Finanzas" />
              </div>

              {(() => {
                const total = salesToday?.totalTodayRevenue ?? 0;
                const channels = [
                  {
                    label: 'Web · SINPE Móvil',
                    icon: Globe,
                    amount: salesToday?.webSinpeRevenue ?? salesToday?.webRevenue ?? 0,
                    orders: salesToday?.webSinpeOrders ?? salesToday?.webOrders ?? 0,
                    dotClass: 'bg-blue-500',
                    strokeColor: '#3b82f6',
                  },
                  {
                    label: 'Vendedores · Efectivo',
                    icon: Banknote,
                    amount: salesToday?.sellerCashRevenue ?? 0,
                    orders: salesToday?.sellerCashOrders ?? 0,
                    dotClass: 'bg-emerald-500',
                    strokeColor: '#10b981',
                  },
                  {
                    label: 'Vendedores · SINPE',
                    icon: UserCheck,
                    amount: salesToday?.sellerSinpeRevenue ?? 0,
                    orders: salesToday?.sellerSinpeOrders ?? 0,
                    dotClass: 'bg-cyan-500',
                    strokeColor: '#06b6d4',
                  },
                  {
                    label: 'Aliados / Partner',
                    icon: Store,
                    amount: salesToday?.partnerRevenue ?? 0,
                    orders: salesToday?.partnerOrders ?? 0,
                    dotClass: 'bg-violet-500',
                    strokeColor: '#8b5cf6',
                  },
                ];

                const radius = 44;
                const circumference = 2 * Math.PI * radius;
                let cumulativeRatio = 0;

                return (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      {/* Gráfico de dona */}
                      <div className="relative h-36 w-36 shrink-0">
                        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                          <circle
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="transparent"
                            strokeWidth="16"
                            className="stroke-slate-100 dark:stroke-slate-800"
                          />
                          {total > 0
                            ? channels.map((channel) => {
                                if (channel.amount <= 0) return null;
                                const ratio = channel.amount / total;
                                const dashLength = ratio * circumference;
                                const dashOffset = -cumulativeRatio * circumference;
                                cumulativeRatio += ratio;
                                return (
                                  <circle
                                    key={channel.label}
                                    cx="60"
                                    cy="60"
                                    r={radius}
                                    fill="transparent"
                                    stroke={channel.strokeColor}
                                    strokeWidth="16"
                                    strokeDasharray={`${dashLength} ${circumference}`}
                                    strokeDashoffset={dashOffset}
                                  />
                                );
                              })
                            : null}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Total hoy
                          </span>
                          <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatCRC(total)}
                          </span>
                        </div>
                      </div>

                      {/* Leyenda detallada */}
                      <div className="w-full flex-1 divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                        {channels.map((channel) => {
                          const Icon = channel.icon;
                          const pct = total > 0 ? Math.round((channel.amount / total) * 100) : 0;
                          return (
                            <div
                              key={channel.label}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${channel.dotClass}`} />
                                <Icon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                    {channel.label}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {channel.orders} {channel.orders === 1 ? 'pedido' : 'pedidos'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {pct}%
                                </span>
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  {formatCRC(channel.amount)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Resumen rápido por medio de pago */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 font-semibold text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/30 dark:text-blue-200 tabular-nums">
                        Total SINPE hoy: {formatCRC(salesToday?.totalSinpeToday ?? 0)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200 tabular-nums">
                        Total Efectivo hoy: {formatCRC(salesToday?.totalCashToday ?? 0)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </section>
          </div>

          {/* Salud de Campañas Activas */}
          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <Megaphone className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Salud de Campañas Activas
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Avance de fichas vendidas, recaudación, gastos y sorteos pendientes.
                  </p>
                </div>
              </div>
              <NavChip href="/admin/campanas" label="Todas las campañas" />
            </div>

            {campaignsOverview.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No hay campañas activas en este momento.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {campaignsOverview.map((c) => {
                  const soldPct =
                    c.totalFichas > 0
                      ? Math.min(100, Math.round((c.confirmedFichas / c.totalFichas) * 100))
                      : 0;
                  const netEst = c.confirmedRevenue - c.sellerCommissions - c.totalExpenses;
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3 dark:border-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                            {c.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                            <Calendar className="h-3 w-3" />
                            Cierra:{' '}
                            {new Date(c.drawAt ?? c.endAt).toLocaleDateString('es-CR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                          {soldPct}% vendido
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                          <span>
                            {c.confirmedFichas.toLocaleString('es-CR')} /{' '}
                            {c.totalFichas.toLocaleString('es-CR')} fichas confirmadas
                          </span>
                          {c.reservedFichas > 0 ? (
                            <span className="text-amber-600 dark:text-amber-400">
                              +{c.reservedFichas} reservadas
                            </span>
                          ) : null}
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all"
                            style={{ width: `${soldPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block">Recaudado</span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {formatCRC(c.confirmedRevenue)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block">Gastos + Com.</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {formatCRC(c.totalExpenses + c.sellerCommissions)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block">Utilidad est.</span>
                          <span
                            className={`font-bold ${
                              netEst >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {formatCRC(netEst)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {c.pendingPrizesCount} premios por evaluar
                        </span>
                        <div className="flex items-center gap-2">
                          <NavChip
                            href={`/admin/sorteos?campaignId=${encodeURIComponent(c.id)}`}
                            label="Sorteos"
                            variant="amber"
                            showArrow={false}
                          />
                          <NavChip
                            href={`/admin/campanas/detalle?id=${encodeURIComponent(c.id)}`}
                            label="Configurar"
                            variant="blue"
                            showArrow={false}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Acciones rápidas */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Acciones rápidas
            </h2>
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`group flex items-start gap-3 rounded-xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-2 focus-visible:outline-none focus-visible:ring-2 ${item.surfaceClass}`}
                  >
                    <div
                      className={`rounded-lg p-2 shrink-0 transition-transform duration-200 group-hover:scale-105 ${item.iconWrapClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
