'use client';

import { Award, Check, Gift, Ticket, Zap } from 'lucide-react';
import { getCampaignTheme } from '@/lib/campaign-themes';
import { PRIZE_CATEGORY } from '@/lib/domain-constants';
import { comboMatchesPrize, hasPrizeComboRestriction } from '@/lib/prize-helpers';
import { cn, formatCRC } from '@/lib/utils';
import type { CampaignCombo, CampaignPrize } from '@/types/campaign';

interface ComboSelectorProps {
  combos: CampaignCombo[];
  selectedComboId: string | null;
  themeColor?: string | null;
  activePrizes?: CampaignPrize[];
  onSelect: (combo: CampaignCombo) => void;
}

export function ComboSelector({
  combos,
  selectedComboId,
  themeColor,
  activePrizes = [],
  onSelect,
}: ComboSelectorProps) {
  const theme = getCampaignTheme(themeColor);
  const orderedCombos = [...combos].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    if (a.price !== b.price) return a.price - b.price;
    return a.passQuantity - b.passQuantity;
  });

  const restrictedFlashPrizes = activePrizes.filter(
    (p) => p.prizeType === PRIZE_CATEGORY.FLASH && hasPrizeComboRestriction(p),
  );
  const restrictedMainPrizes = activePrizes.filter(
    (p) => p.prizeType !== PRIZE_CATEGORY.FLASH && hasPrizeComboRestriction(p),
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {orderedCombos.map((combo) => {
        const selected = combo.id === selectedComboId;
        const highlighted = Boolean(combo.badgeLabel);
        const qualifiesFlash = restrictedFlashPrizes.some((p) => comboMatchesPrize(combo, p));
        const matchingMainCount = restrictedMainPrizes.filter((p) =>
          comboMatchesPrize(combo, p),
        ).length;
        const qualifiesRestrictedMain = matchingMainCount > 0;
        const qualifiesAllRestrictedMain =
          restrictedMainPrizes.length > 0 && matchingMainCount === restrictedMainPrizes.length;
        return (
          <button
            key={combo.id}
            type="button"
            onClick={() => onSelect(combo)}
            className={cn(
              'relative flex flex-col justify-between rounded-2xl border p-5 text-left transition-all active:scale-[0.98]',
              selected
                ? theme.selectedCard
                : highlighted
                  ? theme.highlightedCard
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md',
            )}
          >
            {combo.badgeLabel ? (
              <span
                className={cn(
                  'absolute -top-3 right-4 rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider shadow',
                  theme.popularBadge,
                )}
              >
                {combo.badgeLabel}
              </span>
            ) : null}

            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full border transition',
                      selected ? theme.selectedRadio : 'border-slate-300 bg-white',
                    )}
                  >
                    {selected ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <span className="text-base font-extrabold text-slate-900">{combo.name}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 pl-7">
                  <Ticket className={cn('h-3.5 w-3.5', theme.ticketIcon)} />
                  <span>
                    {combo.passQuantity}{' '}
                    {combo.passQuantity === 1 ? 'Pase digital' : 'Pases digitales'}
                  </span>
                </div>
                {qualifiesFlash || qualifiesRestrictedMain ? (
                  <div className="pl-7 pt-0.5 flex flex-wrap gap-1.5">
                    {qualifiesFlash ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800 dark:bg-purple-950/70 dark:text-purple-200">
                        <Zap className="h-3 w-3 text-purple-600 dark:text-purple-300" />
                        Participa en Flash
                      </span>
                    ) : null}
                    {qualifiesRestrictedMain ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-200">
                        <Award className="h-3 w-3 text-amber-600 dark:text-amber-300" />
                        {qualifiesAllRestrictedMain
                          ? 'Participa en todos los premios'
                          : `Participa en ${matchingMainCount} ${
                              matchingMainCount === 1 ? 'premio especial' : 'premios especiales'
                            }`}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <span className="text-xl font-extrabold text-slate-900 shrink-0 whitespace-nowrap tabular-nums">
                {formatCRC(combo.price)}
              </span>
            </div>

            <div
              className={cn(
                'mt-4 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 shadow-sm',
                theme.comboBanner,
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/20">
                <Gift className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <p
                  className={cn(
                    'text-[10px] font-bold uppercase tracking-wider',
                    theme.comboBannerSubtext,
                  )}
                >
                  Tu compra incluye
                </p>
                <p className="text-sm font-extrabold">
                  {combo.fichaQuantity}{' '}
                  {combo.fichaQuantity === 1 ? 'ficha de regalo' : 'fichas de regalo'}
                </p>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
