'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Calendar, Hash } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { CampaignCountdown } from '@/components/campaign-countdown';
import { CampaignProgressBar } from '@/components/campaign-progress';
import { CampaignPublicGallery } from '@/components/campaign-public-gallery';
import { ComboSelector } from '@/components/combo-selector';
import { PackageFichasModal } from '@/components/package-fichas-modal';
import { CampaignWaitOverlay } from '@/components/public/campaign-wait-overlay';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { CampaignDetailSkeleton } from '@/components/ui/skeleton';
import { getCampaignTheme } from '@/lib/campaign-themes';
import { getPrizeRuleBadges } from '@/lib/prize-helpers';
import { formatCRC } from '@/lib/utils';
import { getPublicCampaignBySlug } from '@/services/campaigns';
import type { CampaignCombo } from '@/types/campaign';

function CampaignDetailContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get('slug') ?? '';
  const [selectedCombo, setSelectedCombo] = useState<CampaignCombo | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: campaign, isLoading, isError } = useQuery({
    queryKey: ['public-campaign', slug],
    queryFn: () => getPublicCampaignBySlug(slug),
    enabled: Boolean(slug),
  });

  if (!slug) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-slate-600">No se especificó ninguna campaña.</p>
        <Link href="/" className="text-blue-600 font-semibold hover:underline">
          Volver al inicio
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <SiteHeader />
        <main className="flex-1">
          <CampaignDetailSkeleton />
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (isError || !campaign) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <p className="text-red-600 font-medium">No encontramos la campaña solicitada.</p>
        <Link href="/" className="text-blue-600 font-semibold hover:underline">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const theme = getCampaignTheme(campaign.themeColor);
  const safeTotalFichas = Math.max(10, Math.min(100000, Math.trunc(campaign.totalFichas)));
  const numberDigits = Math.min(5, Math.max(2, String(safeTotalFichas - 1).length));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a campañas
          </Link>
        </div>

        <section className="rounded-3xl border bg-white p-6 sm:p-8 shadow-sm">
          <div
            className={
              (campaign.galleryImages && campaign.galleryImages.length > 0) ||
              campaign.coverImageUrl
                ? 'grid gap-8 lg:grid-cols-[380px_1fr] items-start'
                : 'space-y-5'
            }
          >
            <CampaignPublicGallery
              title={campaign.title}
              coverImageUrl={campaign.coverImageUrl}
              galleryImages={campaign.galleryImages}
            />

            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {campaign.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    <Hash className="h-3.5 w-3.5 text-slate-500" />
                    Fichas de {numberDigits} dígitos
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" />
                    Vigente hasta el{' '}
                    {new Date(campaign.drawAt ?? campaign.endAt).toLocaleDateString('es-CR')}
                  </span>
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                {campaign.title}
              </h1>

              <div className="rounded-2xl bg-slate-50/80 border border-slate-100 p-4 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {campaign.description}
              </div>

              <CampaignCountdown
                endAt={campaign.endAt}
                drawAt={campaign.drawAt}
                drawReference={campaign.drawReference}
                themeColor={campaign.themeColor}
                countdownTitle={campaign.countdownTitle}
                prizes={campaign.prizes}
              />

              <CampaignProgressBar progress={campaign.progress} />
            </div>
          </div>
        </section>

        <section
          aria-label="Cómo participar"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:px-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-6">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600/15 text-xs font-extrabold text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                1
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-bold text-slate-900">Elegí tu combo</p>
                <p className="text-[11px] text-slate-500">Seleccioná tus pases digitales</p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:border-l sm:border-slate-200/70 sm:pl-6 dark:sm:border-slate-800">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-extrabold text-amber-600 dark:bg-amber-400/20 dark:text-amber-300">
                2
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-bold text-slate-900">Descubrí tus fichas</p>
                <p className="text-[11px] text-slate-500">Números asignados al instante</p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:border-l sm:border-slate-200/70 sm:pl-6 dark:sm:border-slate-800">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-extrabold text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300">
                3
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-bold text-slate-900">Pagá con SINPE Móvil</p>
                <p className="text-[11px] text-slate-500">Subí tu comprobante y listo</p>
              </div>
            </div>
          </div>
        </section>

        {(() => {
          const activePrizes = (campaign.prizes ?? []).filter((p) => !p.winnerEvaluatedAt);
          if (activePrizes.length === 0) return null;
          return (
          <section className="rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-500" />
                  Premios y Sorteos Flash ({activePrizes.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Participá en estos sorteos adicionales cumpliendo los requisitos indicados en cada
                  dinámica.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {activePrizes.map((prize) => {
                const ruleBadges = getPrizeRuleBadges(prize);
                return (
                  <div
                    key={prize.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">{prize.name}</h3>
                        <p className="text-xs text-slate-600">{prize.description}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        Activo
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {prize.drawReference ? (
                        <span className="font-semibold text-blue-700">{prize.drawReference}</span>
                      ) : null}
                      {prize.drawAt ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(prize.drawAt).toLocaleString('es-CR', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      ) : null}
                      {prize.estimatedValue ? (
                        <span className="font-semibold text-emerald-700">
                          {formatCRC(prize.estimatedValue)}
                        </span>
                      ) : null}
                      {ruleBadges.map((badge) => (
                        <span
                          key={badge.label}
                          className={`rounded-full px-2 py-0.5 font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          );
        })()}

        <section id="elegir-combo" className="space-y-4 scroll-mt-20">
          <div>
            <h2 className="text-xl font-bold text-slate-900">1. Elegí tu combo</h2>
            <p className="text-sm text-slate-500">
              Seleccioná la cantidad de pases digitales que querés adquirir y recibí tus fichas de regalo.
            </p>
          </div>

          <ComboSelector
            combos={campaign.combos}
            selectedComboId={selectedCombo?.id ?? null}
            themeColor={campaign.themeColor}
            minFlashAmount={(() => {
              const amounts = (campaign.prizes ?? [])
                .filter((p) => !p.winnerEvaluatedAt && p.minOrderAmount && p.minOrderAmount > 0)
                .map((p) => p.minOrderAmount as number);
              return amounts.length > 0 ? Math.min(...amounts) : null;
            })()}
            onSelect={(combo) => {
              setSelectedCombo(combo);
              setModalOpen(true);
            }}
          />

          {selectedCombo ? (
            <div
              className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${theme.summaryBox}`}
            >
              <div>
                <p className="font-bold text-slate-900">
                  Combo seleccionado: {selectedCombo.name} ({formatCRC(selectedCombo.price)})
                </p>
                <p className="text-sm text-slate-600">
                  Incluye {selectedCombo.passQuantity} pases y {selectedCombo.fichaQuantity} fichas de regalo (hasta {campaign.maxNumberChanges} cambios de números).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className={`inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-bold shadow-sm transition ${theme.ctaButton}`}
              >
                Descubrí tus fichas
              </button>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border bg-white p-6 space-y-2 mb-16 md:mb-0">
          <h2 className="text-base font-bold text-slate-900">Condiciones y reglamento</h2>
          <p className="text-xs text-slate-600 whitespace-pre-line">{campaign.terms}</p>
        </section>
      </main>

      {campaign.combos.length > 0 && !modalOpen ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden shadow-[0_-6px_20px_rgba(15,23,42,0.08)]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Combos desde
              </p>
              <p className="text-base font-extrabold text-slate-900">
                {formatCRC(
                  campaign.combos.reduce(
                    (min, c) => (c.price < min ? c.price : min),
                    campaign.combos[0]?.price ?? 0,
                  ),
                )}
              </p>
            </div>
            <a
              href="#elegir-combo"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition active:scale-95 ${theme.ctaButton}`}
            >
              Elegir mi combo →
            </a>
          </div>
        </div>
      ) : null}

      <PackageFichasModal
        campaignId={campaign.id}
        campaignTitle={campaign.title}
        totalFichas={safeTotalFichas}
        numberDigits={numberDigits}
        allowManualSelection={campaign.allowManualSelection !== false}
        combo={selectedCombo}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
      <SiteFooter />

      {campaign.status !== 'ACTIVE' || campaign.progress.availableFichas <= 0 ? (
        <CampaignWaitOverlay showHomeLink />
      ) : null}
    </div>
  );
}

export default function CampaignPage() {
  return (
    <Suspense fallback={<CampaignDetailSkeleton />}>
      <CampaignDetailContent />
    </Suspense>
  );
}
