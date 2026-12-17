'use client';

import { useQuery } from '@tanstack/react-query';
import { Award, Calendar, Sparkles, Ticket, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { WinnersListSkeleton } from '@/components/ui/skeleton';
import { formatPublicPrizeName } from '@/lib/prize-helpers';
import { formatCRC } from '@/lib/utils';
import { listPublicWinners } from '@/services/campaigns';

const SOURCE_META = {
  CAMPAIGN: {
    label: 'Campaña principal',
    badgeClass: 'bg-amber-100 text-amber-900',
    icon: Trophy,
  },
  FLASH: {
    label: 'Sorteo Flash',
    badgeClass: 'bg-purple-100 text-purple-800',
    icon: Zap,
  },
  PRIZE: {
    label: 'Premio especial',
    badgeClass: 'bg-blue-100 text-blue-800',
    icon: Award,
  },
} as const;

export default function GanadoresPage() {
  const { data: winners, isLoading, isError } = useQuery({
    queryKey: ['public-winners'],
    queryFn: listPublicWinners,
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-10 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Ganadores recientes
          </h1>
          <p className="text-sm text-slate-600 max-w-xl">
            Resultados oficiales verificados de nuestras campañas y sorteos flash.
          </p>
        </div>

        {isLoading ? (
          <WinnersListSkeleton count={4} />
        ) : isError ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800 text-center">
            No pudimos cargar los ganadores en este momento. Intentá de nuevo en unos segundos.
          </div>
        ) : !winners || winners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
            <Sparkles className="h-9 w-9 mx-auto text-amber-500" />
            <p className="font-semibold text-slate-700">
              Aún no hay ganadores publicados recientemente.
            </p>
            <Link
              href="/#campanas"
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
            >
              Ver campañas activas
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {winners.map((winner, index) => {
              const meta = SOURCE_META[winner.sourceType];
              const Icon = meta.icon;
              const isLatest = index === 0;
              return (
                <article
                  key={winner.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isLatest ? 'border-amber-300 ring-1 ring-amber-200/60' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isLatest ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                          <Trophy className="h-3 w-3" />
                          Más reciente
                        </span>
                      ) : null}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(winner.drawAt ?? winner.evaluatedAt).toLocaleString('es-CR', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">
                      {formatPublicPrizeName(winner.prizeName)}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {winner.sourceType !== 'CAMPAIGN' ? winner.campaignTitle : 'Sorteo principal'}
                      {winner.estimatedValue && winner.estimatedValue > 0
                        ? ` · ${formatCRC(winner.estimatedValue)}`
                        : ''}
                    </p>
                    {winner.drawReference ? (
                      <p className="text-xs font-medium text-blue-700">{winner.drawReference}</p>
                    ) : null}
                  </div>

                  <div className="shrink-0 flex flex-col items-start sm:items-end gap-1.5">
                    <span className="text-xs font-medium text-slate-500">
                      Número ganador
                    </span>
                    <div
                      className="inline-flex items-stretch overflow-hidden rounded-xl bg-emerald-100/90 text-emerald-900 shadow-sm dark:bg-emerald-900/45 dark:text-emerald-200"
                      style={{
                        WebkitMaskImage:
                          'radial-gradient(circle 6px at 42px 0%, transparent 98%, black 100%), radial-gradient(circle 6px at 42px 100%, transparent 98%, black 100%)',
                        WebkitMaskComposite: 'source-in',
                        maskImage:
                          'radial-gradient(circle 6px at 42px 0%, transparent 98%, black 100%), radial-gradient(circle 6px at 42px 100%, transparent 98%, black 100%)',
                        maskComposite: 'intersect',
                      }}
                    >
                      <div className="flex w-[42px] items-center justify-center border-r border-dashed border-emerald-400/70 bg-emerald-200/70 dark:border-emerald-600/60 dark:bg-emerald-950/60">
                        <Ticket className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                      </div>
                      <div className="px-4 py-2.5 font-mono text-2xl font-extrabold tracking-widest tabular-nums">
                        {winner.winningNumber}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
