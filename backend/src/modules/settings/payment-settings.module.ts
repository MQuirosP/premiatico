import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { deleteRedisCacheKeys, getOrSetRedisJson } from '../../core/redis.js';
import { requireAdminAuth, requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';

export interface SinpeReceiverConfig {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
}

export type PublicAccentTheme = 'cobalt' | 'emerald' | 'slate';

export interface PlatformSettingsConfig extends SinpeReceiverConfig {
  facebookUrl: string | null;
  instagramUrl: string | null;
  publicHeroTitle: string | null;
  publicHeroSubtitle: string | null;
  publicAccentTheme: PublicAccentTheme;
  publicShowHeroPass: boolean;
  publicShowHowItWorks: boolean;
}

export const DEFAULT_PAYMENT_SETTINGS: PlatformSettingsConfig = {
  sinpePhone: '88887777',
  sinpeHolderName: 'Premiático Costa Rica',
  sinpeBankName: null,
  sinpeInstructions:
    'Realizá la transferencia SINPE Móvil por el monto exacto indicando tu referencia de pedido y adjuntá el comprobante antes del vencimiento.',
  sinpeDetailNotice: 'Colocá tu referencia de pedido en el detalle de la transferencia.',
  facebookUrl: null,
  instagramUrl: null,
  publicHeroTitle: null,
  publicHeroSubtitle: null,
  publicAccentTheme: 'cobalt',
  publicShowHeroPass: true,
  publicShowHowItWorks: true,
};

const optionalSocialUrlSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => !val || /^https?:\/\/.+/i.test(val), {
    message: 'Ingresá una URL válida que inicie con http:// o https://',
  });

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
  sinpeBankName: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  sinpeInstructions: z
    .string()
    .trim()
    .min(10, 'Las instrucciones deben tener al menos 10 caracteres')
    .max(600),
  sinpeDetailNotice: z
    .string()
    .trim()
    .max(240)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  facebookUrl: optionalSocialUrlSchema,
  instagramUrl: optionalSocialUrlSchema,
  publicHeroTitle: z
    .string()
    .trim()
    .max(140)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  publicHeroSubtitle: z
    .string()
    .trim()
    .max(260)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  publicAccentTheme: z.enum(['cobalt', 'emerald', 'slate']).optional(),
  publicShowHeroPass: z.boolean().optional(),
  publicShowHowItWorks: z.boolean().optional(),
});

export async function getPaymentSettings(): Promise<
  PlatformSettingsConfig & { updatedAt: Date | null }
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
    updatedAt: row.updatedAt,
  };
}

export interface PublicSupportInfo extends PlatformSettingsConfig {
  supportWhatsapp: string;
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
      const settings = await getPaymentSettings();
      return {
        sinpePhone: settings.sinpePhone,
        sinpeHolderName: settings.sinpeHolderName,
        sinpeBankName: settings.sinpeBankName,
        sinpeInstructions: settings.sinpeInstructions,
        sinpeDetailNotice: settings.sinpeDetailNotice,
        facebookUrl: settings.facebookUrl,
        instagramUrl: settings.instagramUrl,
        publicHeroTitle: settings.publicHeroTitle,
        publicHeroSubtitle: settings.publicHeroSubtitle,
        publicAccentTheme: settings.publicAccentTheme,
        publicShowHeroPass: settings.publicShowHeroPass,
        publicShowHowItWorks: settings.publicShowHowItWorks,
        supportWhatsapp: settings.sinpePhone,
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

  const nextPublicHeroTitle =
    input.publicHeroTitle !== undefined ? input.publicHeroTitle : previous?.publicHeroTitle ?? null;
  const nextPublicHeroSubtitle =
    input.publicHeroSubtitle !== undefined
      ? input.publicHeroSubtitle
      : previous?.publicHeroSubtitle ?? null;
  const nextPublicAccentTheme =
    input.publicAccentTheme ??
    (previous?.publicAccentTheme === 'emerald' || previous?.publicAccentTheme === 'slate'
      ? previous.publicAccentTheme
      : 'cobalt');
  const nextPublicShowHeroPass =
    input.publicShowHeroPass ?? previous?.publicShowHeroPass ?? true;
  const nextPublicShowHowItWorks =
    input.publicShowHowItWorks ?? previous?.publicShowHowItWorks ?? true;

  const saved = await prisma.paymentSettings.upsert({
    where: { id: 'default' },
    update: {
      sinpePhone: input.sinpePhone,
      sinpeHolderName: input.sinpeHolderName,
      sinpeBankName: input.sinpeBankName ?? null,
      sinpeInstructions: input.sinpeInstructions,
      sinpeDetailNotice: input.sinpeDetailNotice ?? null,
      facebookUrl: input.facebookUrl ?? null,
      instagramUrl: input.instagramUrl ?? null,
      publicHeroTitle: nextPublicHeroTitle,
      publicHeroSubtitle: nextPublicHeroSubtitle,
      publicAccentTheme: nextPublicAccentTheme,
      publicShowHeroPass: nextPublicShowHeroPass,
      publicShowHowItWorks: nextPublicShowHowItWorks,
      updatedById: actorId,
    },
    create: {
      id: 'default',
      sinpePhone: input.sinpePhone,
      sinpeHolderName: input.sinpeHolderName,
      sinpeBankName: input.sinpeBankName ?? null,
      sinpeInstructions: input.sinpeInstructions,
      sinpeDetailNotice: input.sinpeDetailNotice ?? null,
      facebookUrl: input.facebookUrl ?? null,
      instagramUrl: input.instagramUrl ?? null,
      publicHeroTitle: nextPublicHeroTitle,
      publicHeroSubtitle: nextPublicHeroSubtitle,
      publicAccentTheme: nextPublicAccentTheme,
      publicShowHeroPass: nextPublicShowHeroPass,
      publicShowHowItWorks: nextPublicShowHowItWorks,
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
