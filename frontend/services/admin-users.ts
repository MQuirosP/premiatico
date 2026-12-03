import { apiRequest } from '@/lib/api';

export type AdminRole = 'SUPER_ADMIN' | 'OPERATOR' | 'SELLER';

export interface AdminUserRecord {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: AdminRole;
  isActive: boolean;
  defaultCommissionBps: number;
  cashFundAmount: number;
  createdAt: string;
  updatedAt: string;
}

export async function listAdminUsersRequest(): Promise<AdminUserRecord[]> {
  const res = await apiRequest<{ users: AdminUserRecord[] }>('/admin/users');
  return res.users;
}

export async function createAdminUserRequest(input: {
  name: string;
  username?: string | null;
  email: string;
  password: string;
  role: AdminRole;
  defaultCommissionBps?: number;
  cashFundAmount?: number;
}): Promise<AdminUserRecord> {
  const res = await apiRequest<{ user: AdminUserRecord }>('/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function updateAdminUserRequest(
  id: string,
  input: {
    name?: string;
    username?: string | null;
    role?: AdminRole;
    isActive?: boolean;
    defaultCommissionBps?: number;
    cashFundAmount?: number;
  },
): Promise<AdminUserRecord> {
  const res = await apiRequest<{ user: AdminUserRecord }>(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function resetAdminUserPasswordRequest(
  id: string,
  newPassword: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/admin/users/${encodeURIComponent(id)}/reset-password`,
    {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    },
  );
}
