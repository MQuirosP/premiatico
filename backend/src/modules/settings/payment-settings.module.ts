import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  sanitizedString,
  sanitizeMultilineText,
  sanitizeText,
  sinpePhoneSchema,
} from '../../core/input-sanitizers.js';
import { prisma } from '../../core/prisma.js';
import { getOrSetRedisJson } from '../../core/redis.js';
import { requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { getSiteSettings, type SiteSettingsConfig } from './site-settings.module.js';
import {
  clearPublicSupportCache,
  SUPPORT_CACHE_KEY,
  SUPPORT_CACHE_TTL_SECONDS,
} from './support-cache.js';

export interface SinpeReceiverConfig {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
}

export const DEFAULT_PAYMENT_SETTINGS: SinpeReceiverConfig = {
  sinpePhone: '88887777',
  sinpeHolderName: 'Premiático Costa Rica',
  sinpeBankName: null,
  sinpeInstructions:
    'Realizá la transferencia SINPE Móvil por el monto exacto indicando tu referencia de pedido y adjuntá el comprobante antes del vencimiento.',
  sinpeDetailNotice: 'Colocá tu referencia de pedido en el detalle de la transferencia.',
};

const optionalText = (maxLen: number) =>
  z
    .string()
    .max(maxLen)
    .transform(sanitizeText)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null));

export const updatePaymentSettingsSchema = z.object({
  sinpePhone: sinpePhoneSchema,
  sinpeHolderName: sanitizedString(3, 120, 'Ingresá el nombre del titular (mínimo 3 caracteres)'),
  sinpeBankName: optionalText(80),
  sinpeInstructions: z
    .string()
    .transform(sanitizeMultilineText)
    .pipe(
      z
        .string()
        .min(10, 'Las instrucciones deben tener al menos 10 caracteres')
        .max(600),
    ),
  sinpeDetailNotice: optionalText(240),
});

export async function getPaymentSettings(): Promise<
  SinpeReceiverConfig & { updatedAt: Date | null }
> {
  const row = await prisma.paymentSettings.findUnique({
    where: { id: 'default' },
  });

  if (!row) {
    return {
      ...DEFAULT_PAYMENT_SETTINGS,
      updatedAt: null,
    };
  }

  return {
    sinpePhone: row.sinpePhone,
    sinpeHolderName: row.sinpeHolderName,
    sinpeBankName: row.sinpeBankName,
    sinpeInstructions: row.sinpeInstructions,
    sinpeDetailNotice: row.sinpeDetailNotice,
    updatedAt: row.updatedAt,
  };
}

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
      return {
        sinpePhone: payment.sinpePhone,
        sinpeHolderName: payment.sinpeHolderName,
        sinpeBankName: payment.sinpeBankName,
        sinpeInstructions: payment.sinpeInstructions,
        sinpeDetailNotice: payment.sinpeDetailNotice,
        facebookUrl: site.facebookUrl,
        instagramUrl: site.instagramUrl,
        publicHeroTitle: site.publicHeroTitle,
        publicHeroSubtitle: site.publicHeroSubtitle,
        publicAccentTheme: site.publicAccentTheme,
        publicShowHeroPass: site.publicShowHeroPass,
        publicShowHowItWorks: site.publicShowHowItWorks,
        companyBrandName: site.companyBrandName,
        companyLegalName: site.companyLegalName,
        companyLegalId: site.companyLegalId,
        companyAddress: site.companyAddress,
        companyEmail: site.companyEmail,
        companyWebsite: site.companyWebsite,
        supportWhatsapp: payment.sinpePhone,
        siteUpdatedAt: site.updatedAt ?? payment.updatedAt,
      };
    },
  });
}

export async function updatePaymentSettings(
  input: z.infer<typeof updatePaymentSettingsSchema>,
  actorId: string,
) {
  const previous = await prisma.paymentSettings.findUnique({
    where: { id: 'default' },
  });

  const saved = await prisma.paymentSettings.upsert({
    where: { id: 'default' },
    update: {
      sinpePhone: input.sinpePhone,
      sinpeHolderName: input.sinpeHolderName,
      sinpeBankName: input.sinpeBankName ?? null,
      sinpeInstructions: input.sinpeInstructions,
      sinpeDetailNotice: input.sinpeDetailNotice ?? null,
      updatedById: actorId,
    },
    create: {
      id: 'default',
      sinpePhone: input.sinpePhone,
      sinpeHolderName: input.sinpeHolderName,
      sinpeBankName: input.sinpeBankName ?? null,
      sinpeInstructions: input.sinpeInstructions,
      sinpeDetailNotice: input.sinpeDetailNotice ?? null,
      updatedById: actorId,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'PAYMENT_SETTINGS_UPDATED',
    entityType: 'PaymentSettings',
    entityId: saved.id,
    metadata: {
      previous: previous
        ? {
            sinpePhone: previous.sinpePhone,
            sinpeHolderName: previous.sinpeHolderName,
            sinpeBankName: previous.sinpeBankName,
          }
        : null,
      next: {
        sinpePhone: saved.sinpePhone,
        sinpeHolderName: saved.sinpeHolderName,
        sinpeBankName: saved.sinpeBankName,
      },
    },
  });

  await clearPublicSupportCache();

  return {
    sinpePhone: saved.sinpePhone,
    sinpeHolderName: saved.sinpeHolderName,
    sinpeBankName: saved.sinpeBankName,
    sinpeInstructions: saved.sinpeInstructions,
    sinpeDetailNotice: saved.sinpeDetailNotice,
    updatedAt: saved.updatedAt,
  };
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

export const adminPaymentSettingsRouter = Router();

adminPaymentSettingsRouter.get(
  '/payment',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await getPaymentSettings();
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
      next(error);
    }
  },
);

adminPaymentSettingsRouter.put(
  '/payment',
  requireAdminRole('SUPER_ADMIN'),
  validate({ body: updatePaymentSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof updatePaymentSettingsSchema>;
      const settings = await updatePaymentSettings(body, req.admin!.id);
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
      next(error);
    }
  },
);
