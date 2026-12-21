'use client';

import { useQuery } from '@tanstack/react-query';
import { Lock, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { FacebookIcon, InstagramIcon, WhatsappIcon } from '@/components/ui/brand-icons';
import { buildWhatsappUrl, openWhatsappLink } from '@/lib/support-bot-engine';
import { getPublicSupportInfo } from '@/services/support';

export function SiteFooter() {
  const { data: support } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
    staleTime: 60_000,
    retry: 1,
  });

  const brandName = support?.companyBrandName?.trim() || 'Premiático';
  const whatsappUrl = buildWhatsappUrl(
    support?.supportWhatsapp ?? '',
    'Hola Premiático, tengo una consulta.',
  );
  const hasWhatsapp = Boolean(support?.supportWhatsapp?.replace(/\D/g, ''));

  return (
    <footer className="border-t border-slate-200 bg-white text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10 space-y-7">
        {/* Banda superior: Marca + Redes a la izquierda | Navegación a la derecha */}
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3.5 max-w-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-extrabold text-lg text-blue-600 dark:text-blue-400"
            >
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>{brandName}</span>
            </Link>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Pases digitales verificados y sorteos transparentes con pago seguro por SINPE Móvil.
            </p>

            {support?.facebookUrl || support?.instagramUrl || hasWhatsapp ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {support?.facebookUrl ? (
                  <a
                    href={support.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Facebook de ${brandName}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-blue-400 hover:bg-blue-50/70 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-blue-500/60 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                  >
                    <FacebookIcon className="h-4 w-4 text-[#1877F2] dark:text-blue-400 shrink-0" />
                    <span>Facebook</span>
                  </a>
                ) : null}

                {support?.instagramUrl ? (
                  <a
                    href={support.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram de ${brandName}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50/70 hover:text-pink-700 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-pink-500/60 dark:hover:bg-pink-950/40 dark:hover:text-pink-300"
                  >
                    <InstagramIcon className="h-4 w-4 text-[#E4405F] dark:text-pink-400 shrink-0" />
                    <span>Instagram</span>
                  </a>
                ) : null}

                {hasWhatsapp ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.preventDefault();
                      openWhatsappLink(whatsappUrl);
                    }}
                    aria-label={`WhatsApp de ${brandName}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-50/70 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-emerald-500/60 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                  >
                    <WhatsappIcon className="h-4 w-4 text-[#16a34a] dark:text-emerald-400 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Columnas de navegación */}
          <div className="grid grid-cols-2 gap-8 sm:gap-12">
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Plataforma
              </p>
              <nav aria-label="Plataforma" className="flex flex-col gap-2 font-medium">
                <Link
                  href="/"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Campañas activas
                </Link>
                <Link
                  href="/ganadores"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Ganadores
                </Link>
                <Link
                  href="/pedido"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Consultar pedido
                </Link>
              </nav>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Legal
              </p>
              <nav aria-label="Información legal" className="flex flex-col gap-2 font-medium">
                <Link
                  href="/condiciones-de-compra"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Condiciones de compra
                </Link>
                <Link
                  href="/reglas-de-promociones"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Reglas generales
                </Link>
                <Link
                  href="/privacidad"
                  className="text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition"
                >
                  Política de privacidad
                </Link>
              </nav>
            </div>
          </div>
        </div>

        {/* Banda inferior: Copyright + acceso discreto admin */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-200/80 pt-5 dark:border-slate-800/80">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            © {new Date().getFullYear()} {brandName} · Costa Rica
          </p>
          <Link
            href="/admin"
            aria-label="Administración"
            title="Administración"
            className="p-1 text-slate-300 hover:text-slate-500 dark:text-slate-700 dark:hover:text-slate-400 transition"
          >
            <Lock className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
