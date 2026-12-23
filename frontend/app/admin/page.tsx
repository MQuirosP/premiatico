'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Megaphone,
  PackageCheck,
  Receipt,
  RefreshCw,
  Store,
  TrendingUp,
  Trophy,
  UserCheck,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import { NavChip } from '@/components/ui/view-chip';
import { formatCRC } from '@/lib/utils';
import { getAdminDashboardRequest, type DashboardScope } from '@/services/admin';
import {
  completeCampaignTourRequest,
  getAdminMeRequest,
  type AdminUser,
} from '@/services/auth';

function formatSignedCRC(amount: number): string {
  if (amount < 0) return `-${formatCRC(Math.abs(amount))}`;
  if (amount > 0) return `+${formatCRC(amount)}`;
  return formatCRC(0);
}

type ChannelPeriod = 'today' | 'week' | 'month' | 'all';

const CHANNEL_PERIOD_META: Record<
  ChannelPeriod,
  { label: string; donutLabel: string; subtitle: string; chipSuffix: string }
> = {
  today: {
    label: 'Hoy',
    donutLabel: 'Confirmado hoy',
    subtitle: 'Campañas activas · efectivo vs SINPE aprobados hoy',
    chipSuffix: 'hoy',
  },
  week: {
    label: 'Esta semana',
    donutLabel: 'Esta semana',
    subtitle: 'Campañas activas · efectivo vs SINPE de la semana',
    chipSuffix: 'semana',
  },
  month: {
    label: 'Este mes',
    donutLabel: 'Este mes',
    subtitle: 'Campañas activas · efectivo vs SINPE del mes',
    chipSuffix: 'mes',
  },
  all: {
    label: 'Todo',
    donutLabel: 'Total activo',
    subtitle: 'Campañas activas · acumulado histórico por canal',
    chipSuffix: 'activo',
  },
};

const DASHBOARD_SCOPE_STORAGE_KEY = 'premiatico:dashboard:scope';

const SCOPE_OPTIONS: Array<{
  value: DashboardScope;
  label: string;
  allLabel: string;
  healthTitle: string;
}> = [
  {
    value: 'ACTIVE_ONLY',
    label: 'Activas',
    allLabel: 'Todas las activas',
    healthTitle: 'Salud de Campañas Activas',
  },
  {
    value: 'FINISHED',
    label: 'Finalizadas',
    allLabel: 'Todas las finalizadas',
    healthTitle: 'Salud de Campañas Finalizadas',
  },
  {
    value: 'ALL',
    label: 'Todas',
    allLabel: 'Todas las campañas',
    healthTitle: 'Salud de Todas las Campañas',
  },
];

const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activa',
  CLOSED: 'Cerrada',
  COMPLETED: 'Completada',
};

