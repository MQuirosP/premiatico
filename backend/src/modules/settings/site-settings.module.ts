import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  optionalEmailSchema,
  optionalSafeUrlSchema,
  sanitizeText,
} from '../../core/input-sanitizers.js';
import { prisma } from '../../core/prisma.js';
import { requireAdminRole } from '../../middlewares/authAdmin.js';
import { validate } from '../../middlewares/validate.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { clearPublicSupportCache } from './support-cache.js';

export const PUBLIC_ACCENT_THEMES = [
  'cobalt',
  'emerald',
  'slate',
  'crimson',
  'violet',
  'sunset',
  'ocean',
  'magenta',
  'gold',
] as const;

export type PublicAccentTheme = (typeof PUBLIC_ACCENT_THEMES)[number];

function normalizePublicAccentTheme(value?: string | null): PublicAccentTheme {
  if (value && (PUBLIC_ACCENT_THEMES as readonly string[]).includes(value)) {
    return value as PublicAccentTheme;
  }
  return 'cobalt';
}

export interface SiteSettingsConfig {
  facebookUrl: string | null;
  instagramUrl: string | null;
  publicHeroTitle: string | null;
  publicHeroSubtitle: string | null;
  publicAccentTheme: PublicAccentTheme;
  publicShowHeroPass: boolean;
  publicHeroPassGlow: boolean;
  publicShowHowItWorks: boolean;
  companyBrandName: string | null;
  companyLegalName: string | null;
  companyLegalId: string | null;
  companyAddress: string | null;
  companyEmail: string | null;
  companyWebsite: string | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  facebookUrl: null,
  instagramUrl: null,
  publicHeroTitle: null,
  publicHeroSubtitle: null,
  publicAccentTheme: 'cobalt',
  publicShowHeroPass: true,
  publicHeroPassGlow: true,
  publicShowHowItWorks: true,
  companyBrandName: 'Premiático',
  companyLegalName: null,
  companyLegalId: null,
  companyAddress: null,
  companyEmail: null,
  companyWebsite: null,
};

const optionalText = (maxLen: number) =>
  z
    .string()
    .max(maxLen)
    .transform(sanitizeText)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null));

export const updateSiteSettingsSchema = z.object({
  facebookUrl: optionalSafeUrlSchema,
  instagramUrl: optionalSafeUrlSchema,
  publicHeroTitle: optionalText(140),
  publicHeroSubtitle: optionalText(260),
  publicAccentTheme: z.enum(PUBLIC_ACCENT_THEMES).optional(),
  publicShowHeroPass: z.boolean().optional(),
  publicHeroPassGlow: z.boolean().optional(),
  publicShowHowItWorks: z.boolean().optional(),
  companyBrandName: optionalText(100),
  companyLegalName: optionalText(160),
  companyLegalId: optionalText(60),
  companyAddress: optionalText(260),
  companyEmail: optionalEmailSchema,
  companyWebsite: optionalSafeUrlSchema,
});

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
    publicAccentTheme: normalizePublicAccentTheme(row.publicAccentTheme),
    publicShowHeroPass: row.publicShowHeroPass ?? true,
    publicHeroPassGlow: row.publicHeroPassGlow ?? true,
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

export async function updateSiteSettings(
  input: z.infer<typeof updateSiteSettingsSchema>,
  actorId: string,
) {
  const previous = await prisma.siteSettings.findUnique({
    where: { id: 'default' },
  });

  const data = {
    facebookUrl:
      input.facebookUrl !== undefined ? input.facebookUrl : previous?.facebookUrl ?? null,
    instagramUrl:
      input.instagramUrl !== undefined ? input.instagramUrl : previous?.instagramUrl ?? null,
    publicHeroTitle:
      input.publicHeroTitle !== undefined
        ? input.publicHeroTitle
        : previous?.publicHeroTitle ?? null,
    publicHeroSubtitle:
      input.publicHeroSubtitle !== undefined
        ? input.publicHeroSubtitle
        : previous?.publicHeroSubtitle ?? null,
    publicAccentTheme:
      input.publicAccentTheme ?? normalizePublicAccentTheme(previous?.publicAccentTheme),
    publicShowHeroPass: input.publicShowHeroPass ?? previous?.publicShowHeroPass ?? true,
    publicHeroPassGlow: input.publicHeroPassGlow ?? previous?.publicHeroPassGlow ?? true,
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
    publicAccentTheme: normalizePublicAccentTheme(saved.publicAccentTheme),
    publicShowHeroPass: saved.publicShowHeroPass,
    publicHeroPassGlow: saved.publicHeroPassGlow,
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

export const adminSiteSettingsRouter = Router();

adminSiteSettingsRouter.get(
  '/',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await getSiteSettings();
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
      next(error);
    }
  },
);

adminSiteSettingsRouter.put(
  '/',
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
