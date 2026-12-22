import { AdminRole } from '@prisma/client';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import {
  campaignFinanceParamSchema,
  createCampaignExpenseSchema,
  expenseIdParamSchema,
} from './finance.schema.js';
import {
  createCampaignExpense,
  deleteCampaignExpense,
  getCampaignsFinancialSummary,
  getFinanceCampaignIndex,
} from './finance.service.js';

export const adminFinanceRouter = Router();
adminFinanceRouter.use(
  requireAdminAuth,
  requireAdminRole(AdminRole.SUPER_ADMIN, AdminRole.OPERATOR),
);

adminFinanceRouter.get(
  '/campaigns/index',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const index = await getFinanceCampaignIndex();
      res.status(200).json({ success: true, data: index });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get('/campaigns', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const campaignId =
      typeof req.query.campaignId === 'string' && req.query.campaignId.trim()
        ? req.query.campaignId.trim()
        : undefined;
    const summary = await getCampaignsFinancialSummary(campaignId);
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
});

adminFinanceRouter.post(
  '/campaigns/:campaignId/expenses',
  requireAdminRole(AdminRole.SUPER_ADMIN),
  validate({ params: campaignFinanceParamSchema, body: createCampaignExpenseSchema }),
  async (req: Request<{ campaignId: string }>, res: Response, next: NextFunction) => {
    try {
      const expense = await createCampaignExpense({
        campaignId: req.params.campaignId,
        actorId: req.admin!.id,
        input: req.body,
      });
      res.status(201).json({ success: true, data: { expense } });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.delete(
  '/expenses/:expenseId',
  requireAdminRole(AdminRole.SUPER_ADMIN),
  validate({ params: expenseIdParamSchema }),
  async (req: Request<{ expenseId: string }>, res: Response, next: NextFunction) => {
    try {
      await deleteCampaignExpense({
        expenseId: req.params.expenseId,
        actorId: req.admin!.id,
      });
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (error) {
      next(error);
    }
  },
);
