'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Calendar, Ticket, Zap } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { HeroPassPreview } from '@/components/public/hero-pass-preview';
import { CampaignWaitOverlay } from '@/components/public/campaign-wait-overlay';
import { CampaignProgressBar } from '@/components/shared/campaign-progress';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { getCampaignTheme } from '@/lib/campaign-themes';
import { PRIZE_CATEGORY } from '@/lib/domain-constants';
import { getPublicAccentTheme } from '@/lib/public-accent';
import { formatCRC } from '@/lib/utils';
import { listPublicCampaigns } from '@/services/campaigns';
import { getPublicSupportInfo } from '@/services/support';

const DEFAULT_HERO_TITLE = 'Elegí tu combo, descubrí tus fichas y participá por grandes premios';
const DEFAULT_HERO_SUBTITLE =
  'Adquirí tus pases digitales, recibí tus fichas asignadas al instante y pagá fácil con SINPE Móvil.';

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Elegí tu combo',
    description: 'Seleccioná la campaña y el paquete de fichas que prefirás.',
  },
  {
    number: '02',
    title: 'Descubrí tus fichas',
    description: 'Escogé tus números o recibilos al azar con respaldo en tu pase digital.',
  },
  {
    number: '03',
    title: 'Pagá con SINPE Móvil',
    description: 'Subí tu comprobante y seguí tu pedido en línea al instante.',
  },
];

