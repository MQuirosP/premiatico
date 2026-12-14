'use client';

import { ArrowDown, Calendar, Clock, Trophy, Users, Zap } from 'lucide-react';
import { useState } from 'react';
import { EligibleParticipantsModal } from '@/components/admin/eligible-participants-modal';
import { PRIZE_CATEGORY } from '@/lib/domain-constants';
import { formatCRC } from '@/lib/utils';
import type { AdminCampaignPrize } from '@/services/campaigns';

interface NextDrawSpotlightProps {
  prize: AdminCampaignPrize;
  nowMs: number;
  onFocusPrize?: (prizeId: string) => void;
}

function formatCountdown(remainingSec: number): string | null {
  if (remainingSec <= 0 || remainingSec >= 86400) return null;
  const hours = String(Math.floor(remainingSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((remainingSec % 3600) / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
}

export function NextDrawSpotlight({ prize, nowMs, onFocusPrize }: NextDrawSpotlightProps) {
  const [eligibleOpen, setEligibleOpen] = useState(false);

  const isFlash = prize.prizeType === PRIZE_CATEGORY.FLASH;
  const drawAtMs = prize.drawAt ? new Date(prize.drawAt).getTime() : null;
  const isBeforeDrawAt = Boolean(drawAtMs && drawAtMs > nowMs);
  const remainingSec = isBeforeDrawAt && drawAtMs ? Math.max(0, Math.ceil((drawAtMs - nowMs) / 1000)) : 0;
  const countdown = formatCountdown(remainingSec);

  return (
    <>
      <div
        className={`rounded-2xl border border-l-4 p-4 sm:p-5 shadow-sm transition ${
          isFlash
            ? 'border-purple-200/80 border-l-purple-500 bg-gradient-to-r from-purple-50/80 via-white to-white dark:border-purple-500/30 dark:border-l-purple-400 dark:from-purple-950/35 dark:via-slate-900 dark:to-slate-900'
            : 'border-amber-200/80 border-l-amber-500 bg-gradient-to-r from-amber-50/80 via-white to-white dark:border-amber-500/30 dark:border-l-amber-400 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                  isFlash
                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-200'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200'
                }`}
              >
                {isFlash ? <Zap className="h-3 w-3" /> : <Trophy className="h-3 w-3" />}
                {isFlash ? 'Próximo Sorteo Flash' : 'Próximo Premio Principal'}
              </span>

              {isBeforeDrawAt ? (
                countdown ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold font-mono tabular-nums text-white dark:bg-slate-800 dark:text-purple-200 dark:border dark:border-purple-500/40">
                    <Clock className="h-3 w-3 text-amber-400" />
                    Faltan {countdown}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="h-3 w-3" />
                    Programado
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-950 animate-pulse" />
                  Listo para evaluar
                </span>
              )}
            </div>

            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {prize.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              {prize.drawReference ? (
                <span className="font-semibold text-blue-700 dark:text-blue-400">
                  {prize.drawReference}
                </span>
              ) : null}
              {prize.drawAt ? (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(prize.drawAt).toLocaleString('es-CR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              ) : null}
              {prize.estimatedValue ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {formatCRC(prize.estimatedValue)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEligibleOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Users className="h-3.5 w-3.5" />
              Ver elegibles
            </button>
            {onFocusPrize ? (
              <button
                type="button"
                onClick={() => onFocusPrize(prize.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold active:scale-95 transition ${
                  !isBeforeDrawAt
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm'
                    : isFlash
                      ? 'bg-purple-600 text-white hover:bg-purple-500 shadow-sm'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600'
                }`}
              >
                {!isBeforeDrawAt ? <Trophy className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                {!isBeforeDrawAt ? 'Ir a evaluar' : 'Ver detalle'}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <EligibleParticipantsModal
        open={eligibleOpen}
        prizeId={prize.id}
        prizeName={prize.name}
        initialAllowDuplicate={false}
        onClose={() => setEligibleOpen(false)}
      />
    </>
  );
}
