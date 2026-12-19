'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronDown, ChevronUp, HelpCircle, Settings, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DrawModeTutorialModal } from '@/components/admin/draw-mode-tutorial-modal';
import { NextDrawSpotlight } from '@/components/admin/next-draw-spotlight';
import { PrizeEvaluationCard } from '@/components/admin/prize-evaluation-card';
import { SingleWinnerEvaluationCard } from '@/components/admin/single-winner-evaluation-card';
import { WinnerDeliveryPanel } from '@/components/admin/winner-delivery-panel';
import { DrawsCenterSkeleton } from '@/components/ui/skeleton';
import { AppSelect } from '@/components/ui/app-select';
import { ViewModeToggle, usePersistedViewMode } from '@/components/ui/view-mode-toggle';
import {
  CAMPAIGN_DRAW_MODE,
  CAMPAIGN_STATUS,
  PRIZE_CATEGORY,
  getCampaignStatusBadge,
} from '@/lib/domain-constants';
import {
  getAdminCampaignDetail,
  listAdminCampaigns,
  type AdminCampaignPrize,
} from '@/services/campaigns';

const SORTEOS_TAB = {
  PENDING: 'PENDING',
  EVALUATED: 'EVALUATED',
  DELIVERIES: 'DELIVERIES',
} as const;

type SorteosTab = (typeof SORTEOS_TAB)[keyof typeof SORTEOS_TAB];

function sortPrizesByDrawDate(prizes: AdminCampaignPrize[]): AdminCampaignPrize[] {
  return [...prizes].sort((a, b) => {
    const aTime = a.drawAt ? new Date(a.drawAt).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.drawAt ? new Date(b.drawAt).getTime() : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.position - b.position;
  });
}

function AdminDrawsCenterInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const campaignIdParam = searchParams.get('campaignId') ?? '';
  const tabParam = searchParams.get('tab');
  const activeTab: SorteosTab =
    tabParam === SORTEOS_TAB.EVALUATED || tabParam === SORTEOS_TAB.DELIVERIES
      ? tabParam
      : SORTEOS_TAB.PENDING;
  const scopeParam: 'campaign' | 'all' = searchParams.get('scope') === 'all' ? 'all' : 'campaign';
  const deliveryParam: 'pending' | 'all' =
    searchParams.get('delivery') === 'pending' ? 'pending' : 'all';

  const [pendingFilter, setPendingFilter] = useState<'ALL' | 'MAIN' | 'FLASH'>('ALL');
  const [showFutureFlash, setShowFutureFlash] = useState(false);
  const [viewMode, setViewMode] = usePersistedViewMode('premiatico-sorteos-view', 'list');
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const { data: campaigns, isLoading: loadingCampaigns } = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: listAdminCampaigns,
  });

  const selectedCampaignId = useMemo(() => {
    if (!campaigns || campaigns.length === 0) return '';
    if (campaignIdParam && campaigns.some((c) => c.id === campaignIdParam)) {
      return campaignIdParam;
    }
    const preferred =
      campaigns.find((c) => c.status === CAMPAIGN_STATUS.ACTIVE) ??
      campaigns.find((c) => c.status === CAMPAIGN_STATUS.CLOSED) ??
      campaigns[0];
    return preferred?.id ?? '';
  }, [campaigns, campaignIdParam]);

  const buildSorteosUrl = (overrides: {
    campaignId?: string;
    tab?: SorteosTab;
    scope?: 'campaign' | 'all';
    delivery?: 'pending' | 'all';
  }) => {
    const params = new URLSearchParams();
    const nextCampaignId = overrides.campaignId ?? selectedCampaignId;
    const nextTab = overrides.tab ?? activeTab;
    const nextScope = overrides.scope ?? scopeParam;
    const nextDelivery = overrides.delivery ?? deliveryParam;

    if (nextCampaignId) params.set('campaignId', nextCampaignId);
    if (nextTab !== SORTEOS_TAB.PENDING) params.set('tab', nextTab);
    if (nextTab === SORTEOS_TAB.DELIVERIES && nextScope === 'all') {
      params.set('scope', 'all');
    }
    if (nextTab === SORTEOS_TAB.DELIVERIES && nextDelivery === 'pending') {
      params.set('delivery', 'pending');
    }
    const qs = params.toString();
    return qs ? `/admin/sorteos?${qs}` : '/admin/sorteos';
  };

  useEffect(() => {
    if (selectedCampaignId && selectedCampaignId !== campaignIdParam) {
      router.replace(buildSorteosUrl({ campaignId: selectedCampaignId }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampaignId, campaignIdParam, router]);

  const { data: campaign, isLoading: loadingDetail } = useQuery({
    queryKey: ['admin-campaign-detail', selectedCampaignId],
    queryFn: () => getAdminCampaignDetail(selectedCampaignId),
    enabled: Boolean(selectedCampaignId),
  });

  const allPrizes = campaign?.prizes ?? [];
  const pendingPrizes = useMemo(
    () => sortPrizesByDrawDate(allPrizes.filter((p) => !p.winnerEvaluatedAt)),
    [allPrizes],
  );
  const nextPrizeToEvaluate = useMemo(() => {
    if (pendingPrizes.length === 0) return null;
    return (
      pendingPrizes.find((p) => !p.drawAt || new Date(p.drawAt).getTime() <= nowMs) ??
      pendingPrizes[0]
    );
  }, [pendingPrizes, nowMs]);

  const nextPrizeDrawAtMs = nextPrizeToEvaluate?.drawAt
    ? new Date(nextPrizeToEvaluate.drawAt).getTime()
    : null;

  useEffect(() => {
    if (!nextPrizeDrawAtMs || nextPrizeDrawAtMs <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= nextPrizeDrawAtMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [nextPrizeDrawAtMs]);

  const handleFocusPrize = (prizeId: string) => {
    setPendingFilter('ALL');
    window.setTimeout(() => {
      document.getElementById(`prize-card-${prizeId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 50);
  };

  if (loadingCampaigns) {
    return <DrawsCenterSkeleton />;
  }

  if (!campaigns || campaigns.length === 0) {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          icon={Trophy}
          iconClassName="text-amber-500"
          title="Centro de Sorteos"
          subtitle="Auditá participantes elegibles, ejecutá sorteos en vivo y gestioná ganadores."
        />

        <div className="rounded-2xl border bg-white p-6 text-center space-y-2">
          <Trophy className="mx-auto h-8 w-8 text-amber-500" />
          <h2 className="text-lg font-bold text-slate-900">No hay campañas creadas todavía</h2>
          <p className="text-sm text-slate-500">
            Creá una campaña primero para gestionar sus sorteos.
          </p>
          <Link
            href="/admin/campanas"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Ir a Campañas
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const isSingleWinner =
    (campaign?.drawMode ?? CAMPAIGN_DRAW_MODE.SINGLE_WINNER) ===
    CAMPAIGN_DRAW_MODE.SINGLE_WINNER;
  const digits = campaign?.numberDigits ?? 5;
  const evaluatedPrizes = sortPrizesByDrawDate(
    allPrizes.filter((p) => Boolean(p.winnerEvaluatedAt)),
  ).reverse();

  const hasPendingMainWinner = Boolean(isSingleWinner && campaign && !campaign.winnerResult);
  const hasEvaluatedMainWinner = Boolean(isSingleWinner && campaign && campaign.winnerResult);

  const pendingCount = pendingPrizes.length + (hasPendingMainWinner ? 1 : 0);
  const evaluatedCount = evaluatedPrizes.length + (hasEvaluatedMainWinner ? 1 : 0);

  const pendingMainPrizes = pendingPrizes.filter((p) => p.prizeType !== PRIZE_CATEGORY.FLASH);
  const pendingFlashPrizes = pendingPrizes.filter((p) => p.prizeType === PRIZE_CATEGORY.FLASH);
  const mainCount = pendingMainPrizes.length + (hasPendingMainWinner ? 1 : 0);
  const flashCount = pendingFlashPrizes.length;
  const hasBothCategories = mainCount > 0 && flashCount > 0;

  const readyFlash = pendingFlashPrizes.filter(
    (p) => !p.drawAt || new Date(p.drawAt).getTime() <= nowMs,
  );
  const futureFlash = pendingFlashPrizes.filter(
    (p) => p.drawAt && new Date(p.drawAt).getTime() > nowMs,
  );
  const visibleFlashPrizes = showFutureFlash
    ? pendingFlashPrizes
    : [...readyFlash, ...futureFlash.slice(0, 2)];
  const hiddenFutureCount = Math.max(0, futureFlash.length - 2);

  return (
    <div className="space-y-5">
      {/* Encabezado del Centro de Sorteos */}
      <div className="rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Centro de Sorteos y Evaluaciones
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Auditá participantes elegibles, ejecutá sorteos en vivo, enviá notificaciones y
              revertí evaluaciones sin distracciones de edición.
            </p>
          </div>

          {campaign ? (
            <Link
              href={`/admin/campanas/detalle?id=${encodeURIComponent(campaign.id)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              Configurar campaña
            </Link>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Campaña seleccionada
            </label>
            <AppSelect
              value={selectedCampaignId}
              onChange={(val) =>
                router.replace(buildSorteosUrl({ campaignId: val }))
              }
              ariaLabel="Campaña seleccionada"
              options={campaigns.map((c) => {
                const badge = getCampaignStatusBadge(c.status);
                return {
                  value: c.id,
                  label: c.title,
                  hint: badge.label,
                };
              })}
            />
          </div>

          {campaign ? (
            <div className="flex flex-wrap items-center gap-2 pt-4 sm:pt-5">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  getCampaignStatusBadge(campaign.status).className
                }`}
              >
                {getCampaignStatusBadge(campaign.status).label}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {isSingleWinner ? 'Sorteo único + Flash' : 'Múltiples premios'}
              </span>
              <button
                type="button"
                onClick={() => setTutorialOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 active:scale-95 transition"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Guía de modalidad
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Pestañas operativas */}
      <div className="flex flex-col gap-2.5 border-b border-slate-200 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() => router.replace(buildSorteosUrl({ tab: SORTEOS_TAB.PENDING }))}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === SORTEOS_TAB.PENDING
                ? 'bg-amber-500 text-slate-900 shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Por evaluar ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => router.replace(buildSorteosUrl({ tab: SORTEOS_TAB.EVALUATED }))}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === SORTEOS_TAB.EVALUATED
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Evaluados ({evaluatedCount})
          </button>
          <button
            type="button"
            onClick={() => router.replace(buildSorteosUrl({ tab: SORTEOS_TAB.DELIVERIES }))}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
              activeTab === SORTEOS_TAB.DELIVERIES
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            Entregas
          </button>
        </div>

        {activeTab !== SORTEOS_TAB.DELIVERIES ? (
          <div className="self-end sm:self-auto">
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
          </div>
        ) : null}
      </div>

      {activeTab === SORTEOS_TAB.DELIVERIES ? (
        <WinnerDeliveryPanel
          campaignId={selectedCampaignId || undefined}
          scope={scopeParam}
          onScopeChange={(nextScope) =>
            router.replace(buildSorteosUrl({ tab: SORTEOS_TAB.DELIVERIES, scope: nextScope }))
          }
          initialPendingOnly={deliveryParam === 'pending'}
        />
      ) : loadingDetail || !campaign ? (
        <DrawsCenterSkeleton />
      ) : activeTab === SORTEOS_TAB.PENDING ? (
        <div className="space-y-6">
          {nextPrizeToEvaluate ? (
            <NextDrawSpotlight
              prize={nextPrizeToEvaluate}
              nowMs={nowMs}
              onFocusPrize={handleFocusPrize}
            />
          ) : null}

          {hasBothCategories ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setPendingFilter('ALL')}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  pendingFilter === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Todos ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setPendingFilter('MAIN')}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  pendingFilter === 'MAIN'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                Principales ({mainCount})
              </button>
              <button
                type="button"
                onClick={() => setPendingFilter('FLASH')}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  pendingFilter === 'FLASH'
                    ? 'bg-purple-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Flash ({flashCount})
              </button>
            </div>
          ) : null}

          {mainCount > 0 && pendingFilter !== 'FLASH' ? (
            <section className="space-y-3">
              {hasBothCategories ? (
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  Premios Principales ({mainCount})
                </h2>
              ) : null}
              {hasPendingMainWinner ? <SingleWinnerEvaluationCard campaign={campaign} /> : null}
              {pendingMainPrizes.length > 0 ? (
                <div className={
                    viewMode === 'list'
                      ? 'rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800'
                      : 'grid gap-4 md:grid-cols-2'
                  }>
                  {pendingMainPrizes.map((prize) => (
                    <PrizeEvaluationCard
                      key={prize.id}
                      campaignId={campaign.id}
                      campaignStatus={campaign.status}
                      digits={digits}
                      prize={prize}
                      viewMode={viewMode}
                      isNextUp={nextPrizeToEvaluate?.id === prize.id}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {flashCount > 0 && pendingFilter !== 'MAIN' ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Zap className="h-4 w-4 text-purple-500" />
                  Sorteos Flash ({flashCount})
                </h2>
                {hiddenFutureCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowFutureFlash((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {showFutureFlash ? (
                      <>
                        Ocultar próximos programados
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Ver {hiddenFutureCount} próximos programados
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                ) : null}
              </div>

              <div className={
                    viewMode === 'list'
                      ? 'rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800'
                      : 'grid gap-4 md:grid-cols-2'
                  }>
                {visibleFlashPrizes.map((prize) => (
                  <PrizeEvaluationCard
                    key={prize.id}
                    campaignId={campaign.id}
                    campaignStatus={campaign.status}
                    digits={digits}
                    prize={prize}
                    viewMode={viewMode}
                    isNextUp={nextPrizeToEvaluate?.id === prize.id}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {pendingPrizes.length === 0 && !hasPendingMainWinner ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              No hay sorteos pendientes por evaluar en esta campaña.
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {hasEvaluatedMainWinner ? <SingleWinnerEvaluationCard campaign={campaign} /> : null}

          {evaluatedPrizes.length > 0 ? (
            <div className={
                    viewMode === 'list'
                      ? 'rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800'
                      : 'grid gap-4 md:grid-cols-2'
                  }>
              {evaluatedPrizes.map((prize) => (
                <PrizeEvaluationCard
                  key={prize.id}
                  campaignId={campaign.id}
                  campaignStatus={campaign.status}
                  digits={digits}
                  prize={prize}
                  viewMode={viewMode}
                />
              ))}
            </div>
          ) : !hasEvaluatedMainWinner ? (
            <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              Todavía no se ha evaluado ningún sorteo en esta campaña.
            </div>
          ) : null}
        </div>
      )}
      <DrawModeTutorialModal
        open={tutorialOpen}
        initialTab={
          isSingleWinner ? CAMPAIGN_DRAW_MODE.SINGLE_WINNER : CAMPAIGN_DRAW_MODE.MULTI_PRIZE
        }
        onClose={() => setTutorialOpen(false)}
      />
    </div>
  );
}

export default function AdminDrawsCenterPage() {
  return (
    <Suspense fallback={<DrawsCenterSkeleton />}>
      <AdminDrawsCenterInner />
    </Suspense>
  );
}
