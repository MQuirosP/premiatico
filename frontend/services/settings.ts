import { apiRequest } from '@/lib/api';

export type PublicAccentTheme =
  | 'cobalt'
  | 'emerald'
  | 'slate'
  | 'crimson'
  | 'violet'
  | 'sunset'
  | 'ocean'
  | 'magenta'
  | 'gold';

export interface PaymentSettingsData {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
  updatedAt: string | null;
}

export interface SiteSettingsData {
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
  updatedAt: string | null;
}

export async function getAdminPaymentSettingsRequest(): Promise<PaymentSettingsData> {
  const res = await apiRequest<{ settings: PaymentSettingsData }>('/admin/settings/payment');
  return res.settings;
}

export async function updateAdminPaymentSettingsRequest(payload: {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName?: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice?: string | null;
}): Promise<PaymentSettingsData> {
  const res = await apiRequest<{ settings: PaymentSettingsData }>('/admin/settings/payment', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.settings;
}

export async function getAdminSiteSettingsRequest(): Promise<SiteSettingsData> {
  const res = await apiRequest<{ settings: SiteSettingsData }>('/admin/settings/site');
  return res.settings;
}

export async function updateAdminSiteSettingsRequest(payload: {
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  publicHeroTitle?: string | null;
  publicHeroSubtitle?: string | null;
  publicAccentTheme?: PublicAccentTheme;
  publicShowHeroPass?: boolean;
  publicHeroPassGlow?: boolean;
  publicShowHowItWorks?: boolean;
  companyBrandName?: string | null;
  companyLegalName?: string | null;
  companyLegalId?: string | null;
  companyAddress?: string | null;
  companyEmail?: string | null;
  companyWebsite?: string | null;
}): Promise<SiteSettingsData> {
  const res = await apiRequest<{ settings: SiteSettingsData }>('/admin/settings/site', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.settings;
}
