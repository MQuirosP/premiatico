import { Router, type NextFunction, type Request, type Response } from 'express';
import { getOrSetRedisJson } from '../../core/redis.js';
import { getPaymentSettings, type SinpeReceiverConfig } from './payment-settings.module.js';
import { getSiteSettings, type SiteSettingsConfig } from './site-settings.module.js';
import { SUPPORT_CACHE_KEY, SUPPORT_CACHE_TTL_SECONDS } from './support-cache.js';

export interface PublicSupportInfo extends SinpeReceiverConfig, SiteSettingsConfig {
  supportWhatsapp: string;
  siteUpdatedAt: Date | null;
}

export async function getPublicSupportInfo(): Promise<PublicSupportInfo> {
  return getOrSetRedisJson({
    key: SUPPORT_CACHE_KEY,
    ttlSeconds: SUPPORT_CACHE_TTL_SECONDS,
    loader: async () => {
      const [payment, site] = await Promise.all([getPaymentSettings(), getSiteSettings()]);
      const { updatedAt: paymentUpdatedAt, ...paymentFields } = payment;
      const { updatedAt: siteUpdatedAt, ...siteFields } = site;
      return {
        ...paymentFields,
        ...siteFields,
        supportWhatsapp: payment.sinpePhone,
        siteUpdatedAt: siteUpdatedAt ?? paymentUpdatedAt,
      };
    },
  });
}

export const publicSupportRouter = Router();

publicSupportRouter.get(
  '/info',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const support = await getPublicSupportInfo();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ success: true, data: { support } });
    } catch (error) {
      next(error);
    }
  },
);
