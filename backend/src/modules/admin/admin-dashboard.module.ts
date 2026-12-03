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
  fullName: z.string().trim().min(2, 'Ingresá el nombre completo').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'Ingresá un teléfono válido')
    .max(30)
    .transform((v) => v.replace(/[\s-]/g, '')),
  email: z
    .union([z.string().trim().email('Correo electrónico inválido').max(160), z.literal('')])
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null)),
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
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const where: Prisma.CustomerWhereInput | undefined = q
      ? {
          OR: [
            { fullName: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }
      : undefined;

    const rows = await prisma.customer.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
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
    const page = sliceCursorPage(rows, limit);
    res.status(200).json({
      success: true,
      data: {
        customers: page.items,
        nextCursor: page.nextCursor,
        hasMore: page.hasMore,
      },
    });
  } catch (error) {
    next(error);
  }
});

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
