import { AdminRole, Prisma, SellerMovementType } from '@prisma/client';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { OrderStatus } from '../../core/domain-constants.js';
import { NotFoundError, ValidationError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { requireAdminAuth } from '../../middlewares/authAdmin.js';

export const adminReportsRouter = Router();

function parseCrDateBoundary(raw: unknown, boundary: 'start' | 'end'): Date | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}-06:00`)
    : new Date(trimmed);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

adminReportsRouter.get(
  '/seller-ledger',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = typeof req.query.sellerId === 'string' ? req.query.sellerId.trim() : '';
      if (!sellerId) {
        throw new ValidationError('Debes seleccionar un vendedor');
      }

      const campaignId =
        typeof req.query.campaignId === 'string' && req.query.campaignId.trim()
          ? req.query.campaignId.trim()
          : undefined;
      const fromDate = parseCrDateBoundary(req.query.from, 'start');
      const toDate = parseCrDateBoundary(req.query.to, 'end');

      const seller = await prisma.adminUser.findFirst({
        where: { id: sellerId, role: AdminRole.SELLER },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          defaultCommissionBps: true,
          cashFundAmount: true,
        },
      });

      if (!seller) {
        throw new NotFoundError('Vendedor no encontrado');
      }

      const latestGlobal = await prisma.sellerAccountMovement.findFirst({
        where: { sellerId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { balanceAfter: true },
      });
      const globalCurrentBalance = latestGlobal?.balanceAfter ?? 0;

      let openingBalance = 0;
      if (fromDate && !campaignId) {
        const beforeFrom = await prisma.sellerAccountMovement.findFirst({
          where: { sellerId, createdAt: { lt: fromDate } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { balanceAfter: true },
        });
        openingBalance = beforeFrom?.balanceAfter ?? 0;
      }

      const where: Prisma.SellerAccountMovementWhereInput = {
        sellerId,
        ...(fromDate || toDate
          ? {
              createdAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
        ...(campaignId ? { order: { campaignId } } : {}),
      };

      const movements = await prisma.sellerAccountMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 1000,
        include: {
          createdBy: { select: { name: true, email: true } },
          reversalMovement: { select: { id: true } },
          order: {
            select: {
              id: true,
              publicReference: true,
              totalAmount: true,
              commissionAmount: true,
              campaign: { select: { id: true, title: true } },
              payments: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { method: true },
              },
            },
          },
        },
      });

      let totalCashSales = 0;
      let totalSinpeSales = 0;
      let totalCommission = 0;
      let totalCollections = 0;
      let totalPayouts = 0;
      let netPeriodImpact = 0;

      const entries = movements.map((m) => {
        netPeriodImpact += m.amount;

        if (m.type === SellerMovementType.CASH_SALE && m.order) {
          totalCashSales += m.order.totalAmount;
          totalCommission += m.order.commissionAmount;
        } else if (m.type === SellerMovementType.SINPE_COMMISSION && m.order) {
          totalSinpeSales += m.order.totalAmount;
          totalCommission += m.order.commissionAmount;
        } else if (m.type === SellerMovementType.COLLECTION && !m.reversalMovement) {
          totalCollections += Math.abs(m.amount);
        } else if (m.type === SellerMovementType.PAYOUT && !m.reversalMovement) {
          totalPayouts += Math.abs(m.amount);
        }

        return {
          id: m.id,
          createdAt: m.createdAt,
          type: m.type,
          amount: m.amount,
          balanceAfter: m.balanceAfter,
          notes: m.notes,
          orderReference: m.order?.publicReference ?? null,
          campaignTitle: m.order?.campaign?.title ?? null,
          paymentMethod: m.order?.payments[0]?.method ?? null,
          orderTotalAmount: m.order?.totalAmount ?? null,
          commissionAmount: m.order?.commissionAmount ?? null,
          createdByName: m.createdBy?.name ?? null,
        };
      });

      const closingBalance =
        entries.length > 0
          ? (entries[0]?.balanceAfter ?? openingBalance)
          : openingBalance;

      res.status(200).json({
        success: true,
        data: {
          seller: {
            ...seller,
            globalCurrentBalance,
          },
          isCampaignFiltered: Boolean(campaignId),
          openingBalance,
          closingBalance,
          summary: {
            totalCashSales,
            totalSinpeSales,
            totalCommission,
            totalCollections,
            totalPayouts,
            netPeriodImpact,
            entriesCount: entries.length,
          },
          entries,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

adminReportsRouter.get(
  '/accounting-summary',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const campaignId =
        typeof req.query.campaignId === 'string' && req.query.campaignId.trim()
          ? req.query.campaignId.trim()
          : undefined;
      const fromDate = parseCrDateBoundary(req.query.from, 'start');
      const toDate = parseCrDateBoundary(req.query.to, 'end');

      const orderWhere: Prisma.OrderWhereInput = {
        status: OrderStatus.CONFIRMED,
        ...(campaignId ? { campaignId } : {}),
        ...(fromDate || toDate
          ? {
              createdAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
      };

      const expenseWhere: Prisma.CampaignExpenseWhereInput = {
        ...(campaignId ? { campaignId } : {}),
        ...(fromDate || toDate
          ? {
              createdAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
      };

      const [orders, expenses] = await Promise.all([
        prisma.order.findMany({
          where: orderWhere,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 500,
          select: {
            id: true,
            publicReference: true,
            createdAt: true,
            channel: true,
            totalAmount: true,
            commissionAmount: true,
            campaign: { select: { id: true, title: true } },
            customer: { select: { fullName: true, phone: true } },
            seller: { select: { id: true, name: true } },
            payments: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { method: true, reviewNotes: true, status: true },
            },
          },
        }),
        prisma.campaignExpense.findMany({
          where: expenseWhere,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            category: true,
            description: true,
            amount: true,
            createdAt: true,
            campaign: { select: { id: true, title: true } },
          },
        }),
      ]);

      const channelBreakdown = {
        webSinpe: { count: 0, gross: 0 },
        sellerCash: { count: 0, gross: 0, commission: 0 },
        sellerSinpe: { count: 0, gross: 0, commission: 0 },
        partner: { count: 0, gross: 0 },
      };

      let totalGross = 0;
      let totalCommissions = 0;

      const reconciledOrders = orders.map((o) => {
        totalGross += o.totalAmount;
        totalCommissions += o.commissionAmount;
        const paymentMethod = o.payments[0]?.method ?? 'SINPE_MOVIL';

        if (o.channel === 'WEB') {
          channelBreakdown.webSinpe.count += 1;
          channelBreakdown.webSinpe.gross += o.totalAmount;
        } else if (o.channel === 'SELLER') {
          if (paymentMethod === 'CASH') {
            channelBreakdown.sellerCash.count += 1;
            channelBreakdown.sellerCash.gross += o.totalAmount;
            channelBreakdown.sellerCash.commission += o.commissionAmount;
          } else {
            channelBreakdown.sellerSinpe.count += 1;
            channelBreakdown.sellerSinpe.gross += o.totalAmount;
            channelBreakdown.sellerSinpe.commission += o.commissionAmount;
          }
        } else {
          channelBreakdown.partner.count += 1;
          channelBreakdown.partner.gross += o.totalAmount;
        }

        return {
          id: o.id,
          reference: o.publicReference,
          createdAt: o.createdAt,
          campaignTitle: o.campaign.title,
          customerName: o.customer.fullName,
          customerPhone: o.customer.phone,
          channel: o.channel,
          paymentMethod,
          sellerName: o.seller?.name ?? null,
          sinpeReference: o.payments[0]?.reviewNotes ?? null,
          totalAmount: o.totalAmount,
          sellerCommissionAmount: o.commissionAmount,
          netCompanyAmount: o.totalAmount - o.commissionAmount,
        };
      });

      const expensesByCategory: Record<string, { count: number; total: number }> = {
        PRIZE: { count: 0, total: 0 },
        MARKETING: { count: 0, total: 0 },
        OPERATIONAL: { count: 0, total: 0 },
        OTHER: { count: 0, total: 0 },
      };

      let totalExpenses = 0;
      for (const exp of expenses) {
        totalExpenses += exp.amount;
        const bucket = expensesByCategory[exp.category] ?? { count: 0, total: 0 };
        bucket.count += 1;
        bucket.total += exp.amount;
        expensesByCategory[exp.category] = bucket;
      }

      const netProfit = totalGross - totalCommissions - totalExpenses;

      res.status(200).json({
        success: true,
        data: {
          summary: {
            ordersCount: orders.length,
            totalGross,
            totalCommissions,
            totalExpenses,
            netProfit,
          },
          channelBreakdown,
          expensesByCategory,
          expenses,
          orders: reconciledOrders,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);
