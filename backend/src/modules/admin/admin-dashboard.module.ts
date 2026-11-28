import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  CampaignStatus,
  EXCLUDED_DASHBOARD_ORDER_STATUSES,
  OrderStatus,
  ParticipationStatus,
  PaymentStatus,
} from '../../core/domain-constants.js';
import { prisma } from '../../core/prisma.js';
import { requireAdminAuth } from '../../middlewares/authAdmin.js';
import { cancelOrderTransactional } from '../orders/order-cancel.service.js';

const cancelAdminOrderSchema = z.object({
  reason: z.string().trim().max(250).optional(),
});

export const adminDashboardRouter = Router();

adminDashboardRouter.get(
  '/dashboard',
  requireAdminAuth,
  async (_req: Request, res: Response, next: NextFunction) => {
  try {
    // Costa Rica (America/Costa_Rica) es UTC-6 sin horario de verano.
    const crOffsetMs = 6 * 60 * 60 * 1000;
    const nowCr = new Date(Date.now() - crOffsetMs);
    const startOfToday = new Date(
      Date.UTC(nowCr.getUTCFullYear(), nowCr.getUTCMonth(), nowCr.getUTCDate()) + crOffsetMs,
    );

    const [
      activeCampaigns,
      todayOrders,
      confirmedSalesAgg,
      pendingPayments,
      confirmedFichas,
    ] = await Promise.all([
      prisma.campaign.count({ where: { status: CampaignStatus.ACTIVE } }),
      prisma.order.count({
        where: {
          createdAt: { gte: startOfToday },
          status: { notIn: EXCLUDED_DASHBOARD_ORDER_STATUSES },
          campaign: { status: CampaignStatus.ACTIVE },
        },
      }),
      prisma.order.aggregate({
        where: {
          status: OrderStatus.CONFIRMED,
          campaign: { status: CampaignStatus.ACTIVE },
        },
        _sum: { totalAmount: true },
      }),
      prisma.payment.count({ where: { status: PaymentStatus.UNDER_REVIEW } }),
      prisma.participation.count({
        where: {
          status: ParticipationStatus.CONFIRMED,
          campaign: { status: CampaignStatus.ACTIVE },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        activeCampaigns,
        todayOrders,
        confirmedSalesTotal: confirmedSalesAgg._sum.totalAmount ?? 0,
        pendingPayments,
        confirmedFichas,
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
  async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        _count: { select: { orders: true } },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            publicReference: true,
            status: true,
            campaign: { select: { title: true } },
            items: { select: { comboNameSnapshot: true } },
            participations: {
              where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
              orderBy: { number: 'asc' },
              select: { number: true, status: true },
            },
          },
        },
      },
    });
    res.status(200).json({ success: true, data: { customers } });
  } catch (error) {
    next(error);
  }
});

adminDashboardRouter.get(
  '/audit',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawLimit = Number(req.query.limit ?? 20);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.trunc(rawLimit))) : 20;
    const cursor = typeof req.query.cursor === 'string' && req.query.cursor.trim()
      ? req.query.cursor.trim()
      : undefined;

    if (cursor && !/^[a-zA-Z0-9_-]{8,64}$/.test(cursor)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Cursor inválido' },
      });
      return;
    }

    const rows = await prisma.auditLog.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        actor: { select: { name: true, email: true } },
      },
    });

    const hasMore = rows.length > limit;
    const logs = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? (logs[logs.length - 1]?.id ?? null) : null;

    res.status(200).json({ success: true, data: { logs, nextCursor, hasMore } });
  } catch (error) {
    next(error);
  }
});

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
