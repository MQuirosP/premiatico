import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { deleteRedisCacheKeys, getOrSetRedisJson } from '../../core/redis.js';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';

export type PublicAccentTheme = 'cobalt' | 'emerald' | 'slate';

export interface SinpeReceiverConfig {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
}

export interface SiteSettingsConfig {
  facebookUrl: string | null;
  instagramUrl: string | null;
  publicHeroTitle: string | null;
  publicHeroSubtitle: string | null;
  publicAccentTheme: PublicAccentTheme;
  publicShowHeroPass: boolean;
  publicShowHowItWorks: boolean;
  companyBrandName: string | null;
  companyLegalName: string | null;
  companyLegalId: string | null;
  companyAddress: string | null;
  companyEmail: string | null;
  companyWebsite: string | null;
}

export const DEFAULT_PAYMENT_SETTINGS: SinpeReceiverConfig = {
  sinpePhone: '88887777',
  sinpeHolderName: 'Premiático Costa Rica',
  sinpeBankName: null,
  sinpeInstructions:
    'Realizá la transferencia SINPE Móvil por el monto exacto indicando tu referencia de pedido y adjuntá el comprobante antes del vencimiento.',
  sinpeDetailNotice: 'Colocá tu referencia de pedido en el detalle de la transferencia.',
};

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  facebookUrl: null,
  instagramUrl: null,
  publicHeroTitle: null,
  publicHeroSubtitle: null,
  publicAccentTheme: 'cobalt',
  publicShowHeroPass: true,
  publicShowHowItWorks: true,
  companyBrandName: 'Premiático',
  companyLegalName: null,
  companyLegalId: null,
  companyAddress: null,
  companyEmail: null,
  companyWebsite: null,
};

const optionalUrlSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => !val || /^https?:\/\/.+/i.test(val), {
    message: 'Ingresá una URL válida que inicie con http:// o https://',
  });

const optionalText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null));

export const updatePaymentSettingsSchema = z.object({
  sinpePhone: z
    .string()
    .trim()
    .regex(/^[0-9\-\s]{8,15}$/, 'Ingresá un número SINPE válido de Costa Rica (8 dígitos)')
    .transform((val) => val.replace(/[\s-]/g, ''))
    .refine((digits) => digits.length === 8, {
      message: 'El número SINPE debe tener exactamente 8 dígitos',
    }),
  sinpeHolderName: z
    .string()
    .trim()
    .min(3, 'Ingresá el nombre del titular (mínimo 3 caracteres)')
    .max(120),
  sinpeBankName: optionalText(80),
  sinpeInstructions: z
    .string()
    .trim()
    .min(10, 'Las instrucciones deben tener al menos 10 caracteres')
    .max(600),
  sinpeDetailNotice: optionalText(240),
});

export const updateSiteSettingsSchema = z.object({
  facebookUrl: optionalUrlSchema,
  instagramUrl: optionalUrlSchema,
  publicHeroTitle: optionalText(140),
  publicHeroSubtitle: optionalText(260),
  publicAccentTheme: z.enum(['cobalt', 'emerald', 'slate']).optional(),
  publicShowHeroPass: z.boolean().optional(),
  publicShowHowItWorks: z.boolean().optional(),
  companyBrandName: optionalText(100),
  companyLegalName: optionalText(160),
  companyLegalId: optionalText(60),
  companyAddress: optionalText(260),
  companyEmail: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Ingresá un correo electrónico válido',
    }),
  companyWebsite: optionalUrlSchema,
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

export async function getSiteSettings(): Promise<
  SiteSettingsConfig & { updatedAt: Date | null }
> {
  const row = await prisma.siteSettings.findUnique({
    where: { id: 'default' },
  });

  if (!row) {
    return {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: null,
    };
  }

  return {
    facebookUrl: row.facebookUrl ?? null,
    instagramUrl: row.instagramUrl ?? null,
    publicHeroTitle: row.publicHeroTitle ?? null,
    publicHeroSubtitle: row.publicHeroSubtitle ?? null,
    publicAccentTheme:
      row.publicAccentTheme === 'emerald' || row.publicAccentTheme === 'slate'
        ? row.publicAccentTheme
        : 'cobalt',
    publicShowHeroPass: row.publicShowHeroPass ?? true,
    publicShowHowItWorks: row.publicShowHowItWorks ?? true,
    companyBrandName: row.companyBrandName ?? DEFAULT_SITE_SETTINGS.companyBrandName,
    companyLegalName: row.companyLegalName ?? null,
    companyLegalId: row.companyLegalId ?? null,
    companyAddress: row.companyAddress ?? null,
    companyEmail: row.companyEmail ?? null,
    companyWebsite: row.companyWebsite ?? null,
    updatedAt: row.updatedAt,
  };
}

