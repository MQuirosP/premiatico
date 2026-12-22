import { AdminRole, type SellerMovementType, type SellerSettlementStatus } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  getOrComputeCampaignSnapshot,
  refreshCampaignFinancialSnapshot,
} from '../finance/campaign-snapshot.service.js';
import type { SettleSellerCampaignInput } from './sellers.schema.js';
import { appendSellerMovement } from './sellers.service.js';

const OPERATIONAL_MOVEMENT_TYPES: SellerMovementType[] = [
  'CASH_SALE',
  'SINPE_COMMISSION',
  'ORDER_REVERSAL',
  'COLLECTION',
  'PAYOUT',
  'ADJUSTMENT',
];

export type CampaignSellerSettlementRowStatus =
  | 'PENDING'
  | 'BALANCED'
  | 'SETTLED'
  | 'REOPENED'
  | 'DEFAULTED'
  | 'RECOVERED'
  | 'NO_ACTIVITY';

async function computeSellerCampaignMetrics(sellerId: string, campaignId: string) {
  const [orders, movements, pendingOrdersCount] = await Promise.all([
    prisma.order.findMany({
      where: {
        campaignId,
        sellerId,
        channel: 'SELLER',
        status: 'CONFIRMED',
      },
      select: {
        id: true,
        totalAmount: true,
        commissionAmount: true,
        netPlatformAmount: true,
        payments: {
          where: { status: 'APPROVED' },
          select: { method: true },
          take: 1,
        },
      },
    }),
    prisma.sellerAccountMovement.findMany({
      where: {
        sellerId,
        campaignId,
        type: { in: OPERATIONAL_MOVEMENT_TYPES },
      },
      select: {
        type: true,
        amount: true,
      },
    }),
    prisma.order.count({
      where: {
        campaignId,
        sellerId,
        channel: 'SELLER',
        status: { in: ['PENDING_PAYMENT', 'UNDER_REVIEW'] },
      },
    }),
  ]);

  let grossSales = 0;
  let cashSales = 0;
  let sinpeSales = 0;
  let commissionEarned = 0;
  let netCashToCollect = 0;

  for (const order of orders) {
    grossSales += order.totalAmount;
    commissionEarned += order.commissionAmount;
    const isCash = order.payments[0]?.method === 'CASH';
    if (isCash) {
      cashSales += order.totalAmount;
      netCashToCollect += order.netPlatformAmount;
    } else {
      sinpeSales += order.totalAmount;
    }
  }

  let priorCollections = 0;
  let priorPayouts = 0;
  let netCampaignBalance = 0;

  for (const mov of movements) {
    netCampaignBalance += mov.amount;
    if (mov.type === 'COLLECTION') {
      priorCollections += Math.abs(mov.amount);
    } else if (mov.type === 'PAYOUT') {
      priorPayouts += Math.abs(mov.amount);
    }
  }

  return {
    confirmedOrdersCount: orders.length,
    pendingOrdersCount,
    grossSales,
    cashSales,
    sinpeSales,
    commissionEarned,
    netCashToCollect,
    priorCollections,
    priorPayouts,
    netCampaignBalance,
  };
}