export default function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const [channelPeriod, setChannelPeriod] = useState<ChannelPeriod>('today');
  const [scope, setScope] = useState<DashboardScope>('ACTIVE_ONLY');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [openMenuScope, setOpenMenuScope] = useState<DashboardScope | null>(null);
  const [expandedCampaignIds, setExpandedCampaignIds] = useState<Record<string, boolean>>({});
  const scopeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DASHBOARD_SCOPE_STORAGE_KEY);
      if (saved === 'ACTIVE_ONLY' || saved === 'FINISHED' || saved === 'ALL') {
        setScope(saved);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (!openMenuScope) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (scopeMenuRef.current && !scopeMenuRef.current.contains(event.target as Node)) {
        setOpenMenuScope(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuScope(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuScope]);

  const handleScopeChipClick = (next: DashboardScope) => {
    if (scope !== next) {
      setScope(next);
      setSelectedCampaignId(null);
      setOpenMenuScope(next);
      try {
        localStorage.setItem(DASHBOARD_SCOPE_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      return;
    }
    setOpenMenuScope((prev) => (prev === next ? null : next));
  };

  const handleSelectCampaign = (campaignId: string | null) => {
    setSelectedCampaignId(campaignId);
    setOpenMenuScope(null);
  };

  const toggleCampaignDetail = (campaignId: string) => {
    setExpandedCampaignIds((prev) => ({ ...prev, [campaignId]: !prev[campaignId] }));
  };

  const scopeMeta = SCOPE_OPTIONS.find((o) => o.value === scope) ?? SCOPE_OPTIONS[0]!;

  const { data: meData } = useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMeRequest,
  });
  const showCampaignTourBanner = meData?.admin.hasCompletedCampaignTour === false;

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-dashboard', scope, selectedCampaignId],
    queryFn: () => getAdminDashboardRequest(scope, selectedCampaignId ?? undefined),
    refetchInterval: 60_000,
  });

  const scopeCampaigns = data?.scopeCampaigns ?? [];
  const selectedCampaign = selectedCampaignId
    ? scopeCampaigns.find((c) => c.id === selectedCampaignId) ?? null
    : null;

  const kpis = data?.executiveKpis;
  const cash = data?.cashAndSellers;
  const salesPeriodData =
    data?.salesBreakdownByPeriod?.[channelPeriod] ?? data?.salesBreakdownToday;
  const periodMeta = CHANNEL_PERIOD_META[channelPeriod];
  const alerts = data?.operationsAlerts;
  const campaignsOverview = data?.activeCampaignsOverview ?? [];

  const hasAlerts = Boolean(
    alerts &&
      (alerts.pendingSinpeCount > 0 ||
        alerts.overduePrizesCount > 0 ||
        alerts.pendingDeliveriesCount > 0 ||
        alerts.nextDraw),
  );

  const marginPct = kpis ? (kpis.netMarginBps / 100).toFixed(1) : '0.0';
  const netProfit = kpis?.estimatedNetProfit ?? 0;
  const netLiquidity = kpis?.netSellerLiquidity ?? 0;
  const todayConfirmed = kpis?.todaySummary.confirmedCount ?? 0;
  const todayPendingTotal =
    (kpis?.todaySummary.underReviewCount ?? 0) + (kpis?.todaySummary.pendingPaymentCount ?? 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={LayoutDashboard}
        title="Dashboard Ejecutivo"
        subtitle="Rentabilidad, liquidez con vendedores, ingresos del día y estado de campañas activas."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              ref={scopeMenuRef}
              role="group"
              aria-label="Alcance de campañas"
              className="relative inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
            >
              {SCOPE_OPTIONS.map((opt) => {
                const isActive = scope === opt.value;
                const isMenuOpen = openMenuScope === opt.value;
                return (
                  <div key={opt.value} className="relative flex items-center">
                    <button
                      type="button"
                      aria-expanded={isActive ? isMenuOpen : false}
                      onClick={() => handleScopeChipClick(opt.value)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isActive && selectedCampaign ? (
                        <span className="max-w-[140px] truncate rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-blue-700/80 dark:text-blue-50">
                          {selectedCampaign.title}
                        </span>
                      ) : null}
                      {isActive ? (
                        <ChevronDown
                          className={`h-3 w-3 opacity-80 transition-transform ${
                            isMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      ) : null}
                    </button>
                  </div>
                );
              })}

              {openMenuScope === scope ? (
                <div
                  role="menu"
                  className="animate-popover-in origin-top-left sm:origin-top-right absolute left-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl sm:left-auto sm:right-0 dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectCampaign(null)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      selectedCampaignId === null
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{scopeMeta.allLabel}</span>
                    {selectedCampaignId === null ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : null}
                  </button>

                  <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

                  <div className="max-h-64 overflow-y-auto space-y-0.5">
                    {isFetching && scopeCampaigns.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                        Cargando campañas...
                      </p>
                    ) : scopeCampaigns.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                        No hay campañas en este alcance.
                      </p>
                    ) : (
                      scopeCampaigns.map((c) => {
                        const isSelected = selectedCampaignId === c.id;
                        const statusLabel = CAMPAIGN_STATUS_LABEL[c.status] ?? c.status;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectCampaign(c.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                              isSelected
                                ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate">{c.title}</span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {scope !== 'ACTIVE_ONLY' ? (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {statusLabel}
                                </span>
                              ) : null}
                              {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </div>
            {selectedCampaign ? (
              <button
                type="button"
                onClick={() => handleSelectCampaign(null)}
                title="Ver todas las campañas del alcance"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-3 w-3" />
                Limpiar
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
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
              className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Omitir
            </button>
            <Link
              href="/admin/campanas?tour=1"
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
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
          {/* Fila 1: 4 KPIs Ejecutivos Únicos (sin duplicar Salud ni Alertas) */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-white to-white p-5 shadow-sm dark:border-emerald-900/60 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Utilidad neta estimada
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  netProfit < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatCRC(netProfit)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Margen {marginPct}% tras comisiones y gastos
              </p>
            </div>

            <div className="rounded-xl border border-blue-200/80 bg-gradient-to-br from-blue-50/80 via-white to-white p-5 shadow-sm dark:border-blue-900/60 dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Ticket promedio (AOV)
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                  <Receipt className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatCRC(kpis?.averageOrderValue ?? 0)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {kpis?.confirmedOrdersCount ?? 0}{' '}
                {(kpis?.confirmedOrdersCount ?? 0) === 1
                  ? 'pedido confirmado'
                  : 'pedidos confirmados'}
              </p>
            </div>

            <div className="rounded-xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50/80 via-white to-white p-5 shadow-sm dark:border-cyan-900/60 dark:from-cyan-950/40 dark:via-slate-900 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Liquidez neta vendedores
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-900/60 dark:text-cyan-300">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  netLiquidity < 0
                    ? 'text-red-600 dark:text-red-400'
                    : netLiquidity > 0
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatSignedCRC(netLiquidity)}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Por recoger menos comisiones por pagar
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-white p-5 shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Actividad de hoy
                </p>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {todayConfirmed} {todayConfirmed === 1 ? 'confirmado' : 'confirmados'}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {todayPendingTotal > 0
                  ? `${todayPendingTotal} ${todayPendingTotal === 1 ? 'pendiente/revisión' : 'pendientes/revisión'} (${formatCRC(kpis?.todaySummary.pendingReviewAmount ?? 0)})`
                  : 'Sin pedidos pendientes hoy'}
              </p>
            </div>
          </div>

          {/* Fila 2: Bandeja de Acción Inmediata (único lugar de alertas operativas) */}
          {hasAlerts && alerts ? (
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {alerts.pendingSinpeCount > 0 ? (
                <Link
                  href="/admin/pedidos?status=UNDER_REVIEW"
                  className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 hover:bg-amber-100/80 active:scale-[0.99] transition dark:border-amber-700/70 dark:bg-amber-950/40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
                    <Receipt className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {alerts.pendingSinpeCount}{' '}
                      {alerts.pendingSinpeCount === 1
                        ? 'comprobante SINPE por revisar'
                        : 'comprobantes SINPE por revisar'}
                    </p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Revisar y aprobar fichas
                    </p>
                  </div>
                </Link>
              ) : null}

              {alerts.overduePrizesCount > 0 ? (
                <Link
                  href={
                    alerts.firstOverdueCampaignId
                      ? `/admin/sorteos?campaignId=${encodeURIComponent(alerts.firstOverdueCampaignId)}&tab=PENDING`
                      : '/admin/sorteos?tab=PENDING'
                  }
                  className="flex items-center gap-3 rounded-xl border border-red-300 bg-red-50/90 p-3.5 hover:bg-red-100/80 active:scale-[0.99] transition dark:border-red-800/70 dark:bg-red-950/40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-red-900 dark:text-red-200">
                      {alerts.overduePrizesCount}{' '}
                      {alerts.overduePrizesCount === 1
                        ? 'sorteo listo para evaluar'
                        : 'sorteos listos para evaluar'}
                    </p>
                    <p className="text-[11px] text-red-700 dark:text-red-300">
                      Ir al Centro de Sorteos
                    </p>
                  </div>
                </Link>
              ) : null}

              {alerts.pendingDeliveriesCount > 0 ? (
                <Link
                  href="/admin/sorteos?tab=DELIVERIES&scope=all&delivery=pending"
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 hover:bg-emerald-100/70 active:scale-[0.99] transition dark:border-emerald-800/60 dark:bg-emerald-950/30"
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
                  href={`/admin/sorteos?campaignId=${encodeURIComponent(alerts.nextDraw.campaignId)}&tab=PENDING`}
                  className="flex items-center gap-3 rounded-xl border border-purple-200 bg-purple-50/80 p-3.5 hover:bg-purple-100/70 active:scale-[0.99] transition dark:border-purple-800/60 dark:bg-purple-950/30"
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

          {/* Fila 3: Cajas/Vendedores + Dona de Ingresos Hoy */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Estado de Cajas y Vendedores */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Cajas y Vendedores
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cash?.activeSellersCount ?? 0}{' '}
                      {(cash?.activeSellersCount ?? 0) === 1
                        ? 'vendedor activo'
                        : 'vendedores activos'}{' '}
                      · <span className="whitespace-nowrap">Al día: {cash?.settledSellersCount ?? 0}</span>
                    </p>
                  </div>
                </div>
                <div className="self-start sm:self-auto shrink-0">
                  <NavChip
                    href="/admin/vendedores"
                    label={
                      cash && cash.activeSellersCount > 5
                        ? `Ver todos (${cash.activeSellersCount})`
                        : 'Gestionar'
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex items-center justify-between gap-3 sm:block rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Por recoger (efec.)
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 sm:hidden">
                      {cash?.pendingCollectionSellersCount ?? 0}{' '}
                      {(cash?.pendingCollectionSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                    </p>
                  </div>
                  <p className="sm:mt-1 text-sm sm:text-base font-bold text-blue-700 dark:text-blue-400 tabular-nums whitespace-nowrap">
                    {formatCRC(cash?.totalPendingCollection ?? 0)}
                  </p>
                  <p className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {cash?.pendingCollectionSellersCount ?? 0}{' '}
                    {(cash?.pendingCollectionSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:block rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Por pagar (com.)
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 sm:hidden">
                      {cash?.owedToSellersCount ?? 0}{' '}
                      {(cash?.owedToSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                    </p>
                  </div>
                  <p className="sm:mt-1 text-sm sm:text-base font-bold text-red-600 dark:text-red-400 tabular-nums whitespace-nowrap">
                    {formatCRC(cash?.totalOwedToSellers ?? 0)}
                  </p>
                  <p className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {cash?.owedToSellersCount ?? 0}{' '}
                    {(cash?.owedToSellersCount ?? 0) === 1 ? 'vendedor' : 'vendedores'}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:block rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Liquidaciones
                  </p>
                  <div className="text-right sm:text-left">
                    <p className="sm:mt-1 text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      Cobrado: {formatCRC(cash?.totalCollected ?? 0)}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums whitespace-nowrap">
                      Pagado: {formatCRC(cash?.totalPaidOut ?? 0)}
                    </p>
                  </div>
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
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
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

            {/* Ventas Confirmadas por Canal y Medio */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Ingresos Confirmados por Canal y Medio
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {periodMeta.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 max-w-full">
                  <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
                    {(['today', 'week', 'month', 'all'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setChannelPeriod(period)}
                        className={`rounded-md px-2.5 py-1 font-semibold transition ${
                          channelPeriod === period
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {CHANNEL_PERIOD_META[period].label}
                      </button>
                    ))}
                  </div>
                  <NavChip href="/admin/auditoria" label="Ver Reportes" />
                </div>
              </div>

              {(() => {
                const total =
                  salesPeriodData?.totalRevenue ?? salesPeriodData?.totalTodayRevenue ?? 0;
                const channels = [
                  {
                    label: 'Web · SINPE Móvil',
                    icon: Globe,
                    amount: salesPeriodData?.webSinpeRevenue ?? salesPeriodData?.webRevenue ?? 0,
                    orders: salesPeriodData?.webSinpeOrders ?? salesPeriodData?.webOrders ?? 0,
                    dotClass: 'bg-blue-500',
                    strokeColor: '#3b82f6',
                  },
                  {
                    label: 'Vendedores · Efectivo',
                    icon: Banknote,
                    amount: salesPeriodData?.sellerCashRevenue ?? 0,
                    orders: salesPeriodData?.sellerCashOrders ?? 0,
                    dotClass: 'bg-emerald-500',
                    strokeColor: '#10b981',
                  },
                  {
                    label: 'Vendedores · SINPE',
                    icon: UserCheck,
                    amount: salesPeriodData?.sellerSinpeRevenue ?? 0,
                    orders: salesPeriodData?.sellerSinpeOrders ?? 0,
                    dotClass: 'bg-cyan-500',
                    strokeColor: '#06b6d4',
                  },
                  {
                    label: 'Aliados / Partner',
                    icon: Store,
                    amount: salesPeriodData?.partnerRevenue ?? 0,
                    orders: salesPeriodData?.partnerOrders ?? 0,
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
                      <div className="relative h-40 w-40 shrink-0">
                        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                          <circle
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="transparent"
                            strokeWidth="13"
                            className="stroke-slate-100 dark:stroke-slate-800"
                          />
                          {channels.map((channel) => {
                            const ratio = total > 0 && channel.amount > 0 ? channel.amount / total : 0;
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
                                strokeWidth="13"
                                strokeDasharray={`${dashLength} ${circumference}`}
                                strokeDashoffset={dashOffset}
                                className="transition-all duration-500 ease-out"
                              />
                            );
                          })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                          <span className="text-[9px] font-bold uppercase tracking-wide leading-tight text-slate-600 dark:text-slate-300">
                            {periodMeta.donutLabel}
                          </span>
                          <span className="mt-0.5 text-xs font-extrabold text-slate-900 dark:text-slate-100 tabular-nums transition-opacity duration-300">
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
                                <span
                                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${channel.dotClass}`}
                                />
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

                    {/* Resumen rápido por medio de pago + contexto de pendientes hoy */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 font-semibold text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/30 dark:text-blue-200 tabular-nums">
                        Total SINPE:{' '}
                        {formatCRC(
                          salesPeriodData?.totalSinpe ?? salesPeriodData?.totalSinpeToday ?? 0,
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200 tabular-nums">
                        Total Efectivo:{' '}
                        {formatCRC(
                          salesPeriodData?.totalCash ?? salesPeriodData?.totalCashToday ?? 0,
                        )}
                      </span>
                      {todayPendingTotal > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50/80 px-2.5 py-1 font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200 tabular-nums">
                          Pendientes/revisión hoy: {todayPendingTotal} (
                          {formatCRC(kpis?.todaySummary.pendingReviewAmount ?? 0)})
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })()}
            </section>
          </div>

          {/* Fila 4: Salud de Campañas */}
          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <Megaphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {selectedCampaign
                      ? `Salud · ${selectedCampaign.title}`
                      : `${scopeMeta.healthTitle} · ${campaignsOverview.length}`}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Avance de fichas, recaudación, costos y utilidad estimada.
                  </p>
                </div>
              </div>
              <div className="self-start sm:self-auto shrink-0">
                <NavChip href="/admin/campanas" label="Ver campañas" />
              </div>
            </div>

            {campaignsOverview.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No hay campañas para el alcance seleccionado en este momento.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {campaignsOverview.map((c) => {
                  const soldPct =
                    c.totalFichas > 0
                      ? Math.min(100, Math.round((c.confirmedFichas / c.totalFichas) * 100))
                      : 0;
                  const totalCost = c.totalExpenses + c.sellerCommissions;
                  const netEst = c.confirmedRevenue - totalCost;
                  const coveragePct =
                    totalCost > 0
                      ? Math.min(100, Math.round((c.confirmedRevenue / totalCost) * 100))
                      : c.confirmedRevenue > 0
                        ? 100
                        : 0;
                  const costSharePct =
                    c.confirmedRevenue > 0 && totalCost > 0
                      ? Math.min(100, Math.round((totalCost / c.confirmedRevenue) * 100))
                      : 0;
                  const profitSharePct = Math.max(0, 100 - costSharePct);

                  const campaignStatus = scopeCampaigns.find((sc) => sc.id === c.id)?.status;
                  const statusLabel = campaignStatus
                    ? (CAMPAIGN_STATUS_LABEL[campaignStatus] ?? campaignStatus)
                    : null;
                  const isSingleCampaign = campaignsOverview.length === 1;
                  const isExpanded = isSingleCampaign || Boolean(expandedCampaignIds[c.id]);

                  const cb = c.channelBreakdown;
                  const campaignChannels = [
                    {
                      label: 'Web SINPE',
                      amount: cb?.webSinpeRevenue ?? 0,
                      colorClass: 'bg-blue-500',
                      dotClass: 'bg-blue-500',
                    },
                    {
                      label: 'Vend. Efectivo',
                      amount: cb?.sellerCashRevenue ?? 0,
                      colorClass: 'bg-emerald-500',
                      dotClass: 'bg-emerald-500',
                    },
                    {
                      label: 'Vend. SINPE',
                      amount: cb?.sellerSinpeRevenue ?? 0,
                      colorClass: 'bg-cyan-500',
                      dotClass: 'bg-cyan-500',
                    },
                    {
                      label: 'Aliados',
                      amount: cb?.partnerRevenue ?? 0,
                      colorClass: 'bg-violet-500',
                      dotClass: 'bg-violet-500',
                    },
                  ];
                  const channelTotal = campaignChannels.reduce((acc, ch) => acc + ch.amount, 0);
                  const activeChannels = campaignChannels.filter((ch) => ch.amount > 0);

                  return (
                    <div key={c.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        {/* Identidad + avance */}
                        <div className="min-w-0 lg:w-[34%] space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              {c.title}
                            </h3>
                            {scope !== 'ACTIVE_ONLY' && statusLabel ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {statusLabel}
                              </span>
                            ) : null}
                            {c.pendingPrizesCount > 0 ? (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {c.pendingPrizesCount} por evaluar
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Calendar className="h-3 w-3" />
                              {new Date(c.drawAt ?? c.endAt).toLocaleDateString('es-CR', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                            <span className="tabular-nums truncate">
                              {c.confirmedFichas.toLocaleString('es-CR')} /{' '}
                              {c.totalFichas.toLocaleString('es-CR')} fichas ·{' '}
                              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                                {soldPct}%
                              </strong>
                            </span>
                            {c.reservedFichas > 0 ? (
                              <span className="text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                                +{c.reservedFichas} res.
                              </span>
                            ) : null}
                          </div>

                          <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-blue-500 transition-all"
                              style={{ width: `${soldPct}%` }}
                            />
                          </div>
                        </div>

                        {/* Montos financieros tabulares */}
                        <div className="grid grid-cols-3 gap-3 sm:gap-5 lg:w-[38%]">
                          <div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Recaudado
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                              {formatCRC(c.confirmedRevenue)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Gastos + Com.
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                              {formatCRC(totalCost)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Utilidad est.
                            </p>
                            <p
                              className={`text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap ${
                                netEst >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {formatSignedCRC(netEst)}
                            </p>
                          </div>
                        </div>

                        {/* Acciones compactas */}
                        <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                          {!isSingleCampaign ? (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleCampaignDetail(c.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Detalle
                              <ChevronDown
                                className={`h-3 w-3 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          ) : null}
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

                      {/* Detalle bajo demanda (o automático si hay 1 sola campaña) */}
                      <div
                        aria-hidden={!isExpanded}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                          isExpanded
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="grid gap-4 md:grid-cols-2 pt-3 border-t border-slate-100/80 dark:border-slate-800/70">
                            {/* Punto de equilibrio */}
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                <span className="font-medium text-slate-600 dark:text-slate-300">
                                  Punto de equilibrio
                                </span>
                                <span
                                  className={`font-medium tabular-nums ${
                                    c.confirmedRevenue === 0 && totalCost === 0
                                      ? 'text-slate-500 dark:text-slate-400'
                                      : netEst >= 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {c.confirmedRevenue === 0 && totalCost === 0
                                    ? 'Sin movimientos aún'
                                    : totalCost === 0
                                      ? '100% margen (sin costos)'
                                      : netEst >= 0
                                        ? `Superado (${formatSignedCRC(netEst)})`
                                        : `Cobertura ${coveragePct}% · Faltan ${formatCRC(Math.abs(netEst))}`}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
                                {c.confirmedRevenue === 0 && totalCost === 0 ? null : netEst < 0 ? (
                                  <div
                                    className="h-full rounded-full bg-amber-500 transition-all"
                                    style={{ width: `${coveragePct}%` }}
                                  />
                                ) : (
                                  <>
                                    {costSharePct > 0 ? (
                                      <div
                                        className="h-full bg-slate-400 dark:bg-slate-500 transition-all"
                                        style={{ width: `${costSharePct}%` }}
                                        title={`Costos: ${costSharePct}%`}
                                      />
                                    ) : null}
                                    {profitSharePct > 0 ? (
                                      <div
                                        className="h-full bg-emerald-500 transition-all"
                                        style={{ width: `${profitSharePct}%` }}
                                        title={`Utilidad: ${profitSharePct}%`}
                                      />
                                    ) : null}
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Ingresos por canal */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-medium text-slate-600 dark:text-slate-300">
                                  Ingresos por canal
                                </span>
                                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                  {channelTotal > 0 ? formatCRC(channelTotal) : 'Sin ingresos confirmados'}
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
                                {channelTotal > 0
                                  ? activeChannels.map((ch) => {
                                      const pct = (ch.amount / channelTotal) * 100;
                                      return (
                                        <div
                                          key={ch.label}
                                          className={`h-full ${ch.colorClass} transition-all`}
                                          style={{ width: `${pct}%` }}
                                          title={`${ch.label}: ${formatCRC(ch.amount)} (${Math.round(pct)}%)`}
                                        />
                                      );
                                    })
                                  : null}
                              </div>
                              {activeChannels.length > 0 ? (
                                <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                                  {activeChannels.map((ch) => {
                                    const pct = Math.round((ch.amount / channelTotal) * 100);
                                    return (
                                      <span
                                        key={ch.label}
                                        className="inline-flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-300 tabular-nums"
                                      >
                                        <span className={`h-2 w-2 rounded-full ${ch.dotClass}`} />
                                        <span>{ch.label}:</span>
                                        <strong className="font-semibold text-slate-800 dark:text-slate-100">
                                          {pct}%
                                        </strong>
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
