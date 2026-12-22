import { CampaignExpenseCategory, type SellerMovementType } from '@prisma/client';
import { NotFoundError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';

const OPERATIONAL_MOVEMENT_TYPES: SellerMovementType[] = [
  'CASH_SALE',
  'SINPE_COMMISSION',
  'ORDER_REVERSAL',
  'COLLECTION',
  'PAYOUT',
  'ADJUSTMENT',
];

export async function computeAndSaveCampaignSnapshot(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      status: true,
      expenses: { select: { category: true, amount: true } },
      _count: {
        select: {
          participations: { where: { status: 'CONFIRMED' } },
        },
      },
    },
  });

  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }

  const [groupedOrders, sellerOrders, sellerMovements, activeSettlements] = await Promise.all([
    prisma.order.groupBy({
      by: ['channel'],
      where: { campaignId, status: 'CONFIRMED' },
      _sum: { totalAmount: true, commissionAmount: true },
      _count: { _all: true },
    }),
    prisma.order.findMany({
      where: {
        campaignId,
        channel: 'SELLER',
        sellerId: { not: null },
        status: { in: ['CONFIRMED', 'PENDING_PAYMENT', 'UNDER_REVIEW'] },
      },
      select: {
        sellerId: true,
        status: true,
        totalAmount: true,
        payments: {
          where: { status: 'APPROVED' },
          select: { method: true },
          take: 1,
        },
      },
    }),
    prisma.sellerAccountMovement.findMany({
      where: {
        campaignId,
        type: { in: OPERATIONAL_MOVEMENT_TYPES },
      },
      select: {
        sellerId: true,
        type: true,
        amount: true,
      },
    }),
    prisma.sellerCampaignSettlement.findMany({
      where: { campaignId, status: { in: ['SETTLED', 'DEFAULTED'] } },
      orderBy: [{ settledAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        sellerId: true,
        status: true,
        unpaidAmount: true,
        heldFundAmount: true,
      },
    }),
  ]);

  let webRevenue = 0;
  let sellerRevenue = 0;
  let partnerRevenue = 0;
  let sellerCommissions = 0;
  let confirmedOrdersCount = 0;

  for (const g of groupedOrders) {
    const amount = g._sum.totalAmount ?? 0;
    const commission = g._sum.commissionAmount ?? 0;
    if (g.channel === 'WEB') webRevenue += amount;
    else if (g.channel === 'SELLER') sellerRevenue += amount;
    else if (g.channel === 'PARTNER') partnerRevenue += amount;
    sellerCommissions += commission;
    confirmedOrdersCount += g._count._all;
  }

  let sellerCashRevenue = 0;
  let sellerSinpeRevenue = 0;
  let pendingSellerOrdersCount = 0;
  const confirmedBySeller = new Map<string, number>();

  for (const o of sellerOrders) {
    if (!o.sellerId) continue;
    if (o.status === 'CONFIRMED') {
      confirmedBySeller.set(o.sellerId, (confirmedBySeller.get(o.sellerId) ?? 0) + 1);
      if (o.payments[0]?.method === 'CASH') sellerCashRevenue += o.totalAmount;
      else sellerSinpeRevenue += o.totalAmount;
    } else {
      pendingSellerOrdersCount += 1;
    }
  }

  const grossRevenue = webRevenue + sellerRevenue + partnerRevenue;
  const netRevenue = grossRevenue - sellerCommissions;

  let prizeCosts = 0;
  let marketingCosts = 0;
  let operationalCosts = 0;
  let otherCosts = 0;
  for (const exp of campaign.expenses) {
    if (exp.category === CampaignExpenseCategory.PRIZE) prizeCosts += exp.amount;
    else if (exp.category === CampaignExpenseCategory.MARKETING) marketingCosts += exp.amount;
    else if (exp.category === CampaignExpenseCategory.OPERATIONAL) operationalCosts += exp.amount;
    else otherCosts += exp.amount;
  }
  const totalCosts = prizeCosts + marketingCosts + operationalCosts + otherCosts;
  const netProfit = netRevenue - totalCosts;
  const marginBps = netRevenue > 0 ? Math.round((netProfit * 10000) / netRevenue) : 0;

  const sellerBalances = new Map<string, { balance: number; count: number }>();
  let collectedTotal = 0;
  let paidOutTotal = 0;
  for (const m of sellerMovements) {
    const entry = sellerBalances.get(m.sellerId) ?? { balance: 0, count: 0 };
    entry.balance += m.amount;
    entry.count += 1;
    sellerBalances.set(m.sellerId, entry);
    if (m.type === 'COLLECTION') collectedTotal += Math.abs(m.amount);
    if (m.type === 'PAYOUT') paidOutTotal += Math.abs(m.amount);
  }

  const activeSettlementBySeller = new Map<string, (typeof activeSettlements)[number]>();
  for (const s of activeSettlements) {
    if (!activeSettlementBySeller.has(s.sellerId)) {
      activeSettlementBySeller.set(s.sellerId, s);
    }
  }

  const involvedSellerIds = new Set<string>([
    ...confirmedBySeller.keys(),
    ...sellerBalances.keys(),
    ...activeSettlementBySeller.keys(),
  ]);

  let accountsReceivable = 0;
  let accountsPayable = 0;
  let defaultedUnpaid = 0;
  let heldFunds = 0;
  let unsettledSellersCount = 0;
  let settledSellersCount = 0;
  let defaultedSellersCount = 0;

  for (const sellerId of involvedSellerIds) {
    const balance = sellerBalances.get(sellerId)?.balance ?? 0;
    const settlement = activeSettlementBySeller.get(sellerId);
    if (settlement?.status === 'DEFAULTED') {
      if (balance === 0) {
        unsettledSellersCount += 1; // RECOVERED -> ready to settle/close
      } else {
        defaultedSellersCount += 1;
        defaultedUnpaid += settlement.unpaidAmount;
        heldFunds += settlement.heldFundAmount;
      }
    } else if (settlement?.status === 'SETTLED') {
      if (balance !== 0) {
        unsettledSellersCount += 1; // REOPENED
        if (balance > 0) accountsReceivable += balance;
        else accountsPayable += Math.abs(balance);
      } else {
        settledSellersCount += 1;
      }
    } else {
      unsettledSellersCount += 1;
      if (balance > 0) accountsReceivable += balance;
      else if (balance < 0) accountsPayable += Math.abs(balance);
    }
  }

  const realizedCashProfit =
    netProfit - accountsReceivable + accountsPayable - defaultedUnpaid;
  const hasSellerActivity = involvedSellerIds.size > 0 || pendingSellerOrdersCount > 0;
  const accountingClosed = hasSellerActivity
    ? pendingSellerOrdersCount === 0 &&
      unsettledSellersCount === 0 &&
      settledSellersCount + defaultedSellersCount > 0
    : campaign.status === 'COMPLETED' || campaign.status === 'CLOSED';

  const payload = {
    confirmedOrdersCount,
    confirmedFichas: campaign._count.participations,
    webRevenue,
    sellerRevenue,
    sellerCashRevenue,
    sellerSinpeRevenue,
    partnerRevenue,
    grossRevenue,
    sellerCommissions,
    netRevenue,
    prizeCosts,
    marketingCosts,
    operationalCosts,
    otherCosts,
    totalCosts,
    netProfit,
    marginBps,
    accountsReceivable,
    accountsPayable,
    defaultedUnpaid,
    heldFunds,
    realizedCashProfit,
    collectedTotal,
    paidOutTotal,
    pendingSellerOrdersCount,
    unsettledSellersCount,
    settledSellersCount,
    defaultedSellersCount,
    accountingClosed,
    lastComputedAt: new Date(),
  };

  return prisma.campaignFinancialSnapshot.upsert({
    where: { campaignId },
    create: { campaignId, ...payload },
    update: payload,
  });
}

export async function getOrComputeCampaignSnapshot(campaignId: string) {
  const existing = await prisma.campaignFinancialSnapshot.findUnique({
    where: { campaignId },
  });
  if (existing) return existing;
  return computeAndSaveCampaignSnapshot(campaignId);
}

export async function refreshCampaignFinancialSnapshot(
  campaignId: string | null | undefined,
): Promise<void> {
  if (!campaignId) return;
  await computeAndSaveCampaignSnapshot(campaignId).catch(() => undefined);
}
