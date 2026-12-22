import { NotFoundError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  getOrComputeCampaignSnapshot,
  refreshCampaignFinancialSnapshot,
} from './campaign-snapshot.service.js';
import type { CreateCampaignExpenseInput } from './finance.schema.js';

export async function getFinanceCampaignIndex() {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { not: 'CANCELLED' } },
    orderBy: [{ createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      drawAt: true,
      endAt: true,
      financialSnapshot: {
        select: {
          accountingClosed: true,
        },
      },
    },
  });

  return {
    campaigns: campaigns.map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      status: c.status,
      drawAt: c.drawAt,
      endAt: c.endAt,
      accountingClosed:
        c.financialSnapshot?.accountingClosed ??
        (c.status === 'COMPLETED' || c.status === 'CLOSED'),
    })),
  };
}

export async function getCampaignsFinancialSummary(campaignId?: string) {
  const campaigns = await prisma.campaign.findMany({
    where: {
      ...(campaignId ? { id: campaignId } : {}),
      status: { not: 'CANCELLED' },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      totalFichas: true,
      drawAt: true,
      endAt: true,
      expenses: {
        orderBy: { createdAt: 'desc' },
        include: {
          createdBy: { select: { name: true } },
        },
      },
      financialSnapshot: true,
    },
  });

  const rows = await Promise.all(
    campaigns.map(async (campaign) => {
      const snap =
        campaign.financialSnapshot ?? (await getOrComputeCampaignSnapshot(campaign.id));

      return {
        campaignId: campaign.id,
        title: campaign.title,
        slug: campaign.slug,
        status: campaign.status,
        totalFichas: campaign.totalFichas,
        confirmedFichas: snap.confirmedFichas,
        drawAt: campaign.drawAt,
        endAt: campaign.endAt,
        confirmedOrdersCount: snap.confirmedOrdersCount,
        webRevenue: snap.webRevenue,
        sellerRevenue: snap.sellerRevenue,
        partnerRevenue: snap.partnerRevenue,
        grossRevenue: snap.grossRevenue,
        sellerCommissions: snap.sellerCommissions,
        netRevenue: snap.netRevenue,
        prizeCosts: snap.prizeCosts,
        marketingCosts: snap.marketingCosts,
        operationalCosts: snap.operationalCosts,
        otherCosts: snap.otherCosts,
        totalCosts: snap.totalCosts,
        netProfit: snap.netProfit,
        marginBps: snap.marginBps,
        accountsReceivable: snap.accountsReceivable,
        accountsPayable: snap.accountsPayable,
        defaultedUnpaid: snap.defaultedUnpaid,
        heldFunds: snap.heldFunds,
        realizedCashProfit: snap.realizedCashProfit,
        pendingSellerOrdersCount: snap.pendingSellerOrdersCount,
        unsettledSellersCount: snap.unsettledSellersCount,
        accountingClosed: snap.accountingClosed,
        expenses: campaign.expenses,
      };
    }),
  );

  const totals = rows.reduce(
    (acc, r) => ({
      grossRevenue: acc.grossRevenue + r.grossRevenue,
      sellerCommissions: acc.sellerCommissions + r.sellerCommissions,
      netRevenue: acc.netRevenue + r.netRevenue,
      totalCosts: acc.totalCosts + r.totalCosts,
      netProfit: acc.netProfit + r.netProfit,
      accountsReceivable: acc.accountsReceivable + r.accountsReceivable,
      accountsPayable: acc.accountsPayable + r.accountsPayable,
      defaultedUnpaid: acc.defaultedUnpaid + r.defaultedUnpaid,
      realizedCashProfit: acc.realizedCashProfit + r.realizedCashProfit,
    }),
    {
      grossRevenue: 0,
      sellerCommissions: 0,
      netRevenue: 0,
      totalCosts: 0,
      netProfit: 0,
      accountsReceivable: 0,
      accountsPayable: 0,
      defaultedUnpaid: 0,
      realizedCashProfit: 0,
    },
  );

  return { campaigns: rows, totals };
}

export async function createCampaignExpense(params: {
  campaignId: string;
  actorId: string;
  input: CreateCampaignExpenseInput;
}) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: params.campaignId },
    select: { id: true, title: true },
  });
  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }

  const expense = await prisma.campaignExpense.create({
    data: {
      campaignId: params.campaignId,
      category: params.input.category,
      description: params.input.description,
      amount: params.input.amount,
      createdById: params.actorId,
    },
    include: {
      createdBy: { select: { name: true } },
    },
  });

  await refreshCampaignFinancialSnapshot(params.campaignId);

  await recordAuditLog({
    actorId: params.actorId,
    action: 'CAMPAIGN_EXPENSE_CREATED',
    entityType: 'CampaignExpense',
    entityId: expense.id,
    metadata: {
      campaignId: params.campaignId,
      category: params.input.category,
      amount: params.input.amount,
      description: params.input.description,
    },
  });

  return expense;
}

export async function deleteCampaignExpense(params: { expenseId: string; actorId: string }) {
  const existing = await prisma.campaignExpense.findUnique({
    where: { id: params.expenseId },
  });
  if (!existing) {
    throw new NotFoundError('Gasto de campaña no encontrado');
  }

  await prisma.campaignExpense.delete({ where: { id: existing.id } });
  await refreshCampaignFinancialSnapshot(existing.campaignId);

  await recordAuditLog({
    actorId: params.actorId,
    action: 'CAMPAIGN_EXPENSE_DELETED',
    entityType: 'CampaignExpense',
    entityId: existing.id,
    metadata: {
      campaignId: existing.campaignId,
      amount: existing.amount,
      description: existing.description,
    },
  });
}