export interface PublicSupportInfo extends SinpeReceiverConfig, SiteSettingsConfig {
  supportWhatsapp: string;
  siteUpdatedAt: Date | null;
}

const SUPPORT_CACHE_KEY = 'support:info';
const SUPPORT_CACHE_TTL_SECONDS = 60;

export async function clearPublicSupportCache(): Promise<void> {
  await deleteRedisCacheKeys([SUPPORT_CACHE_KEY]);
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

export async function updateSiteSettings(
  input: z.infer<typeof updateSiteSettingsSchema>,
  actorId: string,
) {
  const previous = await prisma.siteSettings.findUnique({
    where: { id: 'default' },
  });

  const data = {
    facebookUrl: input.facebookUrl !== undefined ? input.facebookUrl : previous?.facebookUrl ?? null,
    instagramUrl:
      input.instagramUrl !== undefined ? input.instagramUrl : previous?.instagramUrl ?? null,
    publicHeroTitle:
      input.publicHeroTitle !== undefined ? input.publicHeroTitle : previous?.publicHeroTitle ?? null,
    publicHeroSubtitle:
      input.publicHeroSubtitle !== undefined
        ? input.publicHeroSubtitle
        : previous?.publicHeroSubtitle ?? null,
    publicAccentTheme:
      input.publicAccentTheme ??
      (previous?.publicAccentTheme === 'emerald' || previous?.publicAccentTheme === 'slate'
        ? previous.publicAccentTheme
        : 'cobalt'),
    publicShowHeroPass: input.publicShowHeroPass ?? previous?.publicShowHeroPass ?? true,
    publicShowHowItWorks: input.publicShowHowItWorks ?? previous?.publicShowHowItWorks ?? true,
    companyBrandName:
      input.companyBrandName !== undefined
        ? input.companyBrandName
        : previous?.companyBrandName ?? DEFAULT_SITE_SETTINGS.companyBrandName,
    companyLegalName:
      input.companyLegalName !== undefined
        ? input.companyLegalName
        : previous?.companyLegalName ?? null,
    companyLegalId:
      input.companyLegalId !== undefined ? input.companyLegalId : previous?.companyLegalId ?? null,
    companyAddress:
      input.companyAddress !== undefined ? input.companyAddress : previous?.companyAddress ?? null,
    companyEmail:
      input.companyEmail !== undefined ? input.companyEmail : previous?.companyEmail ?? null,
    companyWebsite:
      input.companyWebsite !== undefined ? input.companyWebsite : previous?.companyWebsite ?? null,
    updatedById: actorId,
  };

  const saved = await prisma.siteSettings.upsert({
    where: { id: 'default' },
    update: data,
    create: { id: 'default', ...data },
  });

  await recordAuditLog({
    actorId,
    action: 'SITE_SETTINGS_UPDATED',
    entityType: 'SiteSettings',
    entityId: saved.id,
    metadata: {
      companyBrandName: saved.companyBrandName,
      companyLegalName: saved.companyLegalName,
      publicAccentTheme: saved.publicAccentTheme,
    },
  });

  await clearPublicSupportCache();

  return {
    facebookUrl: saved.facebookUrl ?? null,
    instagramUrl: saved.instagramUrl ?? null,
    publicHeroTitle: saved.publicHeroTitle ?? null,
    publicHeroSubtitle: saved.publicHeroSubtitle ?? null,
    publicAccentTheme:
      saved.publicAccentTheme === 'emerald' || saved.publicAccentTheme === 'slate'
        ? saved.publicAccentTheme
        : 'cobalt',
    publicShowHeroPass: saved.publicShowHeroPass,
    publicShowHowItWorks: saved.publicShowHowItWorks,
    companyBrandName: saved.companyBrandName ?? DEFAULT_SITE_SETTINGS.companyBrandName,
    companyLegalName: saved.companyLegalName ?? null,
    companyLegalId: saved.companyLegalId ?? null,
    companyAddress: saved.companyAddress ?? null,
    companyEmail: saved.companyEmail ?? null,
    companyWebsite: saved.companyWebsite ?? null,
    updatedAt: saved.updatedAt,
  };
}

export const publicSupportRouter = Router();

publicSupportRouter.get(
  '/info',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const support = await getPublicSupportInfo();
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
      res.status(200).json({ success: true, data: { support } });
    } catch (error) {
      next(error);
    }
  },
);

export const adminPaymentSettingsRouter = Router();
adminPaymentSettingsRouter.use(requireAdminAuth);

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

adminPaymentSettingsRouter.get(
  '/site',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await getSiteSettings();
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
      next(error);
    }
  },
);

adminPaymentSettingsRouter.put(
  '/site',
  requireAdminRole('SUPER_ADMIN'),
  validate({ body: updateSiteSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof updateSiteSettingsSchema>;
      const settings = await updateSiteSettings(body, req.admin!.id);
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
      next(error);
    }
  },
);
