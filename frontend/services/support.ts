import { apiRequest } from '@/lib/api';

export interface PublicSupportInfo {
  sinpePhone: string;
  sinpeHolderName: string;
  sinpeBankName: string | null;
  sinpeInstructions: string;
  sinpeDetailNotice: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  supportWhatsapp: string;
}

export async function getPublicSupportInfo(): Promise<PublicSupportInfo> {
  const res = await apiRequest<{ support: PublicSupportInfo }>('/support/info');
  return res.support;
}
