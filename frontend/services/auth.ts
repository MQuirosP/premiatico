import { apiRequest, clearAdminSessionToken, setAdminSessionToken } from '@/lib/api';
import type { ThemePreference } from '@/lib/theme';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'OPERATOR' | 'SELLER';
  hasCompletedCampaignTour?: boolean;
  themePreference?: ThemePreference;
  defaultCommissionBps?: number;
  cashFundAmount?: number;
}

export async function loginAdminRequest(input: {
  identifier: string;
  password: string;
}): Promise<{ admin: AdminUser; token?: string }> {
  const res = await apiRequest<{ admin: AdminUser; token?: string }>('/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (res.token) {
    setAdminSessionToken(res.token);
  }
  return res;
}

export async function logoutAdminRequest(): Promise<{ message: string }> {
  try {
    return await apiRequest<{ message: string }>('/admin/auth/logout', {
      method: 'POST',
    });
  } finally {
    clearAdminSessionToken();
  }
}

export async function getAdminMeRequest(): Promise<{ admin: AdminUser }> {
  return apiRequest<{ admin: AdminUser }>('/admin/auth/me');
}

export async function changeAdminPasswordRequest(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/admin/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function completeCampaignTourRequest(): Promise<{
  hasCompletedCampaignTour: boolean;
}> {
  return apiRequest<{ hasCompletedCampaignTour: boolean }>('/admin/auth/complete-tour', {
    method: 'POST',
  });
}

export async function updateAdminThemePreferenceRequest(
  themePreference: ThemePreference,
): Promise<{ themePreference: ThemePreference }> {
  return apiRequest<{ themePreference: ThemePreference }>('/admin/auth/theme', {
    method: 'PATCH',
    body: JSON.stringify({ themePreference }),
  });
}
