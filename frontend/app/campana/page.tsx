'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Calendar, Hash, Zap } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { CampaignCountdown } from '@/components/public/campaign-countdown';
import { CampaignProgressBar } from '@/components/shared/campaign-progress';
import { CampaignPublicGallery } from '@/components/public/campaign-public-gallery';
import { ComboSelector } from '@/components/public/combo-selector';
import { PackageFichasModal } from '@/components/public/package-fichas-modal';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { CampaignDetailSkeleton } from '@/components/ui/skeleton';
import { NavChip } from '@/components/ui/view-chip';
import { getCampaignTheme } from '@/lib/campaign-themes';
import { getPrizeRuleBadges, groupPublicPrizes } from '@/lib/prize-helpers';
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
      <div className="min-h-screen flex flex-col bg-slate-50">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
          <p className="text-slate-600">No se especificó ninguna campaña.</p>
          <NavChip href="/" label="Volver al inicio" />
        </main>
        <SiteFooter />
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
      <div className="min-h-screen flex flex-col bg-slate-50">
        <SiteHeader />
        <main className="flex-1 mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
          <p className="text-red-600 font-medium">No encontramos la campaña solicitada.</p>
          <NavChip href="/" label="Volver al catálogo" />
        </main>
        <SiteFooter />
      </div>
    );
  }

  const theme = getCampaignTheme(campaign.themeColor);
  const safeTotalFichas = Math.max(10, Math.min(100000, Math.trunc(campaign.totalFichas)));
  const numberDigits = Math.min(5, Math.max(2, String(safeTotalFichas - 1).length));
  const nowMs = Date.now();
  const hasCombos = campaign.combos.length > 0;
  const canBuy =
    campaign.status === 'ACTIVE' &&
    new Date(campaign.endAt).getTime() > nowMs &&
    campaign.progress.availableFichas > 0;
  const isSoldOut = campaign.progress.availableFichas <= 0;
  const isAwaitingDraw =
    (campaign.status === 'CLOSED' ||
      (campaign.status === 'ACTIVE' && new Date(campaign.endAt).getTime() <= nowMs)) &&
    Boolean(campaign.drawAt && new Date(campaign.drawAt).getTime() > nowMs);
  const hasStickyBar = (canBuy && hasCombos && !modalOpen) || isAwaitingDraw;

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

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className={`h-1.5 w-full ${theme.comboBanner}`} />
          <div className="p-4 sm:p-8">
          <div
            className={
              (campaign.galleryImages && campaign.galleryImages.length > 0) ||
              campaign.coverImageUrl
                ? 'grid gap-6 sm:gap-8 lg:grid-cols-[380px_1fr] items-start'
                : 'space-y-5'
            }
          >
            <CampaignPublicGallery
              title={campaign.title}
              coverImageUrl={campaign.coverImageUrl}
              galleryImages={campaign.galleryImages}
            />

            <div className="space-y-5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {campaign.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    <Hash className="h-3.5 w-3.5 text-slate-500" />
                    Fichas de {numberDigits} dígitos
                  </span>
                  {!canBuy ? (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      Ventas cerradas
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" />
                    {canBuy ? 'Vigente hasta el ' : 'Juega el '}
                    {new Date(campaign.drawAt ?? campaign.endAt).toLocaleDateString('es-CR')}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                  {campaign.title}
                </h1>
                {campaign.subtitle ? (
                  <p className="text-base sm:text-lg font-medium text-slate-500">
                    {campaign.subtitle}
                  </p>
                ) : null}
              </div>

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
                salesClosed={!canBuy}
              />

              <CampaignProgressBar progress={campaign.progress} />
            </div>
          </div>
          </div>
        </section>

        {canBuy && hasCombos ? (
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
                  <p className="text-[11px] text-slate-500">
                    {campaign.allowManualSelection !== false
                      ? 'Elegí tus números o recibilos al azar'
                      : 'Números asignados al instante'}
                  </p>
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
        ) : canBuy ? (
          <section
            aria-label="Combos próximamente"
            className="rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-4 sm:px-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:border-blue-800/60 dark:bg-blue-950/35"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                ¡Próximamente! Pases disponibles pronto
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ya podés conocer los premios y reglas de esta campaña. Muy pronto habilitaremos los combos para participar.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Ver otras campañas
            </Link>
          </section>
        ) : (
          <section
            aria-label="Estado de la campaña"
            className="rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-4 sm:px-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 dark:border-amber-800/60 dark:bg-amber-950/35"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                ¡Ya cerraron las ventas! Ahora solo queda esperar el sorteo
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                No se reciben más compras para esta campaña. Revisá tus fichas confirmadas mientras llega la hora.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/pedido"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 active:scale-95 transition"
              >
                Consultar mis fichas
              </Link>
              <Link
                href="/ganadores"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Ver ganadores
              </Link>
            </div>
          </section>
        )}

        {(() => {
          const activePrizes = (campaign.prizes ?? []).filter((p) => !p.winnerEvaluatedAt);
          if (activePrizes.length === 0) return null;
          const groupedPrizes = groupPublicPrizes(activePrizes);
          const hasFlash = activePrizes.some((p) => p.prizeType === 'FLASH');
          const hasMain = activePrizes.some((p) => p.prizeType !== 'FLASH');
          const sectionTitle =
            hasFlash && hasMain
              ? 'Premios y Sorteos Flash'
              : hasFlash
                ? 'Sorteos Flash'
                : 'Premios de la Campaña';
          return (
          <section className="rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Award className="h-5 w-5 text-amber-500" />
                  {sectionTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {hasFlash && !hasMain
                    ? 'Premios adicionales: participás según el combo que elijás.'
                    : 'Conocé los premios activos y los requisitos de participación de cada uno.'}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {groupedPrizes.map((entry) => {
                if (entry.kind === 'series') {
                  const first = entry.items[0]!;
                  const last = entry.items[entry.items.length - 1]!;
                  const isFlashSeries = entry.prizeType === 'FLASH';
                  const formatShortDate = (iso: string | null) =>
                    iso
                      ? new Date(iso).toLocaleDateString('es-CR', {
                          day: 'numeric',
                          month: 'short',
                        })
                      : '';
                  const rangeLabel =
                    first.drawAt && last.drawAt
                      ? `${formatShortDate(first.drawAt)} – ${formatShortDate(last.drawAt)}`
                      : `${entry.items.length} días`;

                  return (
                    <div
                      key={entry.key}
                      className="sm:col-span-2 rounded-xl border border-purple-200 bg-purple-50/40 p-4 space-y-2 dark:border-purple-800/70 dark:bg-purple-950/25"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {entry.baseName}
                          </h3>
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800 dark:bg-purple-950/80 dark:text-purple-200">
                            <Zap className="h-3 w-3" />
                            {isFlashSeries
                              ? `Flash Diario · ${entry.items.length} días`
                              : `Diario · ${entry.items.length} días`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {entry.nextItem.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-300">
                        {entry.nextItem.drawReference ? (
                          <span className="font-semibold text-blue-700 dark:text-blue-300">
                            {entry.nextItem.drawReference}
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {rangeLabel}
                        </span>
                      </div>
                    </div>
                  );
                }

                const prize = entry.prize;
                const ruleBadges = getPrizeRuleBadges(prize);
                return (
                  <div
                    key={prize.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                  >
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">{prize.name}</h3>
                      <p className="text-xs text-slate-600">{prize.description}</p>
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
          {canBuy && hasCombos ? (
            <>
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
                activePrizes={(campaign.prizes ?? []).filter((p) => !p.winnerEvaluatedAt)}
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
                      Incluye {selectedCombo.passQuantity} pases y {selectedCombo.fichaQuantity} fichas de regalo
                      {campaign.maxNumberChanges > 0
                        ? ` (hasta ${campaign.maxNumberChanges} cambios de números).`
                        : '.'}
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
            </>
          ) : canBuy ? (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-6 space-y-2 dark:border-blue-800/60 dark:bg-blue-950/35">
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
                ¡Próximamente!
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Pases disponibles pronto
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Estamos terminando de preparar los combos de esta campaña. Volvé pronto para elegir tus fichas.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6 space-y-3 dark:border-amber-800/60 dark:bg-amber-950/35">
              <div className="space-y-1">
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                  {isSoldOut ? '100% vendido' : 'Ventas cerradas'}
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {isSoldOut
                    ? '¡Agotado! Todas las fichas fueron asignadas'
                    : '¡Ventas cerradas! Esperando el sorteo'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {isSoldOut
                    ? 'Esta campaña alcanzó el 100% de sus fichas. Seguí la cuenta regresiva o consultá tus fichas confirmadas.'
                    : 'No se reciben más compras para esta campaña. Seguí la cuenta regresiva en vivo o consultá tus fichas confirmadas.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/pedido"
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 active:scale-95 transition"
                >
                  Consultar mis fichas
                </Link>
                <Link
                  href="/ganadores"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Ver ganadores recientes
                </Link>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border bg-white p-6 space-y-3 mb-16 md:mb-0">
          <h2 className="text-base font-bold text-slate-900">Condiciones y reglamento</h2>
          <p className="text-xs text-slate-600 whitespace-pre-line">{campaign.terms}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 text-xs font-medium text-blue-600">
            <Link href="/condiciones-de-compra" className="hover:underline">
              Condiciones de compra
            </Link>
            <Link href="/reglas-de-promociones" className="hover:underline">
              Reglas generales de promociones
            </Link>
            <Link href="/privacidad" className="hover:underline">
              Política de privacidad
            </Link>
          </div>
        </section>
      </main>

      {canBuy && campaign.combos.length > 0 && !modalOpen ? (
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
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition active:scale-95 ${theme.ctaButton}`}
            >
              Elegí tu combo →
            </a>
          </div>
        </div>
      ) : isAwaitingDraw ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden shadow-[0_-6px_20px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Ventas cerradas
              </p>
              <p className="text-xs font-semibold text-slate-700 truncate dark:text-slate-200">
                Esperando el sorteo
              </p>
            </div>
            <Link
              href="/pedido"
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition active:scale-95"
            >
              Consultar mis fichas →
            </Link>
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
      <div className={hasStickyBar ? 'pb-20 md:pb-0' : ''}>
        <SiteFooter />
      </div>
    </div>
  );
}

export default function CampaignPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col bg-slate-50">
          <SiteHeader />
          <main className="flex-1">
            <CampaignDetailSkeleton />
          </main>
          <SiteFooter />
        </div>
      }
    >
      <CampaignDetailContent />
    </Suspense>
  );
}
