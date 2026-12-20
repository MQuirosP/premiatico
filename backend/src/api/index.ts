import { AdminRole } from '@prisma/client';
import { Router } from 'express';
import { requireAdminAuth, requireAdminRole } from '../middlewares/authAdmin.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { requirePartnerAuth } from '../middlewares/authPartner.js';
import { verifyTurnstile } from '../middlewares/turnstile.js';
import { adminDashboardRouter } from '../modules/admin/admin-dashboard.module.js';
import { adminReportsRouter } from '../modules/admin/admin-reports.module.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { adminCampaignsRouter, publicCampaignsRouter } from '../modules/campaigns/campaigns.routes.js';
import { adminCategoriesRouter } from '../modules/categories/categories.module.js';
import { adminCombosRouter } from '../modules/combos/combos.module.js';
import { adminFinanceRouter } from '../modules/finance/finance.routes.js';
import { publicOrdersRouter } from '../modules/orders/orders.module.js';
import { partnerRouter } from '../modules/partner/partner.module.js';
import { adminPassesRouter } from '../modules/passes/passes.module.js';
import { adminPaymentsRouter } from '../modules/payments/admin-payments.module.js';
import { publicPaymentsRouter } from '../modules/payments/payments.module.js';
import { adminPrizesRouter } from '../modules/prizes/prizes.module.js';
import { publicReservationsRouter } from '../modules/reservations/reservations.module.js';
import { adminSellersRouter, sellerPortalRouter } from '../modules/sellers/sellers.routes.js';
import { adminPaymentSettingsRouter } from '../modules/settings/payment-settings.module.js';
import { publicSupportRouter } from '../modules/settings/public-support.module.js';
import { adminSiteSettingsRouter } from '../modules/settings/site-settings.module.js';
import { adminStorageRouter } from '../modules/storage/storage.routes.js';
import { adminUsersRouter } from '../modules/admin-users/admin-users.module.js';
import { adminWinnersRouter } from '../modules/winners/winners.module.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'premiatico-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

// Public endpoints
apiRouter.use('/campaigns', publicCampaignsRouter);
apiRouter.use(
  '/reservations',
  rateLimit({ keyPrefix: 'reservations', windowSeconds: 60, maxRequests: 30 }),
  verifyTurnstile,
  publicReservationsRouter,
);
apiRouter.use(
  '/orders',
  rateLimit({ keyPrefix: 'orders', windowSeconds: 60, maxRequests: 20 }),
  publicOrdersRouter,
);
apiRouter.use(
  '/payments',
  rateLimit({ keyPrefix: 'payments', windowSeconds: 60, maxRequests: 15 }),
  publicPaymentsRouter,
);
apiRouter.use(
  '/support',
  rateLimit({ keyPrefix: 'support', windowSeconds: 60, maxRequests: 60 }),
  publicSupportRouter,
);

// Partner B2B endpoints (server-to-server)
apiRouter.use(
  '/partner',
  rateLimit({ keyPrefix: 'partner', windowSeconds: 60, maxRequests: 120 }),
  requirePartnerAuth,
  partnerRouter,
);

// Auth & Seller Portal endpoints (SUPER_ADMIN, OPERATOR, SELLER)
apiRouter.use('/admin/auth', authRouter);
apiRouter.use('/admin/seller', sellerPortalRouter);

// Staff-only Admin endpoints (SUPER_ADMIN, OPERATOR)
const requireStaff = [
  requireAdminAuth,
  requireAdminRole(AdminRole.SUPER_ADMIN, AdminRole.OPERATOR),
];

apiRouter.use('/admin/campaigns', ...requireStaff, adminCampaignsRouter);
apiRouter.use('/admin/categories', ...requireStaff, adminCategoriesRouter);
apiRouter.use('/admin/prizes', ...requireStaff, adminPrizesRouter);
apiRouter.use('/admin/winners', ...requireStaff, adminWinnersRouter);
apiRouter.use('/admin/passes', ...requireStaff, adminPassesRouter);
apiRouter.use('/admin/combos', ...requireStaff, adminCombosRouter);
apiRouter.use('/admin/payments', ...requireStaff, adminPaymentsRouter);
apiRouter.use('/admin/settings/site', ...requireStaff, adminSiteSettingsRouter);
apiRouter.use('/admin/settings', ...requireStaff, adminPaymentSettingsRouter);
apiRouter.use('/admin/storage', ...requireStaff, adminStorageRouter);
apiRouter.use('/admin/users', ...requireStaff, adminUsersRouter);
apiRouter.use('/admin/sellers', ...requireStaff, adminSellersRouter);
apiRouter.use('/admin/finance', ...requireStaff, adminFinanceRouter);
apiRouter.use('/admin/reports', ...requireStaff, adminReportsRouter);
apiRouter.use('/admin', ...requireStaff, adminDashboardRouter);