export async function getCampaignSettlementSummary(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      endAt: true,
      drawAt: true,
    },
  });

  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }

  const [sellers, orders, movements, settlements] = await Promise.all([
    prisma.adminUser.findMany({
      where: { role: AdminRole.SELLER },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        cashFundAmount: true,
      },
    }),
    prisma.order.findMany({
      where: { campaignId, channel: 'SELLER', sellerId: { not: null } },
      select: {
        sellerId: true,
        status: true,
        totalAmount: true,
        commissionAmount: true,
        netPlatformAmount: true,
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
        type: { in: [...OPERATIONAL_MOVEMENT_TYPES, 'FUND_RETURN'] },
      },
      select: {
        sellerId: true,
        type: true,
        amount: true,
      },
    }),
    prisma.sellerCampaignSettlement.findMany({
      where: { campaignId },
      orderBy: [{ settledAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        settledBy: { select: { id: true, name: true } },
        reversedBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  const rows = sellers
    .map((seller) => {
      const sellerOrders = orders.filter((o) => o.sellerId === seller.id);
      const confirmedOrders = sellerOrders.filter((o) => o.status === 'CONFIRMED');
      const pendingOrdersCount = sellerOrders.filter(
        (o) => o.status === 'PENDING_PAYMENT' || o.status === 'UNDER_REVIEW',
      ).length;

      let grossSales = 0;
      let cashSales = 0;
      let sinpeSales = 0;
      let commissionEarned = 0;
      let netCashToCollect = 0;

      for (const order of confirmedOrders) {
        grossSales += order.totalAmount;
        commissionEarned += order.commissionAmount;
        if (order.payments[0]?.method === 'CASH') {
          cashSales += order.totalAmount;
          netCashToCollect += order.netPlatformAmount;
        } else {
          sinpeSales += order.totalAmount;
        }
      }

      const sellerMovs = movements.filter((m) => m.sellerId === seller.id);
      let priorCollections = 0;
      let priorPayouts = 0;
      let netCampaignBalance = 0;

      for (const mov of sellerMovs) {
        if (mov.type !== 'FUND_RETURN') {
          netCampaignBalance += mov.amount;
        }
        if (mov.type === 'COLLECTION') priorCollections += Math.abs(mov.amount);
        if (mov.type === 'PAYOUT') priorPayouts += Math.abs(mov.amount);
      }

      const sellerSettlements = settlements.filter((s) => s.sellerId === seller.id);
      const activeSettlement =
        sellerSettlements.find((s) => s.status !== 'REVERSED') ?? null;

      let rowStatus: CampaignSellerSettlementRowStatus;
      if (activeSettlement?.status === 'DEFAULTED') {
        rowStatus = netCampaignBalance === 0 ? 'RECOVERED' : 'DEFAULTED';
      } else if (activeSettlement?.status === 'SETTLED') {
        rowStatus = netCampaignBalance !== 0 ? 'REOPENED' : 'SETTLED';
      } else if (netCampaignBalance !== 0) {
        rowStatus = 'PENDING';
      } else if (grossSales > 0 || sellerMovs.length > 0) {
        rowStatus = 'BALANCED';
      } else {
        rowStatus = 'NO_ACTIVITY';
      }

      return {
        seller,
        confirmedOrdersCount: confirmedOrders.length,
        pendingOrdersCount,
        grossSales,
        cashSales,
        sinpeSales,
        commissionEarned,
        netCashToCollect,
        priorCollections,
        priorPayouts,
        netCampaignBalance,
        rowStatus,
        activeSettlement,
        lastReversedSettlement:
          sellerSettlements.find((s) => s.status === 'REVERSED') ?? null,
      };
    })
    .filter(
      (r) =>
        r.rowStatus !== 'NO_ACTIVITY' ||
        r.pendingOrdersCount > 0,
    );

  const totals = rows.reduce(
    (acc, r) => ({
      grossSales: acc.grossSales + r.grossSales,
      commissionEarned: acc.commissionEarned + r.commissionEarned,
      pendingCollect: acc.pendingCollect + (r.netCampaignBalance > 0 ? r.netCampaignBalance : 0),
      pendingPayout:
        acc.pendingPayout + (r.netCampaignBalance < 0 ? Math.abs(r.netCampaignBalance) : 0),
      settledCount: acc.settledCount + (r.rowStatus === 'SETTLED' ? 1 : 0),
      defaultedCount: acc.defaultedCount + (r.rowStatus === 'DEFAULTED' ? 1 : 0),
      pendingCount:
        acc.pendingCount +
        (r.rowStatus === 'PENDING' || r.rowStatus === 'REOPENED' || r.rowStatus === 'RECOVERED'
          ? 1
          : 0),
    }),
    {
      grossSales: 0,
      commissionEarned: 0,
      pendingCollect: 0,
      pendingPayout: 0,
      settledCount: 0,
      defaultedCount: 0,
      pendingCount: 0,
    },
  );

  return { campaign, rows, totals };
}

export async function getSettlementsOverview() {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { not: 'CANCELLED' } },
    orderBy: [{ createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      endAt: true,
      drawAt: true,
      financialSnapshot: true,
      sellerSettlements: {
        where: { status: { in: ['SETTLED', 'DEFAULTED'] } },
        orderBy: [{ settledAt: 'desc' }],
        take: 1,
        select: { settledAt: true },
      },
    },
  });

  const campaignSummaries = (
    await Promise.all(
      campaigns.map(async (campaign) => {
        const snap =
          campaign.financialSnapshot ?? (await getOrComputeCampaignSnapshot(campaign.id));

        const hasAnyActivity =
          snap.unsettledSellersCount > 0 ||
          snap.settledSellersCount > 0 ||
          snap.defaultedSellersCount > 0 ||
          snap.pendingSellerOrdersCount > 0;

        if (!hasAnyActivity) return null;

        const accountingStatus: 'OPEN' | 'SETTLED' = snap.accountingClosed ? 'SETTLED' : 'OPEN';

        return {
          campaign: {
            id: campaign.id,
            title: campaign.title,
            slug: campaign.slug,
            status: campaign.status,
            endAt: campaign.endAt,
            drawAt: campaign.drawAt,
          },
          accountingStatus,
          pendingSellersCount: snap.unsettledSellersCount,
          settledSellersCount: snap.settledSellersCount,
          defaultedSellersCount: snap.defaultedSellersCount,
          pendingOrdersCount: snap.pendingSellerOrdersCount,
          grossSales: snap.sellerRevenue,
          commissionEarned: snap.sellerCommissions,
          collectedTotal: snap.collectedTotal,
          paidOutTotal: snap.paidOutTotal,
          pendingCollect: snap.accountsReceivable,
          pendingPayout: snap.accountsPayable,
          defaultedUnpaidTotal: snap.defaultedUnpaid,
          lastSettledAt: campaign.sellerSettlements[0]?.settledAt ?? null,
        };
      }),
    )
  ).filter((item): item is NonNullable<typeof item> => item !== null);

  const pendingCampaigns = campaignSummaries.filter((c) => c.accountingStatus === 'OPEN');
  const settledCampaigns = campaignSummaries.filter((c) => c.accountingStatus === 'SETTLED');

  const totals = campaignSummaries.reduce(
    (acc, c) => ({
      pendingCampaignsCount: acc.pendingCampaignsCount + (c.accountingStatus === 'OPEN' ? 1 : 0),
      settledCampaignsCount: acc.settledCampaignsCount + (c.accountingStatus === 'SETTLED' ? 1 : 0),
      pendingCollect: acc.pendingCollect + c.pendingCollect,
      pendingPayout: acc.pendingPayout + c.pendingPayout,
      defaultedUnpaidTotal: acc.defaultedUnpaidTotal + c.defaultedUnpaidTotal,
      collectedTotal: acc.collectedTotal + c.collectedTotal,
      paidOutTotal: acc.paidOutTotal + c.paidOutTotal,
    }),
    {
      pendingCampaignsCount: 0,
      settledCampaignsCount: 0,
      pendingCollect: 0,
      pendingPayout: 0,
      defaultedUnpaidTotal: 0,
      collectedTotal: 0,
      paidOutTotal: 0,
    },
  );

  return { pendingCampaigns, settledCampaigns, totals };
}

export async function settleSellerCampaign(
  input: SettleSellerCampaignInput,
  actorId: string,
) {
  const [campaign, seller] = await Promise.all([
    prisma.campaign.findUnique({
      where: { id: input.campaignId },
      select: { id: true, title: true },
    }),
    prisma.adminUser.findUnique({
      where: { id: input.sellerId },
      select: { id: true, name: true, role: true, isActive: true, cashFundAmount: true },
    }),
  ]);

  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }
  if (!seller || seller.role !== AdminRole.SELLER) {
    throw new NotFoundError('Vendedor no encontrado');
  }

  if (input.mode === 'DEFAULT_BLOCK' && (!input.notes || input.notes.trim().length < 5)) {
    throw new ValidationError(
      'Indicá el motivo del bloqueo por impago o faltante (mínimo 5 caracteres)',
    );
  }

  const metrics = await computeSellerCampaignMetrics(seller.id, campaign.id);

  if (input.mode === 'SETTLE' && metrics.pendingOrdersCount > 0) {
    throw new ConflictError(
      `El vendedor tiene ${metrics.pendingOrdersCount} pedido(s) pendiente(s) o en revisión SINPE en esta campaña. Aprobalos o anularlos antes de liquidar.`,
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AdminUser" WHERE id = ${seller.id} FOR UPDATE`;

    const existingActive = await tx.sellerCampaignSettlement.findFirst({
      where: {
        campaignId: campaign.id,
        sellerId: seller.id,
        status: { in: ['SETTLED', 'DEFAULTED'] },
      },
      orderBy: { settledAt: 'desc' },
    });

    if (
      input.mode === 'SETTLE' &&
      existingActive?.status === 'SETTLED' &&
      metrics.netCampaignBalance === 0
    ) {
      throw new ConflictError('Esta campaña ya fue liquidada para este vendedor');
    }

    if (input.mode === 'DEFAULT_BLOCK' && existingActive?.status === 'DEFAULTED') {
      throw new ConflictError('Este vendedor ya está marcado como impago/bloqueado en esta campaña');
    }

    if (existingActive && (existingActive.status === 'DEFAULTED' || metrics.netCampaignBalance !== 0)) {
      await tx.sellerCampaignSettlement.update({
        where: { id: existingActive.id },
        data: {
          status: 'REVERSED',
          reversedById: actorId,
          reversedAt: new Date(),
          reversalReason:
            existingActive.status === 'DEFAULTED'
              ? 'Cerrado por recuperación / liquidación posterior'
              : 'Reemplazado por liquidación de saldo posterior',
        },
      });
    }

    let movementId: string | null = null;
    let fundReturnMovementId: string | null = null;
    let settledAmount = 0;
    let fundReturnedAmount = 0;
    let unpaidAmount = 0;
    let heldFundAmount = 0;

    if (input.mode === 'SETTLE') {
      if (metrics.netCampaignBalance !== 0) {
        const isCollection = metrics.netCampaignBalance > 0;
        const mov = await appendSellerMovement(tx, {
          sellerId: seller.id,
          campaignId: campaign.id,
          type: isCollection ? 'COLLECTION' : 'PAYOUT',
          amount: -metrics.netCampaignBalance,
          notes:
            input.notes?.trim() ||
            `Liquidación definitiva de campaña "${campaign.title}"`,
          createdById: actorId,
        });
        movementId = mov.id;
        settledAmount = Math.abs(metrics.netCampaignBalance);
      }

      if (input.includeFundReturn && seller.cashFundAmount > 0) {
        const fundMov = await appendSellerMovement(tx, {
          sellerId: seller.id,
          campaignId: campaign.id,
          type: 'FUND_RETURN',
          amount: -seller.cashFundAmount,
          notes: `Devolución de fondo de caja al liquidar "${campaign.title}"`,
          createdById: actorId,
        });
        fundReturnMovementId = fundMov.id;
        fundReturnedAmount = seller.cashFundAmount;
      }
    } else {
      unpaidAmount = metrics.netCampaignBalance;
      heldFundAmount = seller.cashFundAmount;

      if (seller.isActive) {
        await tx.adminUser.update({
          where: { id: seller.id },
          data: { isActive: false },
        });
      }
    }

    const status: SellerSettlementStatus =
      input.mode === 'DEFAULT_BLOCK' ? 'DEFAULTED' : 'SETTLED';

    const settlement = await tx.sellerCampaignSettlement.create({
      data: {
        campaignId: campaign.id,
        sellerId: seller.id,
        status,
        grossSales: metrics.grossSales,
        cashSales: metrics.cashSales,
        sinpeSales: metrics.sinpeSales,
        commissionEarned: metrics.commissionEarned,
        netCashToCollect: metrics.netCashToCollect,
        priorCollections: metrics.priorCollections,
        priorPayouts: metrics.priorPayouts,
        settledAmount,
        unpaidAmount,
        heldFundAmount,
        fundReturnedAmount,
        movementId,
        fundReturnMovementId,
        notes: input.notes?.trim() || null,
        settledById: actorId,
      },
    });

    await recordAuditLog(
      {
        actorId,
        action:
          status === 'DEFAULTED'
            ? 'SELLER_CAMPAIGN_DEFAULTED'
            : 'SELLER_CAMPAIGN_SETTLED',
        entityType: 'SellerCampaignSettlement',
        entityId: settlement.id,
        metadata: {
          campaignId: campaign.id,
          campaignTitle: campaign.title,
          sellerId: seller.id,
          sellerName: seller.name,
          status,
          settledAmount,
          unpaidAmount,
          heldFundAmount,
          fundReturnedAmount,
          notes: settlement.notes,
        },
      },
      tx,
    );

    return settlement;
  }).then(async (settlement) => {
    await refreshCampaignFinancialSnapshot(campaign.id);
    return settlement;
  });
}

export async function reverseSellerCampaignSettlement(params: {
  settlementId: string;
  actorId: string;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const settlement = await tx.sellerCampaignSettlement.findUnique({
      where: { id: params.settlementId },
      include: {
        campaign: { select: { title: true } },
        seller: { select: { id: true, name: true } },
        movement: { include: { reversalMovement: { select: { id: true } } } },
        fundReturnMovement: { include: { reversalMovement: { select: { id: true } } } },
      },
    });

    if (!settlement) {
      throw new NotFoundError('Liquidación no encontrada');
    }
    if (settlement.status === 'REVERSED') {
      throw new ConflictError('Esta liquidación ya fue reversada');
    }

    await tx.$queryRaw`SELECT id FROM "AdminUser" WHERE id = ${settlement.sellerId} FOR UPDATE`;

    const reasonText = params.reason?.trim() ? `: ${params.reason.trim()}` : '';

    if (settlement.movement && !settlement.movement.reversalMovement) {
      await appendSellerMovement(tx, {
        sellerId: settlement.sellerId,
        campaignId: settlement.campaignId,
        type: 'ADJUSTMENT',
        amount: -settlement.movement.amount,
        reversedMovementId: settlement.movement.id,
        notes: `Reverso liquidación "${settlement.campaign.title}"${reasonText}`,
        createdById: params.actorId,
      });
    }

    if (settlement.fundReturnMovement && !settlement.fundReturnMovement.reversalMovement) {
      await appendSellerMovement(tx, {
        sellerId: settlement.sellerId,
        campaignId: settlement.campaignId,
        type: 'ADJUSTMENT',
        amount: -settlement.fundReturnMovement.amount,
        reversedMovementId: settlement.fundReturnMovement.id,
        notes: `Restitución fondo de caja por reverso de liquidación "${settlement.campaign.title}"${reasonText}`,
        createdById: params.actorId,
      });
      await tx.adminUser.update({
        where: { id: settlement.sellerId },
        data: { cashFundAmount: { increment: Math.abs(settlement.fundReturnMovement.amount) } },
      });
    }

    const updated = await tx.sellerCampaignSettlement.update({
      where: { id: settlement.id },
      data: {
        status: 'REVERSED',
        reversedById: params.actorId,
        reversedAt: new Date(),
        reversalReason: params.reason?.trim() || null,
      },
    });

    await recordAuditLog(
      {
        actorId: params.actorId,
        action: 'SELLER_CAMPAIGN_SETTLEMENT_REVERSED',
        entityType: 'SellerCampaignSettlement',
        entityId: settlement.id,
        metadata: {
          campaignId: settlement.campaignId,
          sellerId: settlement.sellerId,
          sellerName: settlement.seller.name,
          reason: updated.reversalReason,
        },
      },
      tx,
    );

    return updated;
  }).then(async (updated) => {
    await refreshCampaignFinancialSnapshot(updated.campaignId);
    return updated;
  });
}

export async function listSellerOwnSettlements(sellerId: string) {
  return prisma.sellerCampaignSettlement.findMany({
    where: { sellerId },
    orderBy: [{ settledAt: 'desc' }, { createdAt: 'desc' }],
    take: 30,
    include: {
      campaign: { select: { id: true, title: true, slug: true, status: true } },
    },
  });
}
