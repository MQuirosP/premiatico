import { Router, type NextFunction, type Request, type Response } from 'express';
import sharp from 'sharp';
import { ValidationError } from '../../core/errors.js';
import { parseCursorPagination } from '../../core/pagination.js';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { rateLimit } from '../../middlewares/rateLimit.js';
import { createMemoryUpload } from '../../middlewares/upload.js';
import { validate } from '../../middlewares/validate.js';
import { checkNumbersAvailability, searchAvailableBySuffix } from '../fichas/fichas.service.js';
import { getSignedDownloadUrl, r2KeyBuilders, uploadObject } from '../storage/storage.service.js';
import {
  closeCampaignController,
  createCampaignController,
  deleteCampaignController,
  evaluateCampaignWinnerController,
  getAdminCampaignByIdController,
  getPublicCampaignBySlugController,
  listAdminCampaignsController,
  listPublicCampaignsController,
  listRecentPublicWinnersController,
  pauseCampaignController,
  publishCampaignController,
  resetCampaignEvaluationController,
  updateCampaignController,
} from './campaigns.controller.js';
import {
  campaignIdParamSchema,
  campaignSlugParamSchema,
  checkNumbersSchema,
  createCampaignSchema,
  evaluateWinnerSchema,
  searchNumbersBySuffixQuerySchema,
  updateCampaignSchema,
} from './campaigns.schema.js';
import { listCampaignOrdersPaginated } from './campaigns.service.js';

export const publicCampaignsRouter = Router();
publicCampaignsRouter.get('/', listPublicCampaignsController);
publicCampaignsRouter.get('/winners', listRecentPublicWinnersController);
publicCampaignsRouter.get(
  '/:slug',
  validate({ params: campaignSlugParamSchema }),
  getPublicCampaignBySlugController,
);
publicCampaignsRouter.post(
  '/:id/numbers/check',
  rateLimit({ keyPrefix: 'numbers-check', windowSeconds: 60, maxRequests: 60 }),
  validate({ params: campaignIdParamSchema, body: checkNumbersSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await checkNumbersAvailability({
        campaignId: req.params.id,
        numbers: (req.body as { numbers: string[] }).numbers,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
);
publicCampaignsRouter.get(
  '/:id/numbers/search',
  rateLimit({ keyPrefix: 'numbers-search', windowSeconds: 60, maxRequests: 60 }),
  validate({ params: campaignIdParamSchema, query: searchNumbersBySuffixQuerySchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const suffix = String(req.query.suffix ?? '');
      const limit = Number(req.query.limit ?? 12);
      const data = await searchAvailableBySuffix({
        campaignId: req.params.id,
        suffix,
        limit,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
);

const coverUpload = createMemoryUpload({
  maxFileSizeBytes: 8 * 1024 * 1024,
  allowedMimeTypes: new Set(['image/jpeg', 'image/png', 'image/webp']),
  invalidMimeMessage: 'Formato de imagen inválido. Usá JPG, PNG o WEBP',
});

export const adminCampaignsRouter = Router();
adminCampaignsRouter.use(requireAdminAuth);
adminCampaignsRouter.post(
  '/cover-upload',
  coverUpload.single('image'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = req.file;
      if (!file) {
        throw new ValidationError('Debés adjuntar una imagen de portada');
      }
      const optimizedBuffer = await sharp(file.buffer)
        .rotate()
        .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      const baseName = file.originalname.replace(/\.[^.]+$/, '') || 'cover';
      const key = r2KeyBuilders.campaignImage('cover', `${baseName}.webp`);
      await uploadObject({ key, body: optimizedBuffer, contentType: 'image/webp' });
      const signed = await getSignedDownloadUrl({ key, expiresInSeconds: 3600 }).catch(() => null);
      res.status(201).json({ success: true, data: { key, url: signed?.downloadUrl ?? null } });
    } catch (error) {
      next(error);
    }
  },
);
adminCampaignsRouter.get('/', listAdminCampaignsController);
adminCampaignsRouter.post(
  '/',
  validate({ body: createCampaignSchema }),
  createCampaignController,
);
adminCampaignsRouter.get(
  '/:id',
  validate({ params: campaignIdParamSchema }),
  getAdminCampaignByIdController,
);
adminCampaignsRouter.get(
  '/:id/orders',
  validate({ params: campaignIdParamSchema }),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const { limit, cursor } = parseCursorPagination(req.query, 20, 100);
      const data = await listCampaignOrdersPaginated({
        campaignId: req.params.id,
        limit,
        cursor,
      });
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
);
adminCampaignsRouter.patch(
  '/:id',
  validate({ params: campaignIdParamSchema, body: updateCampaignSchema }),
  updateCampaignController,
);
adminCampaignsRouter.post(
  '/:id/publish',
  validate({ params: campaignIdParamSchema }),
  publishCampaignController,
);
adminCampaignsRouter.post(
  '/:id/pause',
  validate({ params: campaignIdParamSchema }),
  pauseCampaignController,
);
adminCampaignsRouter.post(
  '/:id/close',
  validate({ params: campaignIdParamSchema }),
  closeCampaignController,
);
adminCampaignsRouter.post(
  '/:id/evaluate-winner',
  validate({ params: campaignIdParamSchema, body: evaluateWinnerSchema }),
  evaluateCampaignWinnerController,
);
adminCampaignsRouter.post(
  '/:id/reset-evaluation',
  requireAdminRole('SUPER_ADMIN'),
  validate({ params: campaignIdParamSchema }),
  resetCampaignEvaluationController,
);
adminCampaignsRouter.delete(
  '/:id',
  requireAdminRole('SUPER_ADMIN'),
  validate({ params: campaignIdParamSchema }),
  deleteCampaignController,
);
