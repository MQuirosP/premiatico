import { Router } from 'express';
import { requireAdminAuth } from '../../middlewares/authAdmin.js';
import { rateLimit } from '../../middlewares/rateLimit.js';
import { validate } from '../../middlewares/validate.js';
import {
  changePasswordController,
  completeCampaignTourController,
  loginController,
  logoutController,
  meController,
} from './auth.controller.js';
import { changePasswordSchema, loginSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  rateLimit({ keyPrefix: 'admin-login', windowSeconds: 900, maxRequests: 10 }),
  validate({ body: loginSchema }),
  loginController,
);
authRouter.post('/logout', requireAdminAuth, logoutController);
authRouter.get('/me', requireAdminAuth, meController);
authRouter.post(
  '/change-password',
  requireAdminAuth,
  validate({ body: changePasswordSchema }),
  changePasswordController,
);
authRouter.post('/complete-tour', requireAdminAuth, completeCampaignTourController);
