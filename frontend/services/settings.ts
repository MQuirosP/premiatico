import { apiRequest } from '@/lib/api';

export type PublicAccentTheme = 'cobalt' | 'emerald' | 'slate';

export interface PaymentSettingsData {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  publicHeroTitle: string | null;
  publicHeroSubtitle: string | null;
  publicAccentTheme: PublicAccentTheme;
  publicShowHeroPass: boolean;
  publicShowHowItWorks: boolean;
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
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  publicHeroTitle?: string | null;
  publicHeroSubtitle?: string | null;
  publicAccentTheme?: PublicAccentTheme;
  publicShowHeroPass?: boolean;
  publicShowHowItWorks?: boolean;
}): Promise<PaymentSettingsData> {
  const res = await apiRequest<{ settings: PaymentSettingsData }>('/admin/settings/payment', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.settings;
}
