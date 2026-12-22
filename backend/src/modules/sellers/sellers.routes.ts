import { AdminRole } from '@prisma/client';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { ValidationError } from '../../core/errors.js';
import { parseCursorPagination } from '../../core/pagination.js';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { createMemoryUpload } from '../../middlewares/upload.js';
import { validate } from '../../middlewares/validate.js';
import {
  createSellerMovementSchema,
  createSellerOrderSchema,
  deleteCampaignCommissionParamsSchema,
  publicReferenceParamSchema,
  reverseSellerMovementParamsSchema,
  reverseSellerMovementSchema,
  reverseSettlementSchema,
  sellerIdParamSchema,
  sellerReportQuerySchema,
  settlementCampaignQuerySchema,
  settlementIdParamSchema,
  settleSellerCampaignSchema,
  upsertCampaignCommissionSchema,
} from './sellers.schema.js';
import {
  getCampaignSettlementSummary,
  getSettlementsOverview,
  listSellerOwnSettlements,
  reverseSellerCampaignSettlement,
  settleSellerCampaign,
} from './sellers-settlement.service.js';
import {
  cancelSellerOrder,
  createManualSellerMovement,
  createSellerOrder,
  deleteCampaignCommission,
  getSellerAccountSummary,
  getSellerOrderStatus,
  getSellersReport,
  listActivePosCampaigns,
  listCommissionMatrix,
  listSellerOrders,
  previewSellerRandomNumbers,
  reverseManualSellerMovement,
  uploadSellerOrderProof,
  upsertCampaignCommission,
} from './sellers.service.js';

const proofUpload = createMemoryUpload({
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedMimeTypes: new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  invalidMimeMessage: 'Formato no permitido. Subí una imagen JPG, PNG, WEBP o un archivo PDF.',
});

export const sellerPortalRouter = Router();
sellerPortalRouter.use(
  requireAdminAuth,
  requireAdminRole(AdminRole.SELLER, AdminRole.OPERATOR, AdminRole.SUPER_ADMIN),
);

sellerPortalRouter.get('/campaigns', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const campaigns = await listActivePosCampaigns();
    res.status(200).json({ success: true, data: { campaigns } });
  } catch (error) {
    next(error);
  }
});

