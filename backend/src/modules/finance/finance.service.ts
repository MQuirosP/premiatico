import { CampaignExpenseCategory } from '@prisma/client';
import { NotFoundError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { recordAuditLog } from '../audit/audit.service.js';
import type { CreateCampaignExpenseInput } from './finance.schema.js';

export async function getCampaignsFinancialSummary() {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { not: 'CANCELLED' } },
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
      _count: {
        select: {
          participations: { where: { status: 'CONFIRMED' } },
        },
      },
    },
  });

  const campaignIds = campaigns.map((c) => c.id);
  const groupedOrders =
    campaignIds.length > 0
      ? await prisma.order.groupBy({
          by: ['campaignId', 'channel'],
          where: {
            campaignId: { in: campaignIds },
            status: 'CONFIRMED',
          },
          _sum: {
            totalAmount: true,
            commissionAmount: true,
          },
          _count: {
            _all: true,
          },
        })
      : [];

  const ordersByCampaign = new Map<string, typeof groupedOrders>();
  for (const g of groupedOrders) {
    const list = ordersByCampaign.get(g.campaignId) ?? [];
    list.push(g);
    ordersByCampaign.set(g.campaignId, list);
  }

  const rows = campaigns.map((campaign) => {
    const groups = ordersByCampaign.get(campaign.id) ?? [];
    let webRevenue = 0;
    let sellerRevenue = 0;
    let partnerRevenue = 0;
    let sellerCommissions = 0;
    let confirmedOrdersCount = 0;

    for (const g of groups) {
      const amount = g._sum.totalAmount ?? 0;
      const commission = g._sum.commissionAmount ?? 0;
      if (g.channel === 'WEB') webRevenue += amount;
      else if (g.channel === 'SELLER') sellerRevenue += amount;
      else if (g.channel === 'PARTNER') partnerRevenue += amount;
      sellerCommissions += commission;
      confirmedOrdersCount += g._count._all;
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

    return {
      campaignId: campaign.id,
      title: campaign.title,
      slug: campaign.slug,
      status: campaign.status,
      totalFichas: campaign.totalFichas,
      confirmedFichas: campaign._count.participations,
      drawAt: campaign.drawAt,
      endAt: campaign.endAt,
      confirmedOrdersCount,
      webRevenue,
      sellerRevenue,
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
      expenses: campaign.expenses,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      grossRevenue: acc.grossRevenue + r.grossRevenue,
      sellerCommissions: acc.sellerCommissions + r.sellerCommissions,
      netRevenue: acc.netRevenue + r.netRevenue,
      totalCosts: acc.totalCosts + r.totalCosts,
      netProfit: acc.netProfit + r.netProfit,
    }),
    {
      grossRevenue: 0,
      sellerCommissions: 0,
      netRevenue: 0,
      totalCosts: 0,
      netProfit: 0,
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
