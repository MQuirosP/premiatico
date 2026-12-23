import { Prisma } from '@prisma/client';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  CampaignStatus,
  EXCLUDED_DASHBOARD_ORDER_STATUSES,
  OrderStatus,
  ParticipationStatus,
  PaymentStatus,
} from '../../core/domain-constants.js';
import { NotFoundError } from '../../core/errors.js';
import { parseCursorPagination, sliceCursorPage } from '../../core/pagination.js';
import { prisma } from '../../core/prisma.js';
import { requireAdminAuth } from '../../middlewares/authAdmin.js';
import {
  crPhoneSchema,
  optionalEmailSchema,
  sanitizedString,
} from '../../core/input-sanitizers.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { cancelOrderTransactional } from '../orders/order-cancel.service.js';

const cancelAdminOrderSchema = z.object({
  reason: z.string().trim().max(250).optional(),
});

const customerIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

const updateCustomerSchema = z.object({
  fullName: sanitizedString(2, 120, 'Ingresá el nombre completo'),
  phone: crPhoneSchema,
  email: optionalEmailSchema,
});

const dashboardScopeSchema = z.enum(['ACTIVE_ONLY', 'FINISHED', 'ALL']).default('ACTIVE_ONLY');

export const adminDashboardRouter = Router();

adminDashboardRouter.get(
  '/dashboard',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scopeParsed = dashboardScopeSchema.safeParse(req.query.scope);
    const scope = scopeParsed.success ? scopeParsed.data : 'ACTIVE_ONLY';
    const campaignStatuses: CampaignStatus[] =
      scope === 'ALL'
        ? [CampaignStatus.ACTIVE, CampaignStatus.CLOSED, CampaignStatus.COMPLETED]
        : scope === 'FINISHED'
          ? [CampaignStatus.CLOSED, CampaignStatus.COMPLETED]
          : [CampaignStatus.ACTIVE];
    const campaignStatusStrings = campaignStatuses.map(String);
    const campaignIdRaw =
      typeof req.query.campaignId === 'string' ? req.query.campaignId.trim() : '';
    const campaignId = campaignIdRaw.length > 0 ? campaignIdRaw : undefined;
    const campaignScopeFilter = {
      status: { in: campaignStatuses },
      ...(campaignId ? { id: campaignId } : {}),
    };
    const campaignRelationFilter = {
      campaign: { status: { in: campaignStatuses } },
      ...(campaignId ? { campaignId } : {}),
    };
    const rawCampaignIdSql = campaignId
      ? Prisma.sql`AND c."id" = ${campaignId}`
      : Prisma.empty;
    // Costa Rica (America/Costa_Rica) es UTC-6 sin horario de verano.
    const crOffsetMs = 6 * 60 * 60 * 1000;
    const now = new Date();
    const nowCr = new Date(now.getTime() - crOffsetMs);
    const startOfToday = new Date(
      Date.UTC(nowCr.getUTCFullYear(), nowCr.getUTCMonth(), nowCr.getUTCDate()) + crOffsetMs,
    );
    const dayOfWeek = nowCr.getUTCDay();
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const startOfWeek = new Date(startOfToday.getTime() - daysSinceMonday * 86_400_000);
    const startOfMonth = new Date(
      Date.UTC(nowCr.getUTCFullYear(), nowCr.getUTCMonth(), 1) + crOffsetMs,
    );

    const [
      activeCampaigns,
      todayOrders,
      confirmedSalesAgg,
      pendingPayments,
      confirmedFichas,
      activeCampaignList,
      activeParticipationsGrouped,
      activeRevenueGrouped,
      activeExpensesGrouped,
      activeCampaignChannelRows,
      todaySalesGrouped,
      sellerCashAggRows,
      sellerSettlementAggRows,
      topSellerRows,
      todayOrdersByStatus,
      pendingDeliveriesCount,
      overduePrizesCount,
      firstOverduePrize,
      nextDraw,
      scopeCampaigns,
    ] = await Promise.all([
      prisma.campaign.count({
        where: campaignScopeFilter,
      }),
      prisma.order.count({
        where: {
          createdAt: { gte: startOfToday },
          status: { notIn: EXCLUDED_DASHBOARD_ORDER_STATUSES },
          ...campaignRelationFilter,
        },
      }),
      prisma.order.aggregate({
        where: {
          status: OrderStatus.CONFIRMED,
          ...campaignRelationFilter,
        },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      prisma.payment.count({ where: { status: PaymentStatus.UNDER_REVIEW } }),
      prisma.participation.count({
        where: {
          status: ParticipationStatus.CONFIRMED,
          ...campaignRelationFilter,
        },
      }),
      prisma.campaign.findMany({
        where: campaignScopeFilter,
        orderBy: [{ drawAt: 'asc' }, { endAt: 'asc' }],
        select: {
          id: true,
          title: true,
          slug: true,
          totalFichas: true,
          drawAt: true,
          endAt: true,
          drawMode: true,
          _count: {
            select: {
              prizes: { where: { winnerEvaluatedAt: null } },
            },
          },
        },
      }),
      prisma.participation.groupBy({
        by: ['campaignId', 'status'],
        where: {
          ...campaignRelationFilter,
          status: { in: [ParticipationStatus.CONFIRMED, ParticipationStatus.RESERVED] },
        },
        _count: { _all: true },
      }),
      prisma.order.groupBy({
        by: ['campaignId'],
        where: {
          status: OrderStatus.CONFIRMED,
          ...campaignRelationFilter,
        },
        _sum: { totalAmount: true, commissionAmount: true },
      }),
      prisma.campaignExpense.groupBy({
        by: ['campaignId'],
        where: campaignRelationFilter,
        _sum: { amount: true },
      }),
      prisma.$queryRaw<
        Array<{
          campaignId: string;
          channel: string;
          method: string;
          revenue: bigint | number;
        }>
      >`
        SELECT
          o."campaignId" AS "campaignId",
          o."channel"::text AS "channel",
          COALESCE(
            p."method"::text,
            CASE WHEN o."channel" = 'PARTNER' THEN 'PARTNER_POS' ELSE 'SINPE_MOVIL' END
          ) AS "method",
          COALESCE(SUM(o."totalAmount"), 0)::bigint AS "revenue"
        FROM "Order" o
        INNER JOIN "Campaign" c ON c."id" = o."campaignId"
        LEFT JOIN LATERAL (
          SELECT pay."method"
          FROM "Payment" pay
          WHERE pay."orderId" = o."id"
          ORDER BY (pay."status" = 'APPROVED') DESC, pay."createdAt" DESC
          LIMIT 1
        ) p ON true
        WHERE o."status" = 'CONFIRMED'
          AND c."status"::text = ANY(${campaignStatusStrings})
          ${rawCampaignIdSql}
        GROUP BY 1, 2, 3
      `,
      prisma.$queryRaw<
        Array<{
          channel: string;
          method: string;
          todayAmount: bigint | number;
          todayOrders: number;
          weekAmount: bigint | number;
          weekOrders: number;
          monthAmount: bigint | number;
          monthOrders: number;
          allAmount: bigint | number;
          allOrders: number;
        }>
      >`
        SELECT
          o."channel"::text AS "channel",
          COALESCE(
            p."method"::text,
            CASE WHEN o."channel" = 'PARTNER' THEN 'PARTNER_POS' ELSE 'SINPE_MOVIL' END
          ) AS "method",
          COALESCE(SUM(o."totalAmount") FILTER (WHERE o."confirmedAt" >= ${startOfToday}), 0)::bigint AS "todayAmount",
          COUNT(*) FILTER (WHERE o."confirmedAt" >= ${startOfToday})::int AS "todayOrders",
          COALESCE(SUM(o."totalAmount") FILTER (WHERE o."confirmedAt" >= ${startOfWeek}), 0)::bigint AS "weekAmount",
          COUNT(*) FILTER (WHERE o."confirmedAt" >= ${startOfWeek})::int AS "weekOrders",
          COALESCE(SUM(o."totalAmount") FILTER (WHERE o."confirmedAt" >= ${startOfMonth}), 0)::bigint AS "monthAmount",
          COUNT(*) FILTER (WHERE o."confirmedAt" >= ${startOfMonth})::int AS "monthOrders",
          COALESCE(SUM(o."totalAmount"), 0)::bigint AS "allAmount",
          COUNT(*)::int AS "allOrders"
        FROM "Order" o
        INNER JOIN "Campaign" c ON c."id" = o."campaignId"
        LEFT JOIN LATERAL (
          SELECT pay."method"
          FROM "Payment" pay
          WHERE pay."orderId" = o."id"
          ORDER BY (pay."status" = 'APPROVED') DESC, pay."createdAt" DESC
          LIMIT 1
        ) p ON true
        WHERE o."status" = 'CONFIRMED'
          AND c."status"::text = ANY(${campaignStatusStrings})
          ${rawCampaignIdSql}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<
        Array<{
          activeSellersCount: number;
          totalCashFundAssigned: bigint | number;
          totalPendingCollection: bigint | number;
          pendingCollectionSellersCount: number;
          totalOwedToSellers: bigint | number;
          owedToSellersCount: number;
          settledSellersCount: number;
        }>
      >`
        WITH latest_balances AS (
          SELECT DISTINCT ON (m."sellerId")
            m."sellerId",
            m."balanceAfter"
          FROM "SellerAccountMovement" m
          ORDER BY m."sellerId", m."createdAt" DESC, m."id" DESC
        )
        SELECT
          COUNT(*)::int AS "activeSellersCount",
          COALESCE(SUM(u."cashFundAmount"), 0)::bigint AS "totalCashFundAssigned",
          COALESCE(SUM(CASE WHEN COALESCE(lb."balanceAfter", 0) > 0 THEN lb."balanceAfter" ELSE 0 END), 0)::bigint AS "totalPendingCollection",
          COUNT(*) FILTER (WHERE COALESCE(lb."balanceAfter", 0) > 0)::int AS "pendingCollectionSellersCount",
          COALESCE(SUM(CASE WHEN COALESCE(lb."balanceAfter", 0) < 0 THEN ABS(lb."balanceAfter") ELSE 0 END), 0)::bigint AS "totalOwedToSellers",
          COUNT(*) FILTER (WHERE COALESCE(lb."balanceAfter", 0) < 0)::int AS "owedToSellersCount",
          COUNT(*) FILTER (WHERE COALESCE(lb."balanceAfter", 0) = 0)::int AS "settledSellersCount"
        FROM "AdminUser" u
        LEFT JOIN latest_balances lb ON lb."sellerId" = u."id"
        WHERE u."role" = 'SELLER' AND u."isActive" = true
      `,
      prisma.$queryRaw<
        Array<{
          totalCollected: bigint | number;
          totalPaidOut: bigint | number;
        }>
      >`
        SELECT
          COALESCE(SUM(CASE WHEN m."type" = 'COLLECTION' THEN ABS(m."amount") ELSE 0 END), 0)::bigint AS "totalCollected",
          COALESCE(SUM(CASE WHEN m."type" = 'PAYOUT' THEN ABS(m."amount") ELSE 0 END), 0)::bigint AS "totalPaidOut"
        FROM "SellerAccountMovement" m
        WHERE m."type" IN ('COLLECTION', 'PAYOUT')
          AND NOT EXISTS (
            SELECT 1
            FROM "SellerAccountMovement" rev
            WHERE rev."reversedMovementId" = m."id"
          )
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          cashFundAmount: number;
          currentBalance: number;
          todaySalesAmount: bigint | number;
          todaySalesCount: number;
        }>
      >`
        WITH latest_balances AS (
          SELECT DISTINCT ON (m."sellerId")
            m."sellerId",
            m."balanceAfter"
          FROM "SellerAccountMovement" m
          ORDER BY m."sellerId", m."createdAt" DESC, m."id" DESC
        ),
        today_sales AS (
          SELECT
            o."sellerId",
            COALESCE(SUM(o."totalAmount"), 0)::bigint AS "todaySalesAmount",
            COUNT(*)::int AS "todaySalesCount"
          FROM "Order" o
          WHERE o."status" = 'CONFIRMED'
            AND o."channel" = 'SELLER'
            AND o."confirmedAt" >= ${startOfToday}
            AND o."sellerId" IS NOT NULL
          GROUP BY o."sellerId"
        )
        SELECT
          u."id",
          u."name",
          u."cashFundAmount"::int AS "cashFundAmount",
          COALESCE(lb."balanceAfter", 0)::int AS "currentBalance",
          COALESCE(ts."todaySalesAmount", 0)::bigint AS "todaySalesAmount",
          COALESCE(ts."todaySalesCount", 0)::int AS "todaySalesCount"
        FROM "AdminUser" u
        LEFT JOIN latest_balances lb ON lb."sellerId" = u."id"
        LEFT JOIN today_sales ts ON ts."sellerId" = u."id"
        WHERE u."role" = 'SELLER' AND u."isActive" = true
        ORDER BY ABS(COALESCE(lb."balanceAfter", 0)) DESC, COALESCE(ts."todaySalesAmount", 0) DESC, u."name" ASC
        LIMIT 5
      `,
      prisma.order.groupBy({
        by: ['status'],
        where: {
          createdAt: { gte: startOfToday },
          status: { notIn: EXCLUDED_DASHBOARD_ORDER_STATUSES },
        },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      prisma.drawWinner.count({
        where: {
          deliveryStatus: { in: ['PENDING_CONTACT', 'CONTACTED', 'SCHEDULED'] },
        },
      }),
      prisma.campaignPrize.count({
        where: {
          winnerEvaluatedAt: null,
          drawAt: { lte: now },
          campaign: { status: { in: [CampaignStatus.ACTIVE, CampaignStatus.CLOSED] } },
        },
      }),
      prisma.campaignPrize.findFirst({
        where: {
          winnerEvaluatedAt: null,
          drawAt: { lte: now },
          campaign: { status: { in: [CampaignStatus.ACTIVE, CampaignStatus.CLOSED] } },
        },
        orderBy: [{ drawAt: 'asc' }, { position: 'asc' }],
        select: { campaignId: true },
      }),
      prisma.campaignPrize.findFirst({
        where: {
          winnerEvaluatedAt: null,
          campaign: { status: { in: [CampaignStatus.ACTIVE, CampaignStatus.CLOSED] } },
        },
        orderBy: [{ drawAt: 'asc' }, { position: 'asc' }],
        select: {
          id: true,
          campaignId: true,
          name: true,
          prizeType: true,
          drawAt: true,
          campaign: { select: { title: true } },
        },
      }),
      prisma.campaign.findMany({
        where: { status: { in: campaignStatuses } },
        orderBy: [{ drawAt: 'asc' }, { endAt: 'asc' }],
        select: {
          id: true,
          title: true,
          status: true,
        },
      }),
    ]);

    const partMap = new Map<string, { confirmed: number; reserved: number }>();
    for (const p of activeParticipationsGrouped) {
      const entry = partMap.get(p.campaignId) ?? { confirmed: 0, reserved: 0 };
      if (p.status === ParticipationStatus.CONFIRMED) entry.confirmed += p._count._all;
      if (p.status === ParticipationStatus.RESERVED) entry.reserved += p._count._all;
      partMap.set(p.campaignId, entry);
    }

    const revMap = new Map<string, { revenue: number; commissions: number }>();
    for (const r of activeRevenueGrouped) {
      revMap.set(r.campaignId, {
        revenue: r._sum.totalAmount ?? 0,
        commissions: r._sum.commissionAmount ?? 0,
      });
    }

    const expMap = new Map<string, number>();
    for (const e of activeExpensesGrouped) {
      expMap.set(e.campaignId, e._sum.amount ?? 0);
    }

    const campaignChannelMap = new Map<
      string,
      {
        webSinpeRevenue: number;
        sellerCashRevenue: number;
        sellerSinpeRevenue: number;
        partnerRevenue: number;
      }
    >();
    for (const row of activeCampaignChannelRows) {
      const entry = campaignChannelMap.get(row.campaignId) ?? {
        webSinpeRevenue: 0,
        sellerCashRevenue: 0,
        sellerSinpeRevenue: 0,
        partnerRevenue: 0,
      };
      const amount = Number(row.revenue ?? 0);
      if (row.channel === 'WEB') {
        entry.webSinpeRevenue += amount;
      } else if (row.channel === 'SELLER') {
        if (row.method === 'CASH') {
          entry.sellerCashRevenue += amount;
        } else {
          entry.sellerSinpeRevenue += amount;
        }
      } else if (row.channel === 'PARTNER') {
        entry.partnerRevenue += amount;
      }
      campaignChannelMap.set(row.campaignId, entry);
    }

    const activeCampaignsOverview = activeCampaignList.map((c) => {
      const part = partMap.get(c.id) ?? { confirmed: 0, reserved: 0 };
      const rev = revMap.get(c.id) ?? { revenue: 0, commissions: 0 };
      const totalExpenses = expMap.get(c.id) ?? 0;
      const channelBreakdown = campaignChannelMap.get(c.id) ?? {
        webSinpeRevenue: 0,
        sellerCashRevenue: 0,
        sellerSinpeRevenue: 0,
        partnerRevenue: 0,
      };
      return {
        id: c.id,
        title: c.title,
        slug: c.slug,
        totalFichas: c.totalFichas,
        confirmedFichas: part.confirmed,
        reservedFichas: part.reserved,
        confirmedRevenue: rev.revenue,
        sellerCommissions: rev.commissions,
        totalExpenses,
        channelBreakdown,
        drawAt: c.drawAt,
        endAt: c.endAt,
        drawMode: c.drawMode,
        pendingPrizesCount: c._count.prizes,
      };
    });

    const buildChannelBucket = (
      pick: (row: (typeof todaySalesGrouped)[number]) => { amount: number; orders: number },
    ) => {
      let webSinpeRevenue = 0;
      let webSinpeOrders = 0;
      let sellerCashRevenue = 0;
      let sellerCashOrders = 0;
      let sellerSinpeRevenue = 0;
      let sellerSinpeOrders = 0;
      let partnerRevenue = 0;
      let partnerOrders = 0;

      for (const g of todaySalesGrouped) {
        const { amount, orders } = pick(g);
        if (g.channel === 'WEB') {
          webSinpeRevenue += amount;
          webSinpeOrders += orders;
        } else if (g.channel === 'SELLER') {
          if (g.method === 'CASH') {
            sellerCashRevenue += amount;
            sellerCashOrders += orders;
          } else {
            sellerSinpeRevenue += amount;
            sellerSinpeOrders += orders;
          }
        } else if (g.channel === 'PARTNER') {
          partnerRevenue += amount;
          partnerOrders += orders;
        }
      }

      const sellerRevenue = sellerCashRevenue + sellerSinpeRevenue;
      const sellerOrders = sellerCashOrders + sellerSinpeOrders;
      const totalSinpe = webSinpeRevenue + sellerSinpeRevenue;
      const totalCash = sellerCashRevenue;
      const totalRevenue = webSinpeRevenue + sellerRevenue + partnerRevenue;

      return {
        webRevenue: webSinpeRevenue,
        webOrders: webSinpeOrders,
        webSinpeRevenue,
        webSinpeOrders,
        sellerRevenue,
        sellerOrders,
        sellerCashRevenue,
        sellerCashOrders,
        sellerSinpeRevenue,
        sellerSinpeOrders,
        partnerRevenue,
        partnerOrders,
        totalSinpe,
        totalCash,
        totalRevenue,
        totalSinpeToday: totalSinpe,
        totalCashToday: totalCash,
        totalTodayRevenue: totalRevenue,
      };
    };

    const salesBreakdownByPeriod = {
      today: buildChannelBucket((g) => ({
        amount: Number(g.todayAmount ?? 0),
        orders: Number(g.todayOrders ?? 0),
      })),
      week: buildChannelBucket((g) => ({
        amount: Number(g.weekAmount ?? 0),
        orders: Number(g.weekOrders ?? 0),
      })),
      month: buildChannelBucket((g) => ({
        amount: Number(g.monthAmount ?? 0),
        orders: Number(g.monthOrders ?? 0),
      })),
      all: buildChannelBucket((g) => ({
        amount: Number(g.allAmount ?? 0),
        orders: Number(g.allOrders ?? 0),
      })),
    };

    const cashSummary = sellerCashAggRows[0];
    const settlementSummary = sellerSettlementAggRows[0];
    const topSellers = topSellerRows.map((s) => ({
      id: s.id,
      name: s.name,
      cashFundAmount: Number(s.cashFundAmount ?? 0),
      currentBalance: Number(s.currentBalance ?? 0),
      todaySalesAmount: Number(s.todaySalesAmount ?? 0),
      todaySalesCount: Number(s.todaySalesCount ?? 0),
    }));

    const confirmedSalesTotal = confirmedSalesAgg._sum.totalAmount ?? 0;
    const confirmedOrdersCount = confirmedSalesAgg._count._all;
    const averageOrderValue =
      confirmedOrdersCount > 0 ? Math.round(confirmedSalesTotal / confirmedOrdersCount) : 0;

    let totalActiveRevenue = 0;
    let totalActiveCommissions = 0;
    let totalActiveExpenses = 0;
    for (const c of activeCampaignsOverview) {
      totalActiveRevenue += c.confirmedRevenue;
      totalActiveCommissions += c.sellerCommissions;
      totalActiveExpenses += c.totalExpenses;
    }
    const estimatedNetProfit = totalActiveRevenue - totalActiveCommissions - totalActiveExpenses;
    const netMarginBps =
      totalActiveRevenue > 0 ? Math.round((estimatedNetProfit * 10000) / totalActiveRevenue) : 0;

    const totalPendingCollection = Number(cashSummary?.totalPendingCollection ?? 0);
    const totalOwedToSellers = Number(cashSummary?.totalOwedToSellers ?? 0);

    let todayConfirmedCount = 0;
    let todayUnderReviewCount = 0;
    let todayPendingPaymentCount = 0;
    let todayPendingReviewAmount = 0;
    for (const row of todayOrdersByStatus) {
      if (row.status === OrderStatus.CONFIRMED) {
        todayConfirmedCount += row._count._all;
      } else if (row.status === OrderStatus.UNDER_REVIEW) {
        todayUnderReviewCount += row._count._all;
        todayPendingReviewAmount += row._sum.totalAmount ?? 0;
      } else if (row.status === OrderStatus.PENDING_PAYMENT) {
        todayPendingPaymentCount += row._count._all;
        todayPendingReviewAmount += row._sum.totalAmount ?? 0;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        activeCampaigns,
        todayOrders,
        confirmedSalesTotal,
        pendingPayments,
        confirmedFichas,
        executiveKpis: {
          confirmedOrdersCount,
          averageOrderValue,
          estimatedNetProfit,
          netMarginBps,
          netSellerLiquidity: totalPendingCollection - totalOwedToSellers,
          todaySummary: {
            confirmedCount: todayConfirmedCount,
            underReviewCount: todayUnderReviewCount,
            pendingPaymentCount: todayPendingPaymentCount,
            pendingReviewAmount: todayPendingReviewAmount,
          },
        },
        cashAndSellers: {
          activeSellersCount: Number(cashSummary?.activeSellersCount ?? 0),
          totalCashFundAssigned: Number(cashSummary?.totalCashFundAssigned ?? 0),
          totalCollected: Number(settlementSummary?.totalCollected ?? 0),
          totalPaidOut: Number(settlementSummary?.totalPaidOut ?? 0),
          totalPendingCollection,
          pendingCollectionSellersCount: Number(cashSummary?.pendingCollectionSellersCount ?? 0),
          totalOwedToSellers,
          owedToSellersCount: Number(cashSummary?.owedToSellersCount ?? 0),
          settledSellersCount: Number(cashSummary?.settledSellersCount ?? 0),
          topSellers,
        },
        salesBreakdownToday: salesBreakdownByPeriod.today,
        salesBreakdownByPeriod,
        activeCampaignsOverview,
        scopeCampaigns,
        operationsAlerts: {
          pendingSinpeCount: pendingPayments,
          pendingDeliveriesCount,
          overduePrizesCount,
          firstOverdueCampaignId: firstOverduePrize?.campaignId ?? null,
          nextDraw: nextDraw
            ? {
                id: nextDraw.id,
                campaignId: nextDraw.campaignId,
                campaignTitle: nextDraw.campaign.title,
                name: nextDraw.name,
                prizeType: nextDraw.prizeType,
                drawAt: nextDraw.drawAt,
              }
            : null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

adminDashboardRouter.get(
  '/orders',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : undefined;
    const allowedStatuses = new Set([
      'PENDING_PAYMENT',
      'UNDER_REVIEW',
      'CONFIRMED',
      'CANCELLED',
      'EXPIRED',
      'REJECTED',
    ]);
    if (rawStatus && !allowedStatuses.has(rawStatus)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Estado de orden inválido' },
      });
      return;
    }
    const status = rawStatus;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;

    const orders = await prisma.order.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(search
          ? {
              OR: [
                { publicReference: { contains: search, mode: 'insensitive' } },
                { customer: { fullName: { contains: search, mode: 'insensitive' } } },
                { customer: { email: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        customer: { select: { fullName: true, email: true, phone: true } },
        campaign: { select: { title: true, slug: true } },
        payments: { select: { id: true, status: true, amount: true } },
        _count: { select: { participations: true } },
      },
    });

    res.status(200).json({ success: true, data: { orders } });
  } catch (error) {
    next(error);
  }
});

adminDashboardRouter.get(
  '/customers',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const orderFilter =
      typeof req.query.orderFilter === 'string' ? req.query.orderFilter.trim() : 'ALL';
    const campaignId =
      typeof req.query.campaignId === 'string' ? req.query.campaignId.trim() : '';
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'recent';

    const filters: Prisma.CustomerWhereInput[] = [];
    if (q) {
      filters.push({
        OR: [
          { fullName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    if (orderFilter === 'WITH_CONFIRMED') {
      filters.push({
        orders: {
          some: {
            status: OrderStatus.CONFIRMED,
            ...(campaignId ? { campaignId } : {}),
          },
        },
      });
    } else if (orderFilter === 'WITH_PENDING') {
      filters.push({
        orders: {
          some: {
            status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.UNDER_REVIEW] },
            ...(campaignId ? { campaignId } : {}),
          },
        },
      });
    } else if (orderFilter === 'NO_ORDERS') {
      filters.push({ orders: { none: {} } });
    } else if (campaignId) {
      filters.push({
        orders: { some: { campaignId } },
      });
    }

    const where: Prisma.CustomerWhereInput | undefined =
      filters.length > 0 ? { AND: filters } : undefined;

    let orderBy: Prisma.CustomerOrderByWithRelationInput[];
    switch (sortBy) {
      case 'oldest':
        orderBy = [{ createdAt: 'asc' }, { id: 'asc' }];
        break;
      case 'name_asc':
        orderBy = [{ fullName: 'asc' }, { id: 'asc' }];
        break;
      case 'name_desc':
        orderBy = [{ fullName: 'desc' }, { id: 'desc' }];
        break;
      case 'most_orders':
        orderBy = [{ orders: { _count: 'desc' } }, { createdAt: 'desc' }, { id: 'desc' }];
        break;
      default:
        orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
        break;
    }

    const [rows, totalMatching] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy,
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          createdAt: true,
          _count: { select: { orders: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    const page = sliceCursorPage(rows, limit);
    res.status(200).json({
      success: true,
      data: {
        customers: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
        totalMatching,
      },
    });
  } catch (error) {
    next(error);
  }
});

adminDashboardRouter.get(
  '/customers/:id/orders',
  requireAdminAuth,
  validate({ params: customerIdParamSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const customerId = req.params.id;
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
        select: { id: true, fullName: true, phone: true, email: true },
      });
      if (!customer) {
        throw new NotFoundError('Cliente no encontrado');
      }

      const orders = await prisma.order.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          publicReference: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          campaign: { select: { id: true, title: true } },
          items: { select: { comboNameSnapshot: true } },
          participations: {
            where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
            orderBy: { number: 'asc' },
            select: { number: true, status: true },
          },
        },
      });

      res.status(200).json({
        success: true,
        data: { customer, orders },
      });
    } catch (error) {
      next(error);
    }
  },
);

adminDashboardRouter.patch(
  '/customers/:id',
  requireAdminAuth,
  validate({ params: customerIdParamSchema, body: updateCustomerSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const customerId = req.params.id;
      const body = req.body as z.infer<typeof updateCustomerSchema>;

      const existing = await prisma.customer.findUnique({
        where: { id: customerId },
      });
      if (!existing) {
        throw new NotFoundError('Cliente no encontrado');
      }

      const duplicateMatch = await prisma.customer.findFirst({
        where: {
          id: { not: customerId },
          OR: [
            { phone: body.phone },
            ...(body.email ? [{ email: body.email }] : []),
          ],
        },
        select: { id: true, fullName: true },
      });

      const updated = await prisma.customer.update({
        where: { id: customerId },
        data: {
          fullName: body.fullName,
          phone: body.phone,
          email: body.email,
        },
      });

      await recordAuditLog({
        actorId: req.admin!.id,
        action: 'CUSTOMER_UPDATED',
        entityType: 'Customer',
        entityId: updated.id,
        metadata: {
          previous: {
            fullName: existing.fullName,
            phone: existing.phone,
            email: existing.email,
          },
          next: {
            fullName: updated.fullName,
            phone: updated.phone,
            email: updated.email,
          },
        } as Prisma.InputJsonValue,
      });

      res.status(200).json({
        success: true,
        data: {
          customer: updated,
          duplicateWarning: duplicateMatch
            ? `Existe otro cliente (${duplicateMatch.fullName}) con ese mismo teléfono o correo.`
            : null,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

adminDashboardRouter.get(
  '/audit',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawLimit = Number(req.query.limit ?? 20);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(100, Math.max(1, Math.trunc(rawLimit)))
        : 20;
      const cursor =
        typeof req.query.cursor === 'string' && req.query.cursor.trim()
          ? req.query.cursor.trim()
          : undefined;

      if (cursor && !/^[a-zA-Z0-9_-]{8,64}$/.test(cursor)) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Cursor inválido' },
        });
        return;
      }

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const actorId = typeof req.query.actorId === 'string' ? req.query.actorId.trim() : '';
      const entityType =
        typeof req.query.entityType === 'string' ? req.query.entityType.trim() : '';
      const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';
      const fromRaw = typeof req.query.from === 'string' ? req.query.from.trim() : '';
      const toRaw = typeof req.query.to === 'string' ? req.query.to.trim() : '';
      const includeFacets = req.query.includeFacets === '1' || req.query.includeFacets === 'true';

      const where: Prisma.AuditLogWhereInput = {};

      if (actorId === 'SYSTEM') {
        where.actorId = null;
      } else if (actorId) {
        where.actorId = actorId;
      }

      if (entityType) {
        where.entityType = entityType;
      }

      if (action) {
        where.action = action.endsWith('_') ? { startsWith: action } : action;
      }

      if (fromRaw || toRaw) {
        const createdAt: Prisma.DateTimeFilter = {};
        if (fromRaw) {
          const parsedFrom = /^\d{4}-\d{2}-\d{2}$/.test(fromRaw)
            ? new Date(`${fromRaw}T00:00:00.000-06:00`)
            : new Date(fromRaw);
          if (!Number.isNaN(parsedFrom.getTime())) createdAt.gte = parsedFrom;
        }
        if (toRaw) {
          const parsedTo = /^\d{4}-\d{2}-\d{2}$/.test(toRaw)
            ? new Date(`${toRaw}T23:59:59.999-06:00`)
            : new Date(toRaw);
          if (!Number.isNaN(parsedTo.getTime())) createdAt.lte = parsedTo;
        }
        if (createdAt.gte || createdAt.lte) {
          where.createdAt = createdAt;
        }
      }

      if (q) {
        where.OR = [
          { action: { contains: q, mode: 'insensitive' } },
          { entityType: { contains: q, mode: 'insensitive' } },
          { entityId: { contains: q, mode: 'insensitive' } },
          { actor: { name: { contains: q, mode: 'insensitive' } } },
          { actor: { email: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const [rows, facets] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: limit + 1,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
          include: {
            actor: { select: { id: true, name: true, email: true, role: true } },
          },
        }),
        includeFacets
          ? Promise.all([
              prisma.adminUser.findMany({
                select: { id: true, name: true, email: true, role: true },
                orderBy: { name: 'asc' },
              }),
              prisma.auditLog.groupBy({
                by: ['entityType'],
                orderBy: { entityType: 'asc' },
              }),
              prisma.auditLog.groupBy({
                by: ['action'],
                orderBy: { action: 'asc' },
              }),
            ]).then(([actors, entityGroups, actionGroups]) => ({
              actors,
              entityTypes: entityGroups.map((g) => g.entityType),
              actions: actionGroups.map((g) => g.action),
            }))
          : Promise.resolve(undefined),
      ]);

      const hasMore = rows.length > limit;
      const logs = hasMore ? rows.slice(0, limit) : rows;
      const nextCursor = hasMore ? (logs[logs.length - 1]?.id ?? null) : null;

      res.status(200).json({
        success: true,
        data: {
          logs,
          nextCursor,
          hasMore,
          ...(facets ? { facets } : {}),
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

adminDashboardRouter.post(
  '/orders/:id/cancel',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orderId = String(req.params.id ?? '').trim();
      const parsed = cancelAdminOrderSchema.safeParse(req.body ?? {});
      const reason = parsed.success ? parsed.data.reason : undefined;

      const result = await cancelOrderTransactional({
        orderId,
        actorId: req.admin?.id ?? null,
        reason,
        auditAction: 'ADMIN_ORDER_CANCELLED',
      });

      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);