sellerPortalRouter.post(
  '/campaigns/:id/preview-random',
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const fichaQuantity = Number(req.body?.fichaQuantity ?? 1);
      const includeInverse = Boolean(req.body?.includeInverse);
      const data = await previewSellerRandomNumbers({
        campaignId: String(req.params.id ?? '').trim(),
        fichaQuantity: Number.isFinite(fichaQuantity) ? fichaQuantity : 1,
        includeInverse,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
);

sellerPortalRouter.post(
  '/orders',
  validate({ body: createSellerOrderSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await createSellerOrder({
        sellerId: req.admin!.id,
        sellerName: req.admin!.name,
        input: req.body,
      });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

sellerPortalRouter.post(
  '/orders/:publicReference/proof',
  validate({ params: publicReferenceParamSchema }),
  proofUpload.single('file'),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new ValidationError('Adjuntá la imagen o PDF del comprobante SINPE');
      }
      const result = await uploadSellerOrderProof({
        publicReference: req.params.publicReference,
        actorId: req.admin!.id,
        actorRole: req.admin!.role,
        file: {
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          originalname: req.file.originalname,
          size: req.file.size,
        },
      });
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

sellerPortalRouter.post(
  '/orders/:publicReference/cancel',
  validate({ params: publicReferenceParamSchema }),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await cancelSellerOrder({
        publicReference: req.params.publicReference,
        actorId: req.admin!.id,
        actorRole: req.admin!.role,
      });
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

sellerPortalRouter.get(
  '/orders/:publicReference/status',
  validate({ params: publicReferenceParamSchema }),
  async (req: Request<{ publicReference: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await getSellerOrderStatus({
        publicReference: req.params.publicReference,
        actorId: req.admin!.id,
        actorRole: req.admin!.role,
      });
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  },
);

sellerPortalRouter.get('/orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : undefined;
    const paymentMethod =
      typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.trim() : undefined;
    const campaignId =
      typeof req.query.campaignId === 'string' ? req.query.campaignId.trim() : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from.trim() : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to.trim() : undefined;

    const data = await listSellerOrders(req.admin!.id, {
      limit,
      cursor,
      q,
      status,
      paymentMethod,
      campaignId,
      from,
      to,
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

sellerPortalRouter.get('/settlements', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settlements = await listSellerOwnSettlements(req.admin!.id);
    res.status(200).json({ success: true, data: { settlements } });
  } catch (error) {
    next(error);
  }
});

sellerPortalRouter.get('/account', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from.trim() : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to.trim() : undefined;

    const summary = await getSellerAccountSummary(req.admin!.id, {
      limit,
      cursor,
      type,
      from,
      to,
    });
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

export const adminSellersRouter = Router();
adminSellersRouter.use(
  requireAdminAuth,
  requireAdminRole(AdminRole.SUPER_ADMIN, AdminRole.OPERATOR),
);

adminSellersRouter.get('/commissions', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await listCommissionMatrix();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

adminSellersRouter.put(
  '/commissions',
  requireAdminRole(AdminRole.SUPER_ADMIN),
  validate({ body: upsertCampaignCommissionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await upsertCampaignCommission({
        ...req.body,
        actorId: req.admin!.id,
      });
      res.status(200).json({ success: true, data: { commission: record } });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.delete(
  '/commissions/:sellerId/:campaignId',
  requireAdminRole(AdminRole.SUPER_ADMIN),
  validate({ params: deleteCampaignCommissionParamsSchema }),
  async (
    req: Request<{ sellerId: string; campaignId: string }>,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      await deleteCampaignCommission({
        sellerId: req.params.sellerId,
        campaignId: req.params.campaignId,
        actorId: req.admin!.id,
      });
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.get(
  '/settlements/overview',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const overview = await getSettlementsOverview();
      res.status(200).json({ success: true, data: overview });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.get(
  '/settlements',
  validate({ query: settlementCampaignQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = await getCampaignSettlementSummary(String(req.query.campaignId));
      res.status(200).json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.post(
  '/settlements',
  validate({ body: settleSellerCampaignSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const settlement = await settleSellerCampaign(req.body, req.admin!.id);
      res.status(201).json({ success: true, data: { settlement } });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.post(
  '/settlements/:settlementId/reverse',
  validate({ params: settlementIdParamSchema, body: reverseSettlementSchema }),
  async (req: Request<{ settlementId: string }>, res: Response, next: NextFunction) => {
    try {
      const settlement = await reverseSellerCampaignSettlement({
        settlementId: req.params.settlementId,
        actorId: req.admin!.id,
        reason: (req.body as { reason?: string }).reason,
      });
      res.status(200).json({ success: true, data: { settlement } });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.get(
  '/reports',
  validate({ query: sellerReportQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const report = await getSellersReport(req.query);
      res.status(200).json({ success: true, data: report });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.get(
  '/:id/account',
  validate({ params: sellerIdParamSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
      const summary = await getSellerAccountSummary(req.params.id, { limit, cursor });
      res.status(200).json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.post(
  '/:id/movements',
  validate({ params: sellerIdParamSchema, body: createSellerMovementSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const movement = await createManualSellerMovement({
        sellerId: req.params.id,
        actorId: req.admin!.id,
        input: req.body,
      });
      res.status(201).json({ success: true, data: { movement } });
    } catch (error) {
      next(error);
    }
  },
);

adminSellersRouter.post(
  '/:id/movements/:movementId/reverse',
  validate({ params: reverseSellerMovementParamsSchema, body: reverseSellerMovementSchema }),
  async (req: Request<{ id: string; movementId: string }>, res: Response, next: NextFunction) => {
    try {
      const movement = await reverseManualSellerMovement({
        sellerId: req.params.id,
        movementId: req.params.movementId,
        actorId: req.admin!.id,
        reason: (req.body as { reason?: string }).reason,
      });
      res.status(201).json({ success: true, data: { movement } });
    } catch (error) {
      next(error);
    }
  },
);
