'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Lock,
  MessageCircle,
  Sparkles,
  Ticket,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { FacebookIcon, InstagramIcon } from '@/components/ui/brand-icons';
import { buildWhatsappUrl, openWhatsappLink } from '@/lib/support-bot-engine';
import { getPublicSupportInfo } from '@/services/support';

interface CampaignWaitOverlayProps {
  showHomeLink?: boolean;
}

export function CampaignWaitOverlay({ showHomeLink = false }: CampaignWaitOverlayProps) {
  const { data: support } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
    staleTime: 60_000,
    retry: 1,
  });

  const whatsappUrl = buildWhatsappUrl(
    support?.supportWhatsapp ?? '88887777',
    'Hola equipo de Premiático, quiero consultar sobre la próxima campaña.',
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-wait-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white/95 shadow-2xl shadow-blue-950/50 dark:bg-slate-900/95">
        {/* Top gradient bar */}
        <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-400" />

        {/* Subtle decorative glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-blue-500/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-amber-400/15 blur-2xl" />

        <div className="relative px-6 py-7 text-center space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Premiático Costa Rica
          </div>

          <div className="space-y-2">
            <h2
              id="campaign-wait-title"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              En breve la nueva campaña
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {support?.facebookUrl || support?.instagramUrl
                ? 'Seguinos en redes para enterarte primero cuando arranque la próxima campaña.'
                : 'Escribinos por WhatsApp para enterarte primero cuando arranque la próxima campaña.'}
            </p>
          </div>

          {/* Social links */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {support?.facebookUrl ? (
              <a
                href={support.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/60"
              >
                <FacebookIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Facebook
              </a>
            ) : null}

            {support?.instagramUrl ? (
              <a
                href={support.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-pink-500 dark:hover:bg-pink-950/50"
              >
                <InstagramIcon className="h-4 w-4 text-pink-600 dark:text-pink-400" />
                Instagram
              </a>
            ) : null}

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.preventDefault();
                openWhatsappLink(whatsappUrl);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2 text-xs font-bold text-emerald-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              WhatsApp
            </a>
          </div>

          {/* Primary CTA */}
          <div className="pt-1 space-y-3">
            <Link
              href="/pedido"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99]"
            >
              <Ticket className="h-4 w-4" />
              Revisar mis fichas
            </Link>

            <div className="flex items-center justify-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Link
                href="/ganadores"
                className="inline-flex items-center gap-1 transition hover:text-amber-600 dark:hover:text-amber-400"
              >
                <Trophy className="h-3.5 w-3.5" />
                Ver ganadores
              </Link>
              {showHomeLink ? (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver al inicio
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        <Link
          href="/admin"
          aria-label="Administración"
          title="Acceso administrativo"
          className="absolute bottom-3.5 right-4 p-1.5 text-slate-400/60 transition hover:text-slate-600 dark:text-slate-500/70 dark:hover:text-slate-300"
        >
          <Lock className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
