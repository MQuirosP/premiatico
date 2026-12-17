import { apiRequest } from '@/lib/api';
import type { PublicAccentTheme } from '@/services/settings';

export interface PublicSupportInfo {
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
  supportWhatsapp: string;
}

export async function getPublicSupportInfo(): Promise<PublicSupportInfo> {
  const res = await apiRequest<{ support: PublicSupportInfo }>('/support/info');
  return res.support;
}