export default function HomePage() {
  const queryClient = useQueryClient();

  const { data: campaigns, isLoading, isError } = useQuery({
    queryKey: ['public-campaigns'],
    queryFn: listPublicCampaigns,
  });

  const { data: support } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
    staleTime: 0,
    retry: 1,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('premiatico-site-settings');
    channel.onmessage = () => {
      void queryClient.invalidateQueries({ queryKey: ['public-support-info'] });
    };
    return () => {
      channel.close();
    };
  }, [queryClient]);

  const accent = getPublicAccentTheme(support?.publicAccentTheme);
  const heroTitle = support?.publicHeroTitle?.trim() || DEFAULT_HERO_TITLE;
  const heroSubtitle = support?.publicHeroSubtitle?.trim() || DEFAULT_HERO_SUBTITLE;
  const showHeroPass = support?.publicShowHeroPass ?? true;
  const heroPassGlow = support?.publicHeroPassGlow ?? true;
  const showHowItWorks = support?.publicShowHowItWorks ?? true;

  const campaignCount = campaigns?.length ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className={`${accent.heroBg} text-white border-b ${accent.heroBorder}`}>
          <div
            className={`mx-auto max-w-6xl px-4 py-12 sm:py-16 ${
              showHeroPass
                ? 'grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center'
                : 'max-w-3xl text-center'
            }`}
          >
            <div className={`space-y-5 ${showHeroPass ? 'text-left' : 'text-center'}`}>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                {heroTitle}
              </h1>
              <p
                className={`${accent.heroMutedText} text-base sm:text-lg leading-relaxed ${
                  showHeroPass ? 'max-w-xl' : 'max-w-2xl mx-auto'
                }`}
              >
                {heroSubtitle}
              </p>
              <div
                className={`pt-1 flex flex-wrap items-center gap-3 ${
                  showHeroPass ? 'justify-start' : 'justify-center'
                }`}
              >
                <a
                  href="#campanas"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-95"
                >
                  <span>Explorar campañas</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/ganadores"
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold backdrop-blur transition active:scale-95 ${accent.heroSecondaryBtn}`}
                >
                  <span>Ver ganadores</span>
                </Link>
              </div>
            </div>

            {showHeroPass ? (
              <div className="lg:justify-self-end w-full">
                <HeroPassPreview accentTheme={accent.id} glowEnabled={heroPassGlow} />
              </div>
            ) : null}
          </div>
        </section>

        {/* Cómo funciona */}
        {showHowItWorks ? (
          <section className="border-b border-slate-200 bg-white">
            <div className="mx-auto max-w-6xl px-4 py-7">
              <div className="grid gap-5 md:grid-cols-3">
                {HOW_IT_WORKS_STEPS.map((step) => (
                  <div key={step.number} className="flex items-start gap-3.5">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${accent.stepBadge}`}
                    >
                      {step.number}
                    </span>
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-bold text-slate-900">{step.title}</h2>
                      <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* Catálogo de campañas */}
        <section id="campanas" className="mx-auto max-w-6xl px-4 py-12">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Campañas activas
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Elegí una promoción para ver sus premios disponibles y seleccionar tus fichas.
              </p>
            </div>
          </div>

          {isLoading ? (
            <CardGridSkeleton count={3} />
          ) : isError ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
              No pudimos cargar las campañas en este momento. Intentá de nuevo en unos segundos.
            </div>
          ) : !campaigns || campaigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              <Ticket className="h-10 w-10 mx-auto mb-3 text-slate-400" />
              <p className="font-medium text-slate-700">
                No hay campañas activas en este momento.
              </p>
              <p className="text-sm mt-1">
                Muy pronto publicaremos nuevas promociones. ¡Más fichas, más emoción!
              </p>
            </div>
          ) : campaignCount === 1 && campaigns[0] ? (
            (() => {
              const campaign = campaigns[0];
              const minPrice = campaign.combos.reduce(
                (min, c) => (c.price < min ? c.price : min),
                campaign.combos[0]?.price ?? 0,
              );
              const hasPendingFlash = (campaign.prizes ?? []).some(
                (p) => p.prizeType === PRIZE_CATEGORY.FLASH && !p.winnerEvaluatedAt,
              );
              const campaignTheme = getCampaignTheme(campaign.themeColor);
              const isSoldOut = campaign.progress.availableFichas <= 0;
              const salesClosed =
                campaign.status !== 'ACTIVE' || new Date(campaign.endAt).getTime() <= Date.now();

              return (
                <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className={`h-1.5 w-full ${campaignTheme.comboBanner}`} />
                  <div
                    className={
                      campaign.coverImageUrl
                        ? 'grid lg:grid-cols-[1.1fr_1fr] items-stretch'
                        : 'block'
                    }
                  >
                    {campaign.coverImageUrl ? (
                      <div className="aspect-[16/10] lg:aspect-auto lg:min-h-[340px] w-full overflow-hidden bg-slate-900">
                        <img
                          src={campaign.coverImageUrl}
                          alt={campaign.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-col justify-between p-6 sm:p-8 space-y-6">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                              {campaign.category}
                            </span>
                            {hasPendingFlash ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                                <Zap className="h-3 w-3 text-amber-600" />
                                Incluye Flash
                              </span>
                            ) : null}
                          </div>
                          {salesClosed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                              Ventas cerradas · Esperando sorteo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <Calendar className="h-3.5 w-3.5" />
                              Cierra {new Date(campaign.endAt).toLocaleDateString('es-CR')}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                            {campaign.title}
                          </h3>
                          {campaign.subtitle ? (
                            <p className="mt-1 text-sm sm:text-base font-semibold text-slate-500">
                              {campaign.subtitle}
                            </p>
                          ) : null}
                          <p className="mt-2 text-sm sm:text-base text-slate-600 whitespace-pre-line leading-relaxed max-w-prose">
                            {campaign.description}
                          </p>
                          {campaign.drawAt || campaign.drawReference ? (
                            <p className="mt-3 text-xs font-semibold text-amber-700">
                              {campaign.drawAt
                                ? `Juega ${new Date(campaign.drawAt).toLocaleDateString('es-CR')}`
                                : 'Sorteo'}
                              {campaign.drawReference ? ` · ${campaign.drawReference}` : ''}
                            </p>
                          ) : null}
                        </div>

                        <CampaignProgressBar
                          progress={campaign.progress}
                          showAvailable={!salesClosed && !isSoldOut}
                        />
                      </div>

                      <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                        {isSoldOut ? (
                          <div>
                            <p className="text-xs font-semibold text-emerald-700">
                              100% vendido
                            </p>
                            <p className="text-sm font-bold text-slate-900">
                              ¡Agotado! Esperando sorteo
                            </p>
                          </div>
                        ) : salesClosed ? (
                          <div>
                            <p className="text-xs font-semibold text-amber-700">
                              Ventas cerradas
                            </p>
                            <p className="text-sm font-bold text-slate-900">
                              ¡Ventas cerradas! Esperando sorteo
                            </p>
                          </div>
                        ) : minPrice > 0 ? (
                          <div>
                            <p className="text-xs font-medium text-slate-500">Combos desde</p>
                            <p className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                              {formatCRC(minPrice)}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                              ¡Próximamente!
                            </p>
                            <p className="text-sm font-bold text-slate-900">
                              Pases disponibles pronto
                            </p>
                          </div>
                        )}
                        <Link
                          href={`/campana?slug=${encodeURIComponent(campaign.slug)}`}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition active:scale-95 ${accent.primaryBtn}`}
                        >
                          <span>
                            {salesClosed || isSoldOut
                              ? 'Ver sorteo y premios'
                              : minPrice > 0
                                ? 'Elegí tu combo'
                                : 'Ver detalles'}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })()
          ) : (
            <div
              className={`grid gap-6 ${
                campaignCount === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {campaigns.map((campaign) => {
                const minPrice = campaign.combos.reduce(
                  (min, c) => (c.price < min ? c.price : min),
                  campaign.combos[0]?.price ?? 0,
                );
                const hasPendingFlash = (campaign.prizes ?? []).some(
                (p) => p.prizeType === PRIZE_CATEGORY.FLASH && !p.winnerEvaluatedAt,
              );
                const isSoldOut = campaign.progress.availableFichas <= 0;
                const salesClosed =
                  campaign.status !== 'ACTIVE' || new Date(campaign.endAt).getTime() <= Date.now();
                const campaignTheme = getCampaignTheme(campaign.themeColor);
                return (
                  <article
                    key={campaign.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                  >
                    <div className={`h-1.5 w-full shrink-0 ${campaignTheme.comboBanner}`} />
                    {campaign.coverImageUrl ? (
                      <div className="aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-900">
                        <img
                          src={campaign.coverImageUrl}
                          alt={campaign.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}

                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex items-center justify-between gap-2 min-h-[28px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 whitespace-nowrap">
                            {campaign.category}
                          </span>
                          {hasPendingFlash ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800 whitespace-nowrap">
                              <Zap className="h-3 w-3 text-amber-600 shrink-0" />
                              Flash
                            </span>
                          ) : null}
                        </div>
                        {salesClosed ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0">
                            Ventas cerradas
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 whitespace-nowrap shrink-0">
                            <Calendar className="h-3.5 w-3.5" />
                            Cierra {new Date(campaign.endAt).toLocaleDateString('es-CR')}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex-1">
                        <h3 className="text-xl font-bold text-slate-900 line-clamp-1">
                          {campaign.title}
                        </h3>
                        <p className="mt-0.5 text-sm font-semibold text-slate-500 line-clamp-1 min-h-[20px]">
                          {campaign.subtitle || '\u00A0'}
                        </p>
                        <p className="mt-1.5 line-clamp-3 min-h-[60px] text-sm text-slate-600 whitespace-pre-line">
                          {campaign.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3">
                        <p
                          className="text-xs font-medium text-amber-700 truncate min-h-[16px]"
                          title={
                            campaign.drawAt || campaign.drawReference
                              ? `${
                                  campaign.drawAt
                                    ? `Juega ${new Date(campaign.drawAt).toLocaleDateString('es-CR')}`
                                    : 'Sorteo'
                                }${campaign.drawReference ? ` · ${campaign.drawReference}` : ''}`
                              : undefined
                          }
                        >
                          {campaign.drawAt || campaign.drawReference ? (
                            <>
                              {campaign.drawAt
                                ? `Juega ${new Date(campaign.drawAt).toLocaleDateString('es-CR')}`
                                : 'Sorteo'}
                              {campaign.drawReference ? ` · ${campaign.drawReference}` : ''}
                            </>
                          ) : (
                            '\u00A0'
                          )}
                        </p>

                        <CampaignProgressBar
                          progress={campaign.progress}
                          showAvailable={!salesClosed && !isSoldOut}
                        />
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      {isSoldOut ? (
                        <div>
                          <p className="text-xs font-semibold text-emerald-700">100% vendido</p>
                          <p className="text-sm font-bold text-slate-900">¡Agotado!</p>
                        </div>
                      ) : salesClosed ? (
                        <div>
                          <p className="text-xs font-semibold text-amber-700">Ventas cerradas</p>
                          <p className="text-sm font-bold text-slate-900">Esperando sorteo</p>
                        </div>
                      ) : minPrice > 0 ? (
                        <div>
                          <p className="text-xs font-medium text-slate-500">Combos desde</p>
                          <p className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                            {formatCRC(minPrice)}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                            ¡Próximamente!
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            Pases disponibles pronto
                          </p>
                        </div>
                      )}
                      <Link
                        href={`/campana?slug=${encodeURIComponent(campaign.slug)}`}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-95 ${accent.primaryBtn}`}
                      >
                        <span>
                          {salesClosed || isSoldOut
                            ? 'Ver sorteo'
                            : minPrice > 0
                              ? 'Elegí tu combo'
                              : 'Ver detalles'}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />

      {!isLoading && !isError && (!campaigns || campaigns.length === 0) ? (
        <CampaignWaitOverlay />
      ) : null}
    </div>
  );
}
