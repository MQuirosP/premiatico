import {
  ORDER_CHANNEL,
  PRIZE_AMOUNT_SCOPE,
  PRIZE_CATEGORY,
  PRIZE_DRAW_WEIGHT_MODE,
} from '@/lib/domain-constants';
import { formatCRC } from '@/lib/utils';
import type { AdminCampaignPrize } from '@/services/campaigns';
import type { CampaignCombo, CampaignPrize } from '@/types/campaign';

export function normalizeCostaRicaPhone(phone: string): string {
  const digitsOnly = phone.replace(/\D/g, '');
  if (digitsOnly.length === 8) return `506${digitsOnly}`;
  return digitsOnly;
}

export function buildPrizeWinnerMessage(prize: AdminCampaignPrize): string {
  const customerName = prize.winningOrder?.customer.fullName ?? 'Ganador/a';
  const orderRef = prize.winningOrder?.publicReference ?? '';
  const prizeDetail = prize.description?.trim() || prize.name;
  const valueText =
    typeof prize.estimatedValue === 'number' && prize.estimatedValue > 0
      ? ` (${formatCRC(prize.estimatedValue)})`
      : '';
  return `¡Felicidades ${customerName}! Tu número ${prize.winningNumber} resultó ganador del premio "${prize.name}" — ${prizeDetail}${valueText} en Premiático.${orderRef ? ` Referencia: ${orderRef}.` : ''}`;
}

export interface PrizeRuleBadge {
  label: string;
  className: string;
}

export function getPrizeRuleBadges(prize: CampaignPrize): PrizeRuleBadge[] {
  const badges: PrizeRuleBadge[] = [];

  if (prize.prizeType === PRIZE_CATEGORY.FLASH) {
    badges.push({
      label: '⚡ Sorteo Flash',
      className: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-200',
    });
  }
  if (prize.minOrderAmount && prize.minOrderAmount > 0) {
    const scopeSuffix =
      prize.amountScope === PRIZE_AMOUNT_SCOPE.CUSTOMER_TOTAL ? ' (acum.)' : '';
    badges.push({
      label: `Mín. ${formatCRC(prize.minOrderAmount)}${scopeSuffix}`,
      className: 'bg-indigo-50 text-indigo-700',
    });
  }
  if (prize.minTickets && prize.minTickets > 0) {
    badges.push({
      label: `Mín. ${prize.minTickets} fichas`,
      className: 'bg-sky-50 text-sky-700',
    });
  }
  if (prize.drawWeightMode === PRIZE_DRAW_WEIGHT_MODE.PER_CUSTOMER) {
    badges.push({
      label: '1x cliente',
      className: 'bg-teal-50 text-teal-700',
    });
  }
  if (prize.purchaseFrom || prize.purchaseUntil) {
    badges.push({
      label: 'Ventana de compra',
      className: 'bg-amber-50 text-amber-800',
    });
  }
  if (prize.orderChannel === ORDER_CHANNEL.WEB) {
    badges.push({
      label: 'Solo Web',
      className: 'bg-slate-100 text-slate-700',
    });
  } else if (prize.orderChannel === ORDER_CHANNEL.PARTNER) {
    badges.push({
      label: 'Solo Vendedores',
      className: 'bg-slate-100 text-slate-700',
    });
  }

  return badges;
}

export function hasPrizeComboRestriction(prize: CampaignPrize): boolean {
  const hasPerOrderAmount =
    Boolean(prize.minOrderAmount && prize.minOrderAmount > 0) &&
    prize.amountScope !== PRIZE_AMOUNT_SCOPE.CUSTOMER_TOTAL;
  const hasPerOrderTickets =
    Boolean(prize.minTickets && prize.minTickets > 0) &&
    prize.amountScope !== PRIZE_AMOUNT_SCOPE.CUSTOMER_TOTAL;
  return hasPerOrderAmount || hasPerOrderTickets || Boolean(prize.requiredComboId);
}

export function comboMatchesPrize(combo: CampaignCombo, prize: CampaignPrize): boolean {
  if (prize.requiredComboId && combo.id !== prize.requiredComboId) {
    return false;
  }
  if (
    prize.minOrderAmount &&
    prize.minOrderAmount > 0 &&
    prize.amountScope !== PRIZE_AMOUNT_SCOPE.CUSTOMER_TOTAL &&
    combo.price < prize.minOrderAmount
  ) {
    return false;
  }
  if (
    prize.minTickets &&
    prize.minTickets > 0 &&
    prize.amountScope !== PRIZE_AMOUNT_SCOPE.CUSTOMER_TOTAL &&
    combo.fichaQuantity < prize.minTickets
  ) {
    return false;
  }
  return true;
}

export type PublicPrizeDisplayItem =
  | {
      kind: 'single';
      key: string;
      prize: CampaignPrize;
    }
  | {
      kind: 'series';
      key: string;
      baseName: string;
      prizeType: CampaignPrize['prizeType'];
      items: CampaignPrize[];
      nextItem: CampaignPrize;
    };

const DAILY_SERIES_SUFFIX_RE = /^(.+?)\s*\(\d{1,2}\/\d{1,2}\)$/;

export function formatPublicPrizeName(name: string): string {
  const trimmed = name.trim();
  const match = DAILY_SERIES_SUFFIX_RE.exec(trimmed);
  return match ? match[1]!.trim() : trimmed;
}

export function groupPublicPrizes(prizes: CampaignPrize[]): PublicPrizeDisplayItem[] {
  const seriesBuckets = new Map<string, { baseName: string; items: CampaignPrize[] }>();

  for (const prize of prizes) {
    const match = DAILY_SERIES_SUFFIX_RE.exec(prize.name.trim());
    if (!match) continue;
    const baseName = match[1]!.trim();
    const bucketKey = `${prize.prizeType ?? 'MAIN'}::${baseName.toLowerCase()}`;
    const existing = seriesBuckets.get(bucketKey);
    if (existing) {
      existing.items.push(prize);
    } else {
      seriesBuckets.set(bucketKey, { baseName, items: [prize] });
    }
  }

  const emittedSeries = new Set<string>();
  const result: PublicPrizeDisplayItem[] = [];
  const nowMs = Date.now();

  for (const prize of prizes) {
    const match = DAILY_SERIES_SUFFIX_RE.exec(prize.name.trim());
    if (match) {
      const baseName = match[1]!.trim();
      const bucketKey = `${prize.prizeType ?? 'MAIN'}::${baseName.toLowerCase()}`;
      const bucket = seriesBuckets.get(bucketKey);
      if (bucket && bucket.items.length >= 2) {
        if (emittedSeries.has(bucketKey)) continue;
        emittedSeries.add(bucketKey);
        const sorted = [...bucket.items].sort((a, b) => {
          const aMs = a.drawAt ? new Date(a.drawAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bMs = b.drawAt ? new Date(b.drawAt).getTime() : Number.MAX_SAFE_INTEGER;
          return aMs - bMs;
        });
        const nextItem =
          sorted.find((item) => item.drawAt && new Date(item.drawAt).getTime() >= nowMs) ??
          sorted[0]!;
        result.push({
          kind: 'series',
          key: bucketKey,
          baseName,
          prizeType: prize.prizeType,
          items: sorted,
          nextItem,
        });
        continue;
      }
    }

    result.push({
      kind: 'single',
      key: prize.id,
      prize,
    });
  }

  return result;
}
